"""Routes de la mesure d'audience (D-029)."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.limiteur import Limiteur, adresse_client
from app.modules.audience import collecte, indicateurs
from app.modules.audience.schemas import Audience, MesureEntree
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.erp.indicateurs import ErreurPeriode

router = APIRouter(prefix="/api")

# 600 événements par heure et par adresse : un humain très actif en fait 100.
# Au-delà, c'est un script qui gonfle les chiffres : on l'arrête.
limiteur_mesure = Limiteur("mesure", maximum=600, fenetre_secondes=3600)

Db = Annotated[Session, Depends(get_db)]
Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]


@router.post(
    "/mesure",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Boutique"],
    dependencies=[Depends(limiteur_mesure)],
    summary="Enregistrer une page vue ou un événement (sans donnée personnelle)",
)
def mesurer(mesure: MesureEntree, request: Request, db: Db) -> Response:
    # Toujours 204, robot ou non : ne rien apprendre à qui teste le filtre.
    collecte.enregistrer(db, mesure, adresse_client(request))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/admin/audience", response_model=Audience, tags=["Back-office"])
def audience(
    _: Gestionnaire, db: Db, debut: date | None = None, fin: date | None = None
) -> Audience:
    try:
        return indicateurs.tableau_de_bord(db, debut, fin)
    except ErreurPeriode as erreur:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(erreur)) from erreur
