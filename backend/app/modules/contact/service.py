"""Règles métier du formulaire de contact."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.events import publier
from app.modules.contact.models import DemandeContact
from app.modules.contact.schemas import DemandeContactCreation


def enregistrer_demande(db: Session, donnees: DemandeContactCreation) -> DemandeContact | None:
    """Renvoie None si la demande vient d'un robot (piège rempli) : on ne l'enregistre
    pas, mais on répond quand même « merci » pour ne pas l'aider à s'adapter."""
    if donnees.site_web:
        return None
    demande = DemandeContact(**donnees.model_dump(exclude={"site_web"}))
    db.add(demande)
    db.commit()
    # En V2, le CRM s'abonnera à cet événement pour créer un lead.
    publier("contact.recu", {"demande_id": demande.id, "sujet": demande.sujet})
    return demande


def lister_demandes(db: Session, statut: str | None = None) -> list[DemandeContact]:
    requete = select(DemandeContact).order_by(DemandeContact.cree_le.desc())
    if statut:
        requete = requete.where(DemandeContact.statut == statut)
    return list(db.scalars(requete.limit(200)))


def changer_statut(
    db: Session, demande: DemandeContact, statut: str, auteur_id: int
) -> DemandeContact:
    avant = demande.statut
    demande.statut = statut
    if statut == "traitee":
        demande.traitee_par_id = auteur_id
        demande.traitee_le = datetime.now(UTC)
    journaliser(
        db,
        action="contact.statut_modifie",
        entite="demandes_contact",
        entite_id=demande.id,
        avant={"statut": avant},
        apres={"statut": statut},
        utilisateur_id=auteur_id,
    )
    db.commit()
    return demande
