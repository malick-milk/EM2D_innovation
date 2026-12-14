"""Routes du formulaire de contact."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.limiteur import Limiteur
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.contact import service
from app.modules.contact.models import DemandeContact
from app.modules.contact.schemas import (
    DemandeContactCreation,
    DemandeContactLecture,
    DemandeContactStatut,
    Statut,
)

router = APIRouter(prefix="/api")

# 5 messages par IP et par heure : largement assez pour un humain
limiteur_contact = Limiteur("contact", maximum=5, fenetre_secondes=3600)

Db = Annotated[Session, Depends(get_db)]
Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]


@router.post(
    "/contact",
    status_code=status.HTTP_201_CREATED,
    tags=["Boutique"],
    dependencies=[Depends(limiteur_contact)],
    summary="Envoyer un message",
)
def envoyer(donnees: DemandeContactCreation, db: Db) -> dict[str, str]:
    service.enregistrer_demande(db, donnees)
    return {"message": "Merci, nous vous répondrons rapidement."}


@router.get(
    "/admin/demandes-contact", response_model=list[DemandeContactLecture], tags=["Back-office"]
)
def lister(_: Gestionnaire, db: Db, statut: Statut | None = None) -> list[DemandeContact]:
    return service.lister_demandes(db, statut)


@router.patch(
    "/admin/demandes-contact/{demande_id}",
    response_model=DemandeContactLecture,
    tags=["Back-office"],
)
def changer_statut(
    demande_id: int, donnees: DemandeContactStatut, auteur: Gestionnaire, db: Db
) -> DemandeContact:
    demande = db.get(DemandeContact, demande_id)
    if demande is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Demande introuvable")
    return service.changer_statut(db, demande, donnees.statut, auteur.id)
