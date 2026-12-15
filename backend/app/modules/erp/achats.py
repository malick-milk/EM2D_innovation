"""Fournisseurs, prix d'achat et bons de commande (ERP-02, ERP-03).

Cycle d'un bon de commande :

    brouillon --envoyer--> envoye --réception--> partiellement_recu --réception--> recu
        |                    |
        +------annuler-------+   (seulement si rien n'a été reçu)

Seul un brouillon se modifie. La réception fait entrer la marchandise en stock
(mouvements `entree_achat`, liés à la ligne du bon) et recalcule le coût moyen.
"""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.events import publier
from app.core.sequences import DAKAR, prochain_numero
from app.modules.catalogue.models import Produit
from app.modules.erp import stock
from app.modules.erp.models import BonCommande, Fournisseur, LigneBonCommande, ProduitFournisseur
from app.modules.erp.schemas import (
    BonDetail,
    BonEcriture,
    BonResume,
    FournisseurEcriture,
    LigneBonLecture,
    Reception,
    Tarif,
    TarifLecture,
)

EN_COURS = ("envoye", "partiellement_recu")


class ErreurAchat(Exception):
    """Erreur métier, avec un message destiné à l'équipe."""


# --- Fournisseurs ----------------------------------------------------------------------


def lister_fournisseurs(
    db: Session, q: str | None = None, actifs: bool = False
) -> list[Fournisseur]:
    requete = select(Fournisseur).order_by(Fournisseur.nom)
    if actifs:
        requete = requete.where(Fournisseur.actif)
    if q:
        requete = requete.where(Fournisseur.nom.ilike(f"%{q.strip()}%"))
    return list(db.scalars(requete))


def enregistrer_fournisseur(
    db: Session,
    donnees: FournisseurEcriture,
    auteur_id: int,
    fournisseur: Fournisseur | None = None,
) -> Fournisseur:
    valeurs = donnees.model_dump()
    creation = fournisseur is None
    fournisseur = fournisseur or Fournisseur()
    for cle, valeur in valeurs.items():
        setattr(fournisseur, cle, valeur)
    try:
        with db.begin_nested():
            db.add(fournisseur)
            db.flush()
    except IntegrityError:
        raise ErreurAchat("Un fournisseur porte déjà ce nom.") from None
    journaliser(
        db,
        action="fournisseur.cree" if creation else "fournisseur.modifie",
        entite="fournisseurs",
        entite_id=fournisseur.id,
        apres={"nom": fournisseur.nom, "actif": fournisseur.actif},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return fournisseur


# --- Prix d'achat par fournisseur ------------------------------------------------------


def _tarif_lecture(t: ProduitFournisseur) -> TarifLecture:
    return TarifLecture(
        produit_id=t.produit_id,
        produit_reference=t.produit.reference,
        produit_nom=t.produit.nom,
        fournisseur_id=t.fournisseur_id,
        fournisseur_nom=t.fournisseur.nom,
        prix_achat=t.prix_achat,
        reference_fournisseur=t.reference_fournisseur,
        delai_jours=t.delai_jours,
        fournisseur_principal=t.fournisseur_principal,
    )


def tarifs(db: Session, *, produit_id: int | None = None, fournisseur_id: int | None = None):
    requete = select(ProduitFournisseur)
    if produit_id:
        requete = requete.where(ProduitFournisseur.produit_id == produit_id)
    if fournisseur_id:
        requete = requete.where(ProduitFournisseur.fournisseur_id == fournisseur_id)
    lignes = db.scalars(requete).all()
    return sorted(
        (_tarif_lecture(t) for t in lignes),
        key=lambda t: (not t.fournisseur_principal, t.prix_achat),
    )


def definir_tarif(
    db: Session, produit_id: int, donnees: Tarif, auteur_id: int
) -> list[TarifLecture]:
    if db.get(Produit, produit_id) is None or db.get(Fournisseur, donnees.fournisseur_id) is None:
        raise ErreurAchat("Produit ou fournisseur introuvable.")
    if donnees.fournisseur_principal:
        # Un seul fournisseur principal par produit (index unique partiel) : on retire
        # d'abord le drapeau des autres, sinon la base refuserait.
        for autre in db.scalars(
            select(ProduitFournisseur).where(
                ProduitFournisseur.produit_id == produit_id,
                ProduitFournisseur.fournisseur_principal,
            )
        ):
            autre.fournisseur_principal = False
        db.flush()
    tarif = db.get(ProduitFournisseur, (produit_id, donnees.fournisseur_id)) or ProduitFournisseur(
        produit_id=produit_id, fournisseur_id=donnees.fournisseur_id
    )
    for cle, valeur in donnees.model_dump(exclude={"fournisseur_id"}).items():
        setattr(tarif, cle, valeur)
    db.add(tarif)
    journaliser(
        db,
        action="produit.tarif_fournisseur",
        entite="produits",
        entite_id=produit_id,
        apres={"fournisseur_id": donnees.fournisseur_id, "prix_achat": str(donnees.prix_achat)},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return tarifs(db, produit_id=produit_id)


def retirer_tarif(db: Session, produit_id: int, fournisseur_id: int) -> None:
    tarif = db.get(ProduitFournisseur, (produit_id, fournisseur_id))
    if tarif is not None:
        db.delete(tarif)
        db.commit()


# --- Bons de commande ------------------------------------------------------------------


def _lignes(db: Session, donnees: BonEcriture) -> list[LigneBonCommande]:
    quantites: dict[int, int] = {}
    prix: dict[int, Decimal | None] = {}
    for ligne in donnees.lignes:  # deux lignes du même produit n'en font qu'une
        quantites[ligne.produit_id] = quantites.get(ligne.produit_id, 0) + ligne.quantite
        if ligne.prix_achat_unitaire is not None:  # 0 est un prix valable (échantillon offert)
            prix[ligne.produit_id] = ligne.prix_achat_unitaire
        prix.setdefault(ligne.produit_id, None)
    produits = {
        p.id: p for p in db.scalars(select(Produit).where(Produit.id.in_(quantites), Produit.actif))
    }
    manquants = set(quantites) - set(produits)
    if manquants:
        raise ErreurAchat("Produit introuvable ou archivé dans le bon de commande.")
    tarifs_fournisseur = {
        t.produit_id: t.prix_achat
        for t in db.scalars(
            select(ProduitFournisseur).where(
                ProduitFournisseur.fournisseur_id == donnees.fournisseur_id,
                ProduitFournisseur.produit_id.in_(quantites),
            )
        )
    }
    return [
        LigneBonCommande(
            produit_id=produit_id,
            quantite_commandee=quantite,
            prix_achat_unitaire=prix[produit_id]
            if prix[produit_id] is not None
            else tarifs_fournisseur.get(produit_id, produits[produit_id].prix_achat_ref),
        )
        for produit_id, quantite in quantites.items()
    ]


def _total(bon: BonCommande) -> Decimal:
    return sum((lig.prix_achat_unitaire * lig.quantite_commandee for lig in bon.lignes), Decimal(0))


def creer_bon(db: Session, donnees: BonEcriture, auteur_id: int) -> BonCommande:
    fournisseur = db.get(Fournisseur, donnees.fournisseur_id)
    if fournisseur is None or not fournisseur.actif:
        raise ErreurAchat("Fournisseur introuvable ou inactif.")
    bon = BonCommande(
        numero=prochain_numero(db, "bon_commande"),
        fournisseur_id=fournisseur.id,
        auteur_id=auteur_id,
        date_livraison_prevue=donnees.date_livraison_prevue,
        notes=donnees.notes,
    )
    bon.lignes = _lignes(db, donnees)
    bon.total_ht = _total(bon)
    db.add(bon)
    db.flush()
    journaliser(
        db,
        action="bon_commande.cree",
        entite="bons_commande_fournisseur",
        entite_id=bon.id,
        apres={"numero": bon.numero, "total_ht": str(bon.total_ht)},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return bon


def modifier_bon(
    db: Session, bon: BonCommande, donnees: BonEcriture, auteur_id: int
) -> BonCommande:
    if bon.statut != "brouillon":
        raise ErreurAchat("Seul un brouillon se modifie : le fournisseur a déjà reçu ce bon.")
    if donnees.fournisseur_id != bon.fournisseur_id:
        raise ErreurAchat("Pour changer de fournisseur, annulez ce bon et créez-en un autre.")
    bon.lignes.clear()
    db.flush()  # supprime d'abord les anciennes lignes (unicité bon + produit)
    bon.lignes.extend(_lignes(db, donnees))
    bon.total_ht = _total(bon)
    bon.date_livraison_prevue = donnees.date_livraison_prevue
    bon.notes = donnees.notes
    db.commit()
    return bon


def changer_statut_bon(db: Session, bon: BonCommande, action: str, auteur_id: int) -> BonCommande:
    avant = bon.statut
    if action == "envoyer":
        if bon.statut != "brouillon":
            raise ErreurAchat("Ce bon a déjà été envoyé.")
        bon.statut = "envoye"
        bon.date_commande = datetime.now(DAKAR).date()
    elif action == "annuler":
        if bon.statut not in ("brouillon", "envoye"):
            raise ErreurAchat("Un bon déjà (en partie) reçu ne s'annule pas.")
        bon.statut = "annule"
    else:
        raise ErreurAchat("Action inconnue.")
    journaliser(
        db,
        action=f"bon_commande.{action}",
        entite="bons_commande_fournisseur",
        entite_id=bon.id,
        avant={"statut": avant},
        apres={"statut": bon.statut},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return bon


def receptionner(db: Session, bon: BonCommande, donnees: Reception, auteur_id: int) -> BonCommande:
    """Réception (partielle ou totale) : chaque quantité reçue entre en stock."""
    if bon.statut not in EN_COURS:
        raise ErreurAchat("Seul un bon envoyé peut être réceptionné.")
    lignes = {lig.id: lig for lig in bon.lignes}
    recues = [(lignes.get(r.ligne_id), r.quantite) for r in donnees.lignes if r.quantite > 0]
    if not recues:
        raise ErreurAchat("Indiquez au moins une quantité reçue.")
    for ligne, quantite in recues:
        if ligne is None:
            raise ErreurAchat("Ligne inconnue dans ce bon.")
        reste = ligne.quantite_commandee - ligne.quantite_recue
        if quantite > reste:
            raise ErreurAchat(
                f"{ligne.produit.nom} : {quantite} reçus pour {reste} attendus. "
                "Un surplus se saisit comme un ajustement motivé."
            )
    produits = stock.verrouiller(db, [ligne.produit_id for ligne, _ in recues])
    for ligne, quantite in recues:
        stock.enregistrer(
            db,
            produits[ligne.produit_id],
            type="entree_achat",
            quantite=quantite,
            motif=f"Réception {bon.numero}",
            auteur_id=auteur_id,
            cout_unitaire=ligne.prix_achat_unitaire,
            ligne_bon_commande_id=ligne.id,
        )
        ligne.quantite_recue += quantite
    complet = all(lig.quantite_recue == lig.quantite_commandee for lig in bon.lignes)
    bon.statut = "recu" if complet else "partiellement_recu"
    journaliser(
        db,
        action="bon_commande.reception",
        entite="bons_commande_fournisseur",
        entite_id=bon.id,
        apres={"statut": bon.statut, "lignes": {lig.produit_id: q for lig, q in recues}},
        utilisateur_id=auteur_id,
    )
    publier("achat.receptionne", {"bon_commande_id": bon.id, "db": db})
    db.commit()
    return bon


def lire_bon(bon: BonCommande) -> BonDetail:
    return BonDetail(
        **resume_bon(bon).model_dump(),
        notes=bon.notes,
        lignes=[
            LigneBonLecture(
                id=lig.id,
                produit_id=lig.produit_id,
                produit_reference=lig.produit.reference,
                produit_nom=lig.produit.nom,
                quantite_commandee=lig.quantite_commandee,
                quantite_recue=lig.quantite_recue,
                prix_achat_unitaire=lig.prix_achat_unitaire,
            )
            for lig in bon.lignes
        ],
    )


def resume_bon(bon: BonCommande) -> BonResume:
    return BonResume(
        id=bon.id,
        numero=bon.numero,
        fournisseur_id=bon.fournisseur_id,
        fournisseur_nom=bon.fournisseur.nom,
        statut=bon.statut,
        date_commande=bon.date_commande,
        date_livraison_prevue=bon.date_livraison_prevue,
        total_ht=bon.total_ht,
        cree_le=bon.cree_le,
    )


def lister_bons(
    db: Session, *, statut: str | None, fournisseur_id: int | None, page: int, taille: int
) -> tuple[list[BonCommande], int]:
    requete = select(BonCommande)
    if statut == "en_cours":
        requete = requete.where(BonCommande.statut.in_(EN_COURS))
    elif statut:
        requete = requete.where(BonCommande.statut == statut)
    if fournisseur_id:
        requete = requete.where(BonCommande.fournisseur_id == fournisseur_id)
    total = db.scalar(select(func.count()).select_from(requete.subquery()))
    bons = db.scalars(
        requete.order_by(BonCommande.id.desc()).offset((page - 1) * taille).limit(taille)
    ).all()
    return list(bons), total


def quantites_en_commande(db: Session) -> dict[int, int]:
    """Par produit : quantité commandée aux fournisseurs et pas encore reçue."""
    return dict(
        db.execute(
            select(
                LigneBonCommande.produit_id,
                func.sum(LigneBonCommande.quantite_commandee - LigneBonCommande.quantite_recue),
            )
            .join(BonCommande)
            .where(BonCommande.statut.in_(EN_COURS))
            .group_by(LigneBonCommande.produit_id)
        ).all()
    )
