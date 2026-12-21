"""Dépenses (ERP-06) et revenus divers (ERP-07).

Une dépense se corrige ou se supprime (une erreur de saisie arrive), mais jamais en
silence : chaque changement va au journal d'audit, avec l'avant et l'après.

Les pièces justificatives (reçu, facture fournisseur) sont des fichiers PRIVÉS :
rangés hors de /media, sous un nom aléatoire, et lus seulement à travers l'API par
un compte autorisé. Le format est vérifié sur les premiers octets du fichier, pas
sur son nom.
"""

import uuid
from datetime import date, datetime
from decimal import Decimal
from pathlib import Path

from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.fichiers import annuler_si_rollback, ecrire_atomiquement, effacer_apres_commit
from app.core.sequences import DAKAR
from app.modules.catalogue.service import format_image
from app.modules.erp.models import (
    BonCommande,
    CategorieDepense,
    Depense,
    Fournisseur,
    RevenuDivers,
)
from app.modules.erp.schemas_gestion import (
    DepenseEcriture,
    DepenseLecture,
    RevenuConsolide,
    RevenuEcriture,
)

ZERO = Decimal("0")
TYPES_PIECE = {
    "pdf": "application/pdf",
    "jpg": "image/jpeg",
    "png": "image/png",
    "webp": "image/webp",
}


class ErreurFinance(Exception):
    """Erreur métier, avec un message destiné à l'équipe."""


def aujourd_hui() -> date:
    return datetime.now(DAKAR).date()


# --- Dépenses --------------------------------------------------------------------------


def lister_categories(db: Session) -> list[CategorieDepense]:
    return list(db.scalars(select(CategorieDepense).order_by(CategorieDepense.nom)))


def _verifier(db: Session, donnees: DepenseEcriture) -> int | None:
    """Contrôles métier ; renvoie le fournisseur à enregistrer (déduit du bon s'il manque)."""
    if donnees.date_depense > aujourd_hui():
        raise ErreurFinance("Une dépense ne peut pas être datée dans le futur.")
    if db.get(CategorieDepense, donnees.categorie_id) is None:
        raise ErreurFinance("Catégorie de dépense inconnue.")
    fournisseur_id = donnees.fournisseur_id
    if fournisseur_id is not None and db.get(Fournisseur, fournisseur_id) is None:
        raise ErreurFinance("Fournisseur introuvable.")
    if donnees.bon_commande_id is not None:
        bon = db.get(BonCommande, donnees.bon_commande_id)
        if bon is None:
            raise ErreurFinance("Bon de commande introuvable.")
        if fournisseur_id is not None and bon.fournisseur_id != fournisseur_id:
            raise ErreurFinance("Ce bon de commande est celui d'un autre fournisseur.")
        fournisseur_id = bon.fournisseur_id
    return fournisseur_id


def _photo(depense: Depense) -> dict:
    """Ce que le journal d'audit retient d'une dépense."""
    return {
        "categorie_id": depense.categorie_id,
        "libelle": depense.libelle,
        "montant": str(depense.montant),
        "date_depense": depense.date_depense.isoformat(),
        "fournisseur_id": depense.fournisseur_id,
        "bon_commande_id": depense.bon_commande_id,
        "moyen_paiement": depense.moyen_paiement,
    }


def creer_depense(db: Session, donnees: DepenseEcriture, auteur_id: int) -> Depense:
    fournisseur_id = _verifier(db, donnees)
    depense = Depense(
        **donnees.model_dump(exclude={"fournisseur_id"}),
        fournisseur_id=fournisseur_id,
        auteur_id=auteur_id,
    )
    db.add(depense)
    db.flush()
    journaliser(
        db,
        action="depense.creee",
        entite="depenses",
        entite_id=depense.id,
        apres=_photo(depense),
        utilisateur_id=auteur_id,
    )
    return depense


def modifier_depense(
    db: Session, depense: Depense, donnees: DepenseEcriture, auteur_id: int
) -> Depense:
    fournisseur_id = _verifier(db, donnees)
    avant = _photo(depense)
    for champ, valeur in donnees.model_dump(exclude={"fournisseur_id"}).items():
        setattr(depense, champ, valeur)
    depense.fournisseur_id = fournisseur_id
    db.flush()
    db.refresh(depense, ["categorie", "fournisseur", "bon_commande"])
    journaliser(
        db,
        action="depense.modifiee",
        entite="depenses",
        entite_id=depense.id,
        avant=avant,
        apres=_photo(depense),
        utilisateur_id=auteur_id,
    )
    return depense


def supprimer_depense(db: Session, depense: Depense, dossier: str, auteur_id: int) -> None:
    journaliser(
        db,
        action="depense.supprimee",
        entite="depenses",
        entite_id=depense.id,
        avant={**_photo(depense), "piece": depense.piece_justificative},
        utilisateur_id=auteur_id,
    )
    piece = depense.piece_justificative
    db.delete(depense)
    db.flush()
    if piece:
        # Effacé seulement APRÈS le commit (fait par la route) : si le commit échoue, la
        # dépense existe toujours et sa pièce aussi (D-035). Avant, le fichier partait
        # dès le flush : un commit raté laissait une dépense sans sa pièce.
        effacer_apres_commit(db, Path(dossier) / piece)


def format_piece(contenu: bytes) -> str | None:
    if contenu.startswith(b"%PDF-"):
        return "pdf"
    return format_image(contenu)


def joindre_piece(
    db: Session, depense: Depense, contenu: bytes, dossier: str, taille_max: int, auteur_id: int
) -> Depense:
    if not contenu:
        raise ErreurFinance("Fichier vide.")
    if len(contenu) > taille_max:
        raise ErreurFinance(f"Fichier trop lourd (maximum {taille_max // 1024 // 1024} Mo).")
    extension = format_piece(contenu)
    if extension is None:
        raise ErreurFinance("Format refusé : PDF, JPEG, PNG ou WebP uniquement.")
    nom = f"{uuid.uuid4().hex}.{extension}"
    racine = Path(dossier)
    ecrire_atomiquement(racine / nom, contenu)
    annuler_si_rollback(db, racine / nom)  # commit raté : la nouvelle pièce disparaît
    ancienne = depense.piece_justificative
    depense.piece_justificative = nom
    journaliser(
        db,
        action="depense.piece_jointe",
        entite="depenses",
        entite_id=depense.id,
        avant={"piece": ancienne},
        apres={"piece": nom, "octets": len(contenu)},
        utilisateur_id=auteur_id,
    )
    db.flush()
    if ancienne:
        # L'ancienne pièce n'est effacée qu'après le commit de la route (D-035)
        effacer_apres_commit(db, racine / ancienne)
    return depense


def chemin_piece(depense: Depense, dossier: str) -> tuple[Path, str] | None:
    """Chemin du fichier et son type MIME, ou None s'il n'y a pas de pièce."""
    if not depense.piece_justificative:
        return None
    # Le nom vient de la base (uuid + extension), jamais d'un utilisateur. On vérifie
    # quand même qu'il ne sort pas du dossier : une ceinture ET des bretelles.
    racine = Path(dossier).resolve()
    chemin = (racine / depense.piece_justificative).resolve()
    if chemin.parent != racine or not chemin.is_file():
        return None
    extension = chemin.suffix.lstrip(".")
    return chemin, TYPES_PIECE.get(extension, "application/octet-stream")


def _filtre_depenses(debut, fin, categorie_id):
    conditions = []
    if debut:
        conditions.append(Depense.date_depense >= debut)
    if fin:
        conditions.append(Depense.date_depense <= fin)
    if categorie_id:
        conditions.append(Depense.categorie_id == categorie_id)
    return conditions


def lister_depenses(
    db: Session,
    debut: date | None = None,
    fin: date | None = None,
    categorie_id: int | None = None,
    page: int = 1,
    taille: int = 50,
) -> tuple[list[Depense], int, Decimal]:
    conditions = _filtre_depenses(debut, fin, categorie_id)
    nombre, total = db.execute(
        select(func.count(), func.coalesce(func.sum(Depense.montant), 0)).where(*conditions)
    ).one()
    elements = db.scalars(
        select(Depense)
        .where(*conditions)
        .order_by(Depense.date_depense.desc(), Depense.id.desc())
        .offset((page - 1) * taille)
        .limit(taille)
    ).unique()
    return list(elements), nombre, Decimal(total)


def lecture_depense(depense: Depense) -> DepenseLecture:
    return DepenseLecture(
        id=depense.id,
        categorie_id=depense.categorie_id,
        categorie_nom=depense.categorie.nom,
        charge=depense.categorie.charge,
        libelle=depense.libelle,
        montant=depense.montant,
        date_depense=depense.date_depense,
        fournisseur_id=depense.fournisseur_id,
        fournisseur_nom=depense.fournisseur.nom if depense.fournisseur else None,
        bon_commande_id=depense.bon_commande_id,
        bon_commande_numero=depense.bon_commande.numero if depense.bon_commande else None,
        moyen_paiement=depense.moyen_paiement,
        a_piece=depense.piece_justificative is not None,
        cree_le=depense.cree_le,
    )


# --- Revenus divers --------------------------------------------------------------------


def _photo_revenu(revenu: RevenuDivers) -> dict:
    return {
        "libelle": revenu.libelle,
        "nature": revenu.nature,
        "montant": str(revenu.montant),
        "date_revenu": revenu.date_revenu.isoformat(),
    }


def creer_revenu(db: Session, donnees: RevenuEcriture, auteur_id: int) -> RevenuDivers:
    if donnees.date_revenu > aujourd_hui():
        raise ErreurFinance("Un revenu ne peut pas être daté dans le futur.")
    revenu = RevenuDivers(**donnees.model_dump(), auteur_id=auteur_id)
    db.add(revenu)
    db.flush()
    journaliser(
        db,
        action="revenu.cree",
        entite="revenus_divers",
        entite_id=revenu.id,
        apres=_photo_revenu(revenu),
        utilisateur_id=auteur_id,
    )
    return revenu


def modifier_revenu(
    db: Session, revenu: RevenuDivers, donnees: RevenuEcriture, auteur_id: int
) -> RevenuDivers:
    if donnees.date_revenu > aujourd_hui():
        raise ErreurFinance("Un revenu ne peut pas être daté dans le futur.")
    avant = _photo_revenu(revenu)
    for champ, valeur in donnees.model_dump().items():
        setattr(revenu, champ, valeur)
    db.flush()
    journaliser(
        db,
        action="revenu.modifie",
        entite="revenus_divers",
        entite_id=revenu.id,
        avant=avant,
        apres=_photo_revenu(revenu),
        utilisateur_id=auteur_id,
    )
    return revenu


def supprimer_revenu(db: Session, revenu: RevenuDivers, auteur_id: int) -> None:
    journaliser(
        db,
        action="revenu.supprime",
        entite="revenus_divers",
        entite_id=revenu.id,
        avant=_photo_revenu(revenu),
        utilisateur_id=auteur_id,
    )
    db.delete(revenu)
    db.flush()


def lister_revenus(
    db: Session, debut: date | None = None, fin: date | None = None
) -> list[RevenuDivers]:
    requete = select(RevenuDivers).order_by(RevenuDivers.date_revenu.desc(), RevenuDivers.id.desc())
    if debut:
        requete = requete.where(RevenuDivers.date_revenu >= debut)
    if fin:
        requete = requete.where(RevenuDivers.date_revenu <= fin)
    return list(db.scalars(requete))


def revenus_consolides(db: Session, debut: date, fin: date) -> list[RevenuConsolide]:
    """ERP-07 : ventes encaissées + revenus divers, depuis la vue v_revenus."""
    lignes = db.execute(
        text("""
            SELECT date_revenu, origine, reference, montant FROM v_revenus
            WHERE date_revenu BETWEEN :debut AND :fin
            ORDER BY date_revenu DESC, reference
        """),
        {"debut": debut, "fin": fin},
    ).mappings()
    return [RevenuConsolide(**ligne) for ligne in lignes]
