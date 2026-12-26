"""Règles métier du catalogue."""

import re
import unicodedata
import uuid
from collections.abc import Sequence
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path
from typing import Literal, NamedTuple

from sqlalchemy import and_, false, func, literal_column, or_, select, text
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.fichiers import annuler_si_rollback, ecrire_atomiquement, effacer_apres_commit
from app.modules.catalogue.models import Categorie, FichePortable, ImageProduit, Produit
from app.modules.catalogue.schemas import (
    CategorieLecture,
    Critere,
    ImageLecture,
    ProduitAdmin,
    ProduitCreation,
    ProduitDetail,
    ProduitModification,
    ProduitResume,
    ReponseBudget,
    ReponseEtat,
    ReponseMobilite,
    ReponseSysteme,
    ResultatGuide,
    Usage,
)
from app.modules.catalogue.schemas import FichePortable as FicheSchema


class ErreurCatalogue(Exception):
    """Règle métier refusée (catégorie inconnue, image invalide...)."""


class ConflitReference(Exception):
    """La référence produit est déjà utilisée."""


# --- Outils ------------------------------------------------------------------

# Recherche plein texte. L'expression doit être IDENTIQUE à celle de l'index
# produits_recherche_idx (migration 0001), constantes comprises, sinon PostgreSQL
# ne peut pas utiliser l'index. literal_column écrit la constante telle quelle
# dans le SQL au lieu d'en faire un paramètre.
CONFIG_RECHERCHE = literal_column("'francais_sans_accents'::regconfig")
_ESPACE = literal_column("' '")
_VIDE = literal_column("''")
DOCUMENT_RECHERCHE = func.to_tsvector(
    CONFIG_RECHERCHE,
    Produit.nom
    + _ESPACE
    + func.coalesce(Produit.marque, _VIDE)
    + _ESPACE
    + func.coalesce(Produit.description, _VIDE),
)

# Recherche tolérante (D-030, migration 0007). Même règle : ces expressions sont celles
# des index produits_compact_idx et produits_mots_idx, caractère pour caractère.
_NOMS = Produit.nom + _ESPACE + func.coalesce(Produit.marque, _VIDE) + _ESPACE + Produit.reference
_MOTS = (
    Produit.nom
    + _ESPACE
    + func.coalesce(Produit.marque, _VIDE)
    + _ESPACE
    + func.coalesce(Produit.description, _VIDE)
)
TEXTE_COMPACT = func.compacter(_NOMS)  # « routeurwifi6doublebandetplinkres0001 »
TEXTE_MOTS = func.normaliser(_MOTS)  # « routeur wifi 6 double bande tplink … »

# Seuil de ressemblance d'un mot (0 à 1) pour tolérer une faute de frappe. Choisi sur
# le catalogue réel : à 0,5, « cable » trouvait l'ordinateur portable et « sol » la
# souris ; à 0,55, « imprimente » (0,57) et « routeru » (0,63) passent, ces deux-là non.
SEUIL_RESSEMBLANCE = 0.55
# En dessous de 4 lettres, une faute de frappe ne se distingue plus d'un autre mot
LONGUEUR_MIN_FAUTE = 4
MOTS_MAX = 6


def _mots(texte: str) -> list[str]:
    """Les mots d'une recherche (au plus 6, d'au moins 2 caractères)."""
    return [m for m in re.split(r"[\s,;]+", texte) if len(m) >= 2][:MOTS_MAX]


def _mot_present(mot: str):
    """Le mot, écrit sans tirets ni espaces, est dans le nom, la marque ou la référence
    (« tplink » dans « …tplink… »), ou est un mot entier de la description (« wifi »).

    compacter() ne garde que a-z et 0-9 : aucun % ni _ ne peut fausser le LIKE, aucun
    caractère spécial l'expression régulière. Un mot fait de ponctuation seule devient
    vide (et '%%' trouverait tout) : il est écarté.
    """
    compact = func.compacter(mot)
    entier = func.concat(literal_column(r"'\m'"), compact, literal_column(r"'\M'"))
    return and_(
        func.length(compact) > 0,
        or_(TEXTE_COMPACT.contains(compact), TEXTE_MOTS.op("~")(entier)),
    )


def condition_exacte(texte: str):
    """Niveau 1 : ce que le client a écrit, à l'écriture près.

    - plein texte en français : « routeurs » trouve « routeur » ;
    - OU chaque mot présent, sans tirets ni espaces : « wifi » trouve « Wi-Fi » ;
    - OU la recherche entière compactée : « wi fi » -> « wifi », « res-0001 ».
    """
    plein_texte = DOCUMENT_RECHERCHE.op("@@")(func.websearch_to_tsquery(CONFIG_RECHERCHE, texte))
    mots = _mots(texte)
    par_mot = and_(*[_mot_present(m) for m in mots]) if mots else false()
    entiere = and_(
        func.length(func.compacter(texte)) >= 3,
        TEXTE_COMPACT.contains(func.compacter(texte)),
    )
    return or_(plein_texte, par_mot, entiere), plein_texte


def condition_approchee(texte: str):
    """Niveau 2, seulement si le niveau 1 ne trouve rien : les fautes de frappe.

    Chaque mot de 4 lettres et plus doit RESSEMBLER à un mot du produit
    (« imprimente » ~ « imprimante ») ; les mots plus courts restent exigés tels quels.
    a <% b : « a ressemble à un mot de b » (pg_trgm, seuil fixé par _fixer_seuil).
    Pas sur les références : « INF-0004 » ne doit pas montrer INF-0001.
    """
    mots = _mots(texte)
    if not mots:
        return false()
    return and_(
        *[
            func.normaliser(m).op("<%")(TEXTE_MOTS)
            if len(m) >= LONGUEUR_MIN_FAUTE
            else _mot_present(m)
            for m in mots
        ]
    )


def _fixer_seuil(db: Session) -> None:
    """Seuil de <% pour la transaction en cours seulement (SET LOCAL)."""
    db.execute(text(f"SET LOCAL pg_trgm.word_similarity_threshold = {SEUIL_RESSEMBLANCE}"))


def slugifier(texte: str) -> str:
    """« Routeur Wi-Fi 6 TP-Link » -> « routeur-wi-fi-6-tp-link ».

    unicodedata.normalize("NFKD") sépare les accents des lettres (é -> e + ´),
    puis encode("ascii", "ignore") supprime les accents isolés.
    """
    sans_accents = unicodedata.normalize("NFKD", texte).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", sans_accents.lower()).strip("-") or "produit"


def prix_ttc(prix_ht: Decimal, taux_tva: Decimal) -> Decimal:
    # Le FCFA n'a pas de centimes en pratique, mais on garde 2 décimales comme en base.
    ttc = prix_ht * (1 + taux_tva / Decimal(100))
    return ttc.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP)


def _slug_unique(db: Session, nom: str, exclure_id: int | None = None) -> str:
    base = slugifier(nom)
    slug, numero = base, 2
    while True:
        requete = select(Produit.id).where(Produit.slug == slug)
        if exclure_id is not None:
            requete = requete.where(Produit.id != exclure_id)
        if db.scalar(requete) is None:
            return slug
        slug, numero = f"{base}-{numero}", numero + 1


# --- Conversion modèle -> schéma ---------------------------------------------


def _image(image: ImageProduit) -> ImageLecture:
    return ImageLecture(
        id=image.id, url=f"/media/{image.chemin}", texte_alternatif=image.texte_alternatif
    )


STOCK_LIMITE = 3  # « Plus que 3 » : au-delà, la boutique dit seulement « En stock »


def disponibilite(stock: int) -> tuple[str, int | None]:
    if stock <= 0:
        return "rupture", None
    if stock <= STOCK_LIMITE:
        return "stock_limite", stock
    return "en_stock", None


def resume(produit: Produit) -> ProduitResume:
    etat, restant = disponibilite(produit.stock_actuel)
    return ProduitResume(
        id=produit.id,
        reference=produit.reference,
        nom=produit.nom,
        slug=produit.slug,
        marque=produit.marque,
        categorie=CategorieLecture.model_validate(produit.categorie),
        prix_vente_ht=produit.prix_vente_ht,
        taux_tva=produit.taux_tva,
        prix_ttc=prix_ttc(produit.prix_vente_ht, produit.taux_tva),
        image=_image(produit.images[0]) if produit.images else None,
        disponibilite=etat,
        stock_restant=restant,
    )


def _fiche(fiche: FichePortable | None) -> FicheSchema | None:
    return FicheSchema.model_validate(fiche) if fiche else None


def detail(produit: Produit) -> ProduitDetail:
    return ProduitDetail(
        **resume(produit).model_dump(),
        description=produit.description,
        images=[_image(i) for i in produit.images],
        fiche_portable=_fiche(produit.fiche_portable),
    )


def admin(produit: Produit) -> ProduitAdmin:
    return ProduitAdmin(
        **detail(produit).model_dump(),
        prix_achat_ref=produit.prix_achat_ref,
        marge_ht=produit.prix_vente_ht - produit.prix_achat_ref,
        stock_actuel=produit.stock_actuel,
        seuil_alerte=produit.seuil_alerte,
        publie=produit.publie,
        actif=produit.actif,
    )


# --- Catégories --------------------------------------------------------------


def lister_categories(db: Session) -> list[Categorie]:
    requete = select(Categorie).where(Categorie.actif).order_by(Categorie.ordre, Categorie.nom)
    return list(db.scalars(requete))


def _ids_categorie_et_enfants(db: Session, slug: str) -> list[int] | None:
    """Réseaux -> [Réseaux, Routeurs, Switchs] : filtrer une catégorie montre
    aussi les produits de ses sous-catégories."""
    racine = db.scalar(select(Categorie).where(Categorie.slug == slug, Categorie.actif))
    if racine is None:
        return None
    ids, a_traiter = [racine.id], [racine.id]
    while a_traiter:  # parcours en largeur de l'arbre des catégories
        enfants = db.scalars(select(Categorie.id).where(Categorie.parent_id.in_(a_traiter)))
        a_traiter = list(enfants)
        ids.extend(a_traiter)
    return ids


# --- Produits : boutique -----------------------------------------------------

Tri = Literal["pertinence", "recents", "prix_asc", "prix_desc", "nom"]

# Le prix affiché est TTC et les taux de TVA diffèrent selon les rayons (D-015) :
# trier sur le HT classerait mal un produit agricole à 0 % face à un routeur à 18 %.
_PRIX_TTC = Produit.prix_vente_ht * (1 + Produit.taux_tva / 100)

# Produit.id en dernier départage les égalités : sans lui, deux produits au même
# prix pourraient changer de page d'un appel à l'autre (PostgreSQL ne garantit
# aucun ordre entre lignes égales).
ORDRES: dict[Tri, Sequence] = {
    # « pertinence » sans recherche n'a pas de sens : on retombe sur les nouveautés.
    # Avec une recherche, l'ordre est calculé dans rechercher_produits.
    "pertinence": (Produit.cree_le.desc(), Produit.id.desc()),
    "recents": (Produit.cree_le.desc(), Produit.id.desc()),
    "prix_asc": (_PRIX_TTC.asc(), Produit.id),
    "prix_desc": (_PRIX_TTC.desc(), Produit.id),
    "nom": (Produit.nom, Produit.id),
}


class Resultats(NamedTuple):
    """Le résultat d'une recherche. NamedTuple : on lit `r.total` ou `r[1]`."""

    produits: list[Produit]
    total: int
    # Vrai quand rien ne correspondait exactement et que ce sont les produits
    # « ressemblants » (fautes de frappe, niveau 2) : la boutique le dit au client.
    approchee: bool = False


def rechercher_produits(
    db: Session,
    *,
    texte: str | None = None,
    categorie: str | None = None,
    disponible: bool = False,
    tri: Tri | None = None,
    page: int = 1,
    taille: int = 20,
    boutique: bool = True,
) -> Resultats:
    """Renvoie les produits de la page, le nombre total, et si la recherche est approchée.

    boutique=True : seulement les produits publiés et actifs (visiteurs).
    boutique=False : tout le catalogue, archivés compris (back-office).
    disponible=True : seulement ce qui peut partir tout de suite (stock > 0).
    tri=None : par pertinence s'il y a une recherche, sinon les nouveautés.
    """
    tri = tri or ("pertinence" if texte else "recents")
    ordre = ORDRES[tri]
    requete = select(Produit)
    if boutique:
        requete = requete.where(Produit.publie, Produit.actif)
    if categorie:
        ids = _ids_categorie_et_enfants(db, categorie)
        if ids is None:
            return Resultats([], 0)
        requete = requete.where(Produit.categorie_id.in_(ids))
    if disponible:
        requete = requete.where(Produit.stock_actuel > 0)

    def compter(r) -> int:
        return db.scalar(select(func.count()).select_from(r.subquery())) or 0

    approchee = False
    if texte:
        # Plein texte en français (ECO-03), plus la tolérance d'écriture (niveau 1) ;
        # les fautes de frappe seulement si rien n'est trouvé (niveau 2, D-030).
        # Le texte est passé en paramètre : aucune injection SQL possible.
        exacte, plein_texte = condition_exacte(texte)
        filtree = requete.where(exacte)
        total = compter(filtree)
        if total == 0:
            _fixer_seuil(db)
            filtree = requete.where(condition_approchee(texte))
            total = compter(filtree)
            approchee = total > 0
        requete = filtree
        if tri == "pertinence":
            # D'abord les produits dont le NOM (ou la marque, la référence) contient la
            # recherche, puis les correspondances plein texte (description comprise),
            # puis les plus ressemblantes. « wifi » : le routeur avant l'imprimante
            # qui mentionne le Wi-Fi dans sa description.
            ordre = (
                TEXTE_COMPACT.contains(func.compacter(texte)).desc(),
                plein_texte.desc(),
                func.word_similarity(func.normaliser(texte), TEXTE_MOTS).desc(),
                *ORDRES["recents"],
            )
    else:
        total = compter(requete)

    produits = db.scalars(requete.order_by(*ordre).offset((page - 1) * taille).limit(taille))
    return Resultats(list(produits.unique()), total, approchee)


def produit_publie_par_slug(db: Session, slug: str) -> Produit | None:
    return db.scalar(select(Produit).where(Produit.slug == slug, Produit.publie, Produit.actif))


def produits_actifs(db: Session, ids: list[int]) -> dict[int, Produit]:
    """Produits actifs, publiés ou non (étape 5) : un devis professionnel peut proposer
    un article qui n'est pas en vitrine (commande spéciale, matériel sur mesure)."""
    if not ids:
        return {}
    produits = db.scalars(select(Produit).where(Produit.id.in_(ids), Produit.actif)).unique()
    return {produit.id: produit for produit in produits}


def produits_vendables(db: Session, ids: list[int]) -> dict[int, Produit]:
    """Les produits que l'on peut commander parmi `ids` (publiés et actifs), par id.

    Utilisé par le module commandes (ARCHITECTURE §2.3, règle 1 : on lit les
    produits par le service du catalogue, pas directement dans sa table).
    """
    if not ids:
        return {}
    produits = db.scalars(
        select(Produit).where(Produit.id.in_(ids), Produit.publie, Produit.actif)
    ).unique()
    return {produit.id: produit for produit in produits}


# --- Guide « Votre portable » (D-039) ------------------------------------------

# Plafond TTC de chaque tranche de budget (None : pas de plafond). Un portable
# MOINS cher que la tranche remplit aussi le critère : le guide ne pousse pas à
# dépenser plus que nécessaire, c'est l'usage qui décide de la puissance.
PLAFONDS_BUDGET: dict[str, Decimal | None] = {
    "0-300": Decimal("300000"),
    "300-600": Decimal("600000"),
    "600-1000": Decimal("1000000"),
    "1000+": None,
}
# Poids maximal selon la fréquence de transport (None : le poids ne compte pas)
POIDS_MAX: dict[str, Decimal | None] = {
    "quotidien": Decimal("1.5"),
    "parfois": Decimal("2.2"),
    "bureau": None,
}
RESULTATS_GUIDE = 6  # au-delà, le client ne compare plus : il se perd


class ReponsesGuide(NamedTuple):
    etat: ReponseEtat
    systeme: ReponseSysteme
    usage: Usage
    budget: ReponseBudget
    mobilite: ReponseMobilite


def evaluer(fiche: FicheSchema, prix: Decimal, reponses: ReponsesGuide) -> dict[Critere, bool]:
    """Dit, critère par critère, si un portable répond aux réponses du client.

    Fonction PURE : pas de base de données, le même appel donne toujours le même
    résultat. On la teste donc directement, cas par cas, sans rien préparer.
    """
    plafond = PLAFONDS_BUDGET[reponses.budget]
    poids_max = POIDS_MAX[reponses.mobilite]
    return {
        "etat": reponses.etat == "egal" or fiche.etat == reponses.etat,
        "systeme": reponses.systeme == "nsp" or fiche.systeme == reponses.systeme,
        "usage": reponses.usage in fiche.usages,
        "budget": plafond is None or prix <= plafond,
        # Poids inconnu : on ne PROMET pas la légèreté, le critère n'est pas rempli
        "mobilite": poids_max is None
        or (fiche.poids_kg is not None and fiche.poids_kg <= poids_max),
    }


def guide_portable(db: Session, reponses: ReponsesGuide) -> list[ResultatGuide]:
    """Les portables vendables, du plus adapté au moins adapté.

    Le classement se fait en Python et non en SQL : il porte sur quelques dizaines
    de portables au plus, et la règle reste lisible (et testable) en un seul endroit.
    """
    produits = db.scalars(
        select(Produit)
        .join(FichePortable)  # jointure interne : seuls les produits qui ont une fiche
        .where(Produit.publie, Produit.actif, Produit.stock_actuel > 0)
    ).all()
    resultats = []
    for produit in produits:
        fiche = FicheSchema.model_validate(produit.fiche_portable)
        lecture = resume(produit)
        criteres = evaluer(fiche, lecture.prix_ttc, reponses)
        resultats.append(
            ResultatGuide(
                produit=lecture, fiche=fiche, criteres=criteres, score=sum(criteres.values())
            )
        )
    # Clé de tri en tuple, comparée élément par élément :
    # 1. le plus de critères remplis ;
    # 2. à égalité, ceux qui conviennent à l'USAGE d'abord : un portable trop faible
    #    pour le travail demandé est un mauvais conseil, même s'il est léger
    #    (False < True, d'où le « not ») ;
    # 3. puis le moins cher (« Notre conseil ») ;
    # 4. puis le nom : un ordre TOTAL, sinon deux appels pourraient différer.
    resultats.sort(
        key=lambda r: (-r.score, not r.criteres["usage"], r.produit.prix_ttc, r.produit.nom)
    )
    return resultats[:RESULTATS_GUIDE]


# --- Produits : back-office --------------------------------------------------

# Champs dont le changement est noté dans le journal d'audit (prix surtout)
CHAMPS_SUIVIS = ("nom", "categorie_id", "prix_achat_ref", "prix_vente_ht", "taux_tva", "publie")


def _etat(produit: Produit) -> dict:
    # str() pour les Decimal : JSON ne connaît pas ce type
    return {
        c: str(v) if isinstance(v := getattr(produit, c), Decimal) else v for c in CHAMPS_SUIVIS
    }


def _verifier_categorie(db: Session, categorie_id: int) -> None:
    categorie = db.get(Categorie, categorie_id)
    if categorie is None or not categorie.actif:
        raise ErreurCatalogue("Catégorie inconnue")


def _fiche_journal(fiche: FichePortable | None) -> dict | None:
    """La fiche sous une forme que le journal d'audit (JSON) sait enregistrer."""
    if fiche is None:
        return None
    return FicheSchema.model_validate(fiche).model_dump(mode="json")


def _ecrire_fiche(produit: Produit, fiche: FicheSchema | None) -> None:
    """Crée, remplace ou (None) supprime la fiche portable d'un produit."""
    if fiche is None:
        produit.fiche_portable = None  # delete-orphan : la ligne est supprimée
        return
    # model_dump passe par le sérialiseur : usages devient une liste dans l'ordre du guide
    valeurs = fiche.model_dump()
    if produit.fiche_portable is None:
        produit.fiche_portable = FichePortable(**valeurs)
    else:
        for champ, valeur in valeurs.items():
            setattr(produit.fiche_portable, champ, valeur)


def creer_produit(db: Session, donnees: ProduitCreation, auteur_id: int) -> Produit:
    _verifier_categorie(db, donnees.categorie_id)
    if db.scalar(select(Produit.id).where(Produit.reference == donnees.reference)):
        raise ConflitReference
    produit = Produit(
        **donnees.model_dump(exclude={"fiche_portable"}), slug=_slug_unique(db, donnees.nom)
    )
    if donnees.fiche_portable:
        _ecrire_fiche(produit, donnees.fiche_portable)
    db.add(produit)
    db.flush()
    journaliser(
        db,
        action="produit.cree",
        entite="produits",
        entite_id=produit.id,
        apres=_etat(produit) | {"fiche_portable": _fiche_journal(produit.fiche_portable)},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return produit


def modifier_produit(
    db: Session, produit: Produit, donnees: ProduitModification, auteur_id: int
) -> Produit:
    # exclude_unset : seulement les champs réellement envoyés par le client
    changements = donnees.model_dump(exclude_unset=True, exclude={"fiche_portable"})
    if changements.get("categorie_id") is not None:
        _verifier_categorie(db, changements["categorie_id"])
    avant = _etat(produit)
    for champ, valeur in changements.items():
        if valeur is None and champ in ("nom", "categorie_id", "prix_vente_ht", "publie"):
            continue  # champ obligatoire : null est ignoré plutôt que d'écraser
        setattr(produit, champ, valeur)
    if "nom" in changements and changements["nom"]:
        produit.slug = _slug_unique(db, produit.nom, exclure_id=produit.id)
    apres = _etat(produit)
    if avant != apres:
        action = (
            "produit.prix_modifie"
            if avant["prix_vente_ht"] != apres["prix_vente_ht"]
            else ("produit.modifie")
        )
        journaliser(
            db,
            action=action,
            entite="produits",
            entite_id=produit.id,
            avant={k: v for k, v in avant.items() if apres[k] != v},
            apres={k: v for k, v in apres.items() if avant[k] != v},
            utilisateur_id=auteur_id,
        )
    # model_fields_set : les champs que le client a ENVOYÉS, même à null
    if "fiche_portable" in donnees.model_fields_set:
        fiche_avant = _fiche_journal(produit.fiche_portable)
        _ecrire_fiche(produit, donnees.fiche_portable)
        db.flush()
        fiche_apres = _fiche_journal(produit.fiche_portable)
        if fiche_avant != fiche_apres:
            journaliser(
                db,
                action="produit.fiche_portable_modifiee",
                entite="produits",
                entite_id=produit.id,
                avant=fiche_avant,
                apres=fiche_apres,
                utilisateur_id=auteur_id,
            )
    db.commit()
    return produit


def archiver_produit(db: Session, produit: Produit, auteur_id: int) -> Produit:
    """On n'efface jamais un produit : il peut figurer dans d'anciennes commandes."""
    produit.actif = False
    produit.publie = False
    journaliser(
        db,
        action="produit.archive",
        entite="produits",
        entite_id=produit.id,
        utilisateur_id=auteur_id,
    )
    db.commit()
    return produit


# --- Images ------------------------------------------------------------------

# Les premiers octets d'un fichier (« nombre magique ») disent son vrai format,
# quel que soit son nom : on ne fait pas confiance à l'extension envoyée.
SIGNATURES = {
    b"\xff\xd8\xff": "jpg",
    b"\x89PNG\r\n\x1a\n": "png",
}


def format_image(contenu: bytes) -> str | None:
    for signature, extension in SIGNATURES.items():
        if contenu.startswith(signature):
            return extension
    if contenu[:4] == b"RIFF" and contenu[8:12] == b"WEBP":
        return "webp"
    return None


def ajouter_image(
    db: Session,
    produit: Produit,
    contenu: bytes,
    texte_alternatif: str,
    dossier_media: str,
    taille_max: int,
    auteur_id: int,
) -> ImageProduit:
    if len(contenu) > taille_max:
        raise ErreurCatalogue(f"Image trop lourde (maximum {taille_max // 1024 // 1024} Mo)")
    extension = format_image(contenu)
    if extension is None:
        raise ErreurCatalogue("Format refusé : JPEG, PNG ou WebP uniquement")
    # Nom aléatoire : pas de collision, et le nom envoyé (peut-être « ../../etc ») est ignoré
    chemin = f"produits/{uuid.uuid4().hex}.{extension}"
    fichier = Path(dossier_media) / chemin
    ecrire_atomiquement(fichier, contenu)
    # Si le commit ci-dessous échoue, la photo est effacée du disque (D-035)
    annuler_si_rollback(db, fichier)

    image = ImageProduit(
        chemin=chemin, texte_alternatif=texte_alternatif, ordre=len(produit.images)
    )
    produit.images.append(image)
    journaliser(
        db,
        action="produit.image_ajoutee",
        entite="produits",
        entite_id=produit.id,
        apres={"chemin": chemin},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return image


def supprimer_image(
    db: Session, produit: Produit, image_id: int, dossier_media: str, auteur_id: int
) -> None:
    image = next((i for i in produit.images if i.id == image_id), None)
    if image is None:
        raise ErreurCatalogue("Image introuvable")
    produit.images.remove(image)  # delete-orphan : la ligne est supprimée
    journaliser(
        db,
        action="produit.image_supprimee",
        entite="produits",
        entite_id=produit.id,
        avant={"chemin": image.chemin},
        utilisateur_id=auteur_id,
    )
    # Le fichier n'est effacé qu'une fois la suppression validée en base (D-035)
    effacer_apres_commit(db, Path(dossier_media) / image.chemin)
    db.commit()
