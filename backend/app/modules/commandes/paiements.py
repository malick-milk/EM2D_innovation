"""Encaissements d'une commande (ECO-05), saisis par l'équipe à l'étape 3 (D-021).

Règles :
1. On n'encaisse pas plus que le reste à payer (pas de trop-perçu à rendre par erreur).
2. Une référence Wave / Orange Money est obligatoire et UNIQUE : le même SMS de
   confirmation ne peut pas être saisi deux fois (la base le garantit aussi).
3. On ne supprime jamais un paiement : on le marque « remboursé ». L'historique reste.
4. `commandes.statut_paiement` est un RÉSUMÉ recalculé après chaque changement,
   jamais modifié à la main : il ne peut pas contredire la liste des paiements.
"""

from datetime import UTC, datetime

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.events import publier
from app.modules.commandes.models import Commande, Paiement
from app.modules.commandes.schemas import PaiementCreation
from app.modules.commandes.service import ZERO, ErreurCommande, montant_paye

# Paiements électroniques : la référence de transaction prouve l'encaissement
MOYENS_AVEC_REFERENCE = {"wave", "orange_money", "virement", "cheque"}


def recalculer_statut_paiement(commande: Commande) -> str:
    paye = montant_paye(commande)
    if paye >= commande.total_ttc and paye > ZERO:
        statut = "paye"
    elif paye > ZERO:
        statut = "partiel"
    elif any(p.statut == "rembourse" for p in commande.paiements):
        statut = "rembourse"
    else:
        statut = "non_paye"
    commande.statut_paiement = statut
    return statut


def enregistrer(
    db: Session, commande: Commande, donnees: PaiementCreation, auteur_id: int
) -> Paiement:
    if commande.statut == "annulee":
        raise ErreurCommande("Commande annulée : aucun encaissement possible.")
    reste = commande.total_ttc - montant_paye(commande)
    if donnees.montant > reste:
        raise ErreurCommande(f"Le montant dépasse le reste à payer ({reste:.0f} FCFA).")
    if donnees.moyen in MOYENS_AVEC_REFERENCE and not donnees.reference_externe:
        raise ErreurCommande("Indiquez la référence de la transaction (SMS, numéro de chèque…).")

    paiement = Paiement(
        commande_id=commande.id,
        moyen=donnees.moyen,
        montant=donnees.montant,
        statut="reussi",
        reference_externe=donnees.reference_externe,
        recu_le=datetime.now(UTC),
        enregistre_par_id=auteur_id,
        note=donnees.note,
    )
    try:
        # Point de sauvegarde : si la référence existe déjà, on annule seulement cet ajout
        with db.begin_nested():
            db.add(paiement)
            db.flush()
    except IntegrityError:
        raise ErreurCommande("Cette référence de transaction est déjà enregistrée.") from None

    db.refresh(commande, ["paiements"])
    avant = commande.statut_paiement
    apres = recalculer_statut_paiement(commande)
    journaliser(
        db,
        action="paiement.enregistre",
        entite="paiements",
        entite_id=paiement.id,
        apres={
            "commande": commande.numero,
            "moyen": paiement.moyen,
            "montant": str(paiement.montant),
            "statut_paiement": [avant, apres],
        },
        utilisateur_id=auteur_id,
    )
    publier("paiement.recu", {"paiement_id": paiement.id, "commande_id": commande.id, "db": db})
    db.commit()
    return paiement


def rembourser(db: Session, paiement: Paiement, auteur_id: int, motif: str) -> Commande:
    if paiement.statut != "reussi":
        raise ErreurCommande("Seul un paiement reçu peut être remboursé.")
    paiement.statut = "rembourse"
    commande = db.get_one(Commande, paiement.commande_id)
    db.flush()
    db.refresh(commande, ["paiements"])
    recalculer_statut_paiement(commande)
    journaliser(
        db,
        action="paiement.rembourse",
        entite="paiements",
        entite_id=paiement.id,
        avant={"statut": "reussi"},
        apres={"statut": "rembourse", "montant": str(paiement.montant), "motif": motif},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return commande


def trouver(db: Session, paiement_id: int) -> Paiement | None:
    return db.get(Paiement, paiement_id)
