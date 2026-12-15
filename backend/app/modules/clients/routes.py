"""Routes des clients : création de compte et fiches du back-office."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.limiteur import Limiteur
from app.modules.auth import service as auth_service
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.auth.schemas import Jetons
from app.modules.catalogue.schemas import Page
from app.modules.clients import service
from app.modules.clients.models import Client
from app.modules.clients.schemas import ClientLecture, Inscription
from app.modules.commandes import service as commandes

router = APIRouter(prefix="/api")

# Création de comptes : 5 par IP et par heure (freine la création de comptes en masse)
limiteur_inscription = Limiteur("inscription", maximum=5, fenetre_secondes=3600)

Db = Annotated[Session, Depends(get_db)]
Lecteur = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]


@router.post(
    "/compte/inscription",
    response_model=Jetons,
    status_code=status.HTTP_201_CREATED,
    tags=["Mon compte"],
    dependencies=[Depends(limiteur_inscription)],
    summary="Créer un compte client (connecté aussitôt)",
)
def inscription(
    donnees: Inscription, db: Db, settings: Annotated[Settings, Depends(get_settings)]
) -> Jetons:
    try:
        utilisateur = service.inscrire(db, donnees)
    except auth_service.ConflitEmail:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "Un compte existe déjà avec cet e-mail. Connectez-vous."
        ) from None
    except service.TelephoneDejaUtilise:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Ce numéro est déjà enregistré. Laissez-le vide ou contactez-nous.",
        ) from None
    return Jetons(
        jeton_acces=auth_service.creer_jeton(utilisateur, "acces", settings),
        jeton_renouvellement=auth_service.creer_jeton(utilisateur, "renouvellement", settings),
        expire_dans=settings.jwt_duree_acces_minutes * 60,
    )


@router.get("/admin/clients", response_model=Page[ClientLecture], tags=["Back-office"])
def admin_lister(
    _: Lecteur,
    db: Db,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[ClientLecture]:
    clients, total = service.rechercher(db, q, page, taille)
    nombres = commandes.nombres_par_client(db, [c.id for c in clients])
    return Page(
        elements=service.lecture(db, clients, nombres), total=total, page=page, taille=taille
    )


@router.get("/admin/clients/{client_id}", response_model=ClientLecture, tags=["Back-office"])
def admin_lire(client_id: int, _: Lecteur, db: Db) -> ClientLecture:
    client = db.get(Client, client_id)
    if client is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Client introuvable")
    nombres = commandes.nombres_par_client(db, [client.id])
    return service.lecture(db, [client], nombres)[0]
