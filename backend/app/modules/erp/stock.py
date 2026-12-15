"""Stock : chaque entrée ou sortie est un MOUVEMENT ; le stock en est la somme (D-010).

Règles :
1. Seul ce module modifie `produits.stock_actuel`, toujours avec un mouvement, dans la
   même transaction. La vue `v_controle_stock` vérifie l'accord des deux (vide = juste).
2. Avant de toucher au stock, on VERROUILLE la ligne du produit (`SELECT … FOR UPDATE`) :
   deux ventes simultanées du dernier routeur passent l'une après l'autre, la seconde
   voit 0 et reçoit « Stock insuffisant ». Les produits sont verrouillés dans l'ordre
   de leur id : deux transactions ne peuvent pas s'attendre mutuellement (interblocage).
3. Une entrée avec un coût (achat, inventaire initial) recalcule le coût moyen
   pondéré du produit (CMUP), qui sert au calcul de la marge des ventes suivantes.
"""

from collections.abc import Iterable
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.modules.auth.models import Utilisateur
from app.modules.catalogue.models import Produit
from app.modules.commandes.models import Commande, LigneCommande
from app.modules.commandes.service import ErreurCommande
from app.modules.erp.models import BonCommande, LigneBonCommande, MouvementStock

CENTIME = Decimal("0.01")
# Mouvements qu'une personne peut saisir à la main ; les autres naissent d'une vente ou d'un achat
TYPES_MANUELS = ("stock_initial", "ajustement", "retour_client", "retour_fournisseur")


class StockInsuffisant(ErreurCommande):
    """Hérite de l'erreur des commandes : la confirmation refusée répond 409, avec ce
    message, sans que le module commandes connaisse le module stock."""


class ErreurStock(Exception):
    """Saisie de stock incohérente (message destiné à l'équipe)."""


def verrouiller(db: Session, produit_ids: Iterable[int]) -> dict[int, Produit]:
    """Verrouille les produits jusqu'à la fin de la transaction et relit leur stock.

    populate_existing : si le produit était déjà en mémoire (chargé avant l'attente du
    verrou), SQLAlchemy écrase sa copie par la valeur relue. Sans cela, on calculerait
    avec le stock d'AVANT l'attente : exactement le bug que le verrou doit empêcher.
    """
    ids = sorted(set(produit_ids))
    produits = db.scalars(
        select(Produit)
        .where(Produit.id.in_(ids))
        .order_by(Produit.id)
        # OF produits : Produit charge sa catégorie par LEFT JOIN, et PostgreSQL
        # refuse de verrouiller le côté facultatif d'une jointure externe. On ne
        # verrouille que les lignes de produits (la catégorie n'a pas à l'être).
        .with_for_update(of=Produit)
        .execution_options(populate_existing=True)
    ).all()
    return {p.id: p for p in produits}


def cmup(stock_avant: int, cout_avant: Decimal, quantite: int, cout_entree: Decimal) -> Decimal:
    """Coût moyen unitaire pondéré : (8 x 26 000 + 10 x 28 000) / 18 = 27 111,11."""
    if stock_avant <= 0:
        return cout_entree.quantize(CENTIME, ROUND_HALF_UP)
    total = stock_avant * cout_avant + quantite * cout_entree
    return (total / (stock_avant + quantite)).quantize(CENTIME, ROUND_HALF_UP)


def enregistrer(
    db: Session,
    produit: Produit,
    *,
    type: str,
    quantite: int,
    motif: str,
    auteur_id: int | None = None,
    cout_unitaire: Decimal | None = None,
    ligne_commande_id: int | None = None,
    ligne_bon_commande_id: int | None = None,
) -> MouvementStock:
    """Ajoute un mouvement à un produit DÉJÀ verrouillé (voir verrouiller())."""
    nouveau = produit.stock_actuel + quantite
    if nouveau < 0:
        raise StockInsuffisant(
            f"Stock insuffisant pour « {produit.nom} » : {produit.stock_actuel} disponible(s), "
            f"{-quantite} demandé(s)."
        )
    if quantite > 0 and cout_unitaire is not None and type in ("entree_achat", "stock_initial"):
        produit.prix_achat_ref = cmup(
            produit.stock_actuel, produit.prix_achat_ref, quantite, cout_unitaire
        )
    mouvement = MouvementStock(
        produit_id=produit.id,
        type=type,
        quantite=quantite,
        stock_apres=nouveau,
        cout_unitaire=cout_unitaire,
        motif=motif,
        auteur_id=auteur_id,
        ligne_commande_id=ligne_commande_id,
        ligne_bon_commande_id=ligne_bon_commande_id,
    )
    produit.stock_actuel = nouveau
    db.add(mouvement)
    db.flush()
    return mouvement


def a_des_mouvements(db: Session, produit_id: int) -> bool:
    return (
        db.scalar(select(MouvementStock.id).where(MouvementStock.produit_id == produit_id).limit(1))
        is not None
    )


def mouvement_manuel(
    db: Session,
    produit_id: int,
    type: str,
    quantite: int,
    motif: str,
    auteur_id: int,
    cout_unitaire: Decimal | None = None,
) -> MouvementStock:
    if type not in TYPES_MANUELS:
        raise ErreurStock("Ce type de mouvement naît d'une vente ou d'un achat.")
    produit = verrouiller(db, [produit_id]).get(produit_id)
    if produit is None:
        raise ErreurStock("Produit introuvable.")
    if type == "stock_initial" and a_des_mouvements(db, produit_id):
        raise ErreurStock("Le stock initial a déjà été saisi : utilisez un ajustement motivé.")
    # Le sens dépend du type : la personne saisit une quantité, le signe vient du type
    if type in ("stock_initial", "retour_client"):
        quantite = abs(quantite)
    elif type == "retour_fournisseur":
        quantite = -abs(quantite)
    return enregistrer(
        db,
        produit,
        type=type,
        quantite=quantite,
        motif=motif,
        auteur_id=auteur_id,
        cout_unitaire=cout_unitaire,
    )


def inventaire_initial(
    db: Session, lignes: list[tuple[int, int, Decimal | None]], auteur_id: int | None
) -> int:
    """Démarrage : quantité (et coût) de chaque produit au jour J. Tout ou rien."""
    produits = verrouiller(db, [produit_id for produit_id, _, _ in lignes])
    deja = set(
        db.scalars(
            select(MouvementStock.produit_id)
            .where(MouvementStock.produit_id.in_(produits))
            .distinct()
        )
    )
    if deja:
        noms = ", ".join(sorted(produits[i].reference for i in deja))
        raise ErreurStock(f"Stock initial déjà saisi pour : {noms}. Utilisez un ajustement.")
    for produit_id, quantite, cout in lignes:
        produit = produits.get(produit_id)
        if produit is None:
            raise ErreurStock(f"Produit {produit_id} introuvable.")
        enregistrer(
            db,
            produit,
            type="stock_initial",
            quantite=quantite,
            motif="Inventaire initial",
            auteur_id=auteur_id,
            cout_unitaire=cout,
        )
    return len(lignes)


# --- Ventes : sortie à la confirmation, retour à l'annulation ----------------------


def sortir_commande(db: Session, commande: Commande, auteur_id: int | None) -> None:
    """ECO-10 : la commande confirmée fait sortir les articles du stock."""
    produits = verrouiller(db, [ligne.produit_id for ligne in commande.lignes])
    for ligne in commande.lignes:
        enregistrer(
            db,
            produits[ligne.produit_id],
            type="sortie_vente",
            quantite=-int(ligne.quantite),
            motif=f"Commande {commande.numero}",
            auteur_id=auteur_id,
            cout_unitaire=ligne.cout_unitaire,
            ligne_commande_id=ligne.id,
        )


def rendre_commande(db: Session, commande: Commande, auteur_id: int | None) -> None:
    """Annulation : on rend exactement ce qui était sorti pour chaque ligne (rien, si la
    commande avait été confirmée avant l'étape 4, quand le stock n'existait pas encore)."""
    nets = dict(
        db.execute(
            select(MouvementStock.ligne_commande_id, func.sum(MouvementStock.quantite))
            .where(MouvementStock.ligne_commande_id.in_([lig.id for lig in commande.lignes]))
            .group_by(MouvementStock.ligne_commande_id)
        ).all()
    )
    a_rendre = {lig.id: -nets[lig.id] for lig in commande.lignes if nets.get(lig.id, 0) < 0}
    if not a_rendre:
        return
    lignes = [lig for lig in commande.lignes if lig.id in a_rendre]
    produits = verrouiller(db, [lig.produit_id for lig in lignes])
    for ligne in lignes:
        enregistrer(
            db,
            produits[ligne.produit_id],
            type="annulation_vente",
            quantite=a_rendre[ligne.id],
            motif=f"Annulation de la commande {commande.numero}",
            auteur_id=auteur_id,
            cout_unitaire=ligne.cout_unitaire,
            ligne_commande_id=ligne.id,
        )


# --- Lecture -----------------------------------------------------------------------


def historique(db: Session, produit_id: int, page: int, taille: int):
    """Mouvements d'un produit, du plus récent au plus ancien, avec leur origine."""
    requete = (
        select(
            MouvementStock,
            Utilisateur.nom_complet,
            Commande.numero,
            BonCommande.numero,
        )
        .outerjoin(Utilisateur, Utilisateur.id == MouvementStock.auteur_id)
        .outerjoin(LigneCommande, LigneCommande.id == MouvementStock.ligne_commande_id)
        .outerjoin(Commande, Commande.id == LigneCommande.commande_id)
        .outerjoin(LigneBonCommande, LigneBonCommande.id == MouvementStock.ligne_bon_commande_id)
        .outerjoin(BonCommande, BonCommande.id == LigneBonCommande.bon_commande_id)
        .where(MouvementStock.produit_id == produit_id)
    )
    total = db.scalar(
        select(func.count())
        .select_from(MouvementStock)
        .where(MouvementStock.produit_id == produit_id)
    )
    lignes = db.execute(
        requete.order_by(MouvementStock.id.desc()).offset((page - 1) * taille).limit(taille)
    ).all()
    return lignes, total


def alertes(db: Session) -> list[dict]:
    """ERP-10 : produits actifs au seuil d'alerte ou en rupture (vue v_alertes_stock)."""
    return [
        dict(ligne._mapping)
        for ligne in db.execute(
            text("SELECT * FROM v_alertes_stock ORDER BY stock_actuel, reference")
        )
    ]


def controle(db: Session) -> list[dict]:
    """D-010 : produits dont la copie du stock diffère de la somme des mouvements.
    Doit toujours être vide."""
    return [dict(ligne._mapping) for ligne in db.execute(text("SELECT * FROM v_controle_stock"))]


def produits_en_stock(db: Session, q: str | None, page: int, taille: int):
    requete = select(Produit).where(Produit.actif)
    if q:
        motif = f"%{q.strip()}%"
        requete = requete.where(Produit.nom.ilike(motif) | Produit.reference.ilike(motif))
    total = db.scalar(select(func.count()).select_from(requete.subquery()))
    produits = (
        db.scalars(requete.order_by(Produit.reference).offset((page - 1) * taille).limit(taille))
        .unique()
        .all()
    )
    avec_mouvements = set(
        db.scalars(
            select(MouvementStock.produit_id)
            .where(MouvementStock.produit_id.in_([p.id for p in produits]))
            .distinct()
        )
    )
    return produits, avec_mouvements, total


def valeur_totale(db: Session) -> Decimal:
    """Valeur du stock au coût moyen (ERP-08)."""
    return db.scalar(
        select(func.coalesce(func.sum(Produit.stock_actuel * Produit.prix_achat_ref), 0)).where(
            Produit.actif
        )
    )
