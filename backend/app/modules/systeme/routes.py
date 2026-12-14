"""Module Système : état de santé de la plateforme.

`GET /api/sante` indique si l'API, PostgreSQL et Redis fonctionnent. Docker,
le frontend et plus tard la supervision s'en servent pour savoir si tout va bien.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Response, status
from pydantic import BaseModel

from app.core.cache import verifier_cache
from app.core.config import Settings, get_settings
from app.core.database import verifier_base

router = APIRouter(prefix="/api", tags=["Système"])


class EtatSante(BaseModel):
    statut: str  # "ok" si tout fonctionne, "degrade" sinon
    version: str
    environnement: str
    services: dict[str, str]


# Les vérifications sont fournies par des dépendances : dans les tests, on peut
# les remplacer par de fausses fonctions sans démarrer PostgreSQL ni Redis.
def get_verifications() -> dict:
    return {"base_de_donnees": verifier_base, "cache": verifier_cache}


@router.get("/sante", response_model=EtatSante, summary="État de santé de la plateforme")
def sante(
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    verifications: Annotated[dict, Depends(get_verifications)],
) -> EtatSante:
    services = {}
    for nom, verifier in verifications.items():
        try:
            verifier()
            services[nom] = "ok"
        except Exception:  # on ne renvoie pas le détail de l'erreur : il peut contenir des secrets
            services[nom] = "indisponible"

    tout_va_bien = all(etat == "ok" for etat in services.values())
    if not tout_va_bien:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE

    return EtatSante(
        statut="ok" if tout_va_bien else "degrade",
        version=settings.app_version,
        environnement=settings.environnement,
        services=services,
    )
