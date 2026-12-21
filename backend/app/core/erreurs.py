"""Le dernier filet : ce que l'API répond quand une exception n'a été rattrapée nulle part.

Trois catégories d'erreurs, trois traitements (D-035) :

1. Erreurs ATTENDUES, du métier : « stock insuffisant », « code incorrect ». Chaque
   module a sa classe (ErreurCatalogue, ErreurFinance...) ; la route la rattrape et
   répond 400, 404 ou 409 avec un message utile. Rien à faire ici.
2. Pannes d'un service EXTÉRIEUR : PostgreSQL injoignable. Ce n'est pas un bug, c'est
   temporaire : 503 « réessayez », et une ligne dans le journal technique.
3. BUGS : tout le reste (KeyError, TypeError...). Le visiteur reçoit un message
   générique et une RÉFÉRENCE ; le journal technique reçoit la pile d'appels complète
   sous la même référence. Le détail ne part jamais vers le navigateur : il peut
   contenir des noms de tables, des chemins de fichiers, voire des secrets.

La référence fait le lien : le client cite « 7F3A9C21 » au support, le développeur
cherche `docker compose logs backend | grep 7F3A9C21` et trouve la pile d'appels.
"""

import logging
import uuid

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError

journal = logging.getLogger(__name__)

MESSAGE_INTERNE = "Erreur interne du serveur. Référence de l'incident : {reference}"
MESSAGE_INDISPONIBLE = "Service momentanément indisponible. Réessayez dans un instant."
MESSAGE_CONFLIT = (
    "Cette opération contredit une donnée existante (doublon ou élément lié manquant)."
)


def nouvelle_reference() -> str:
    """8 caractères hexadécimaux : assez pour ne pas se tromper, assez court pour être dicté."""
    return uuid.uuid4().hex[:8].upper()


def _contrainte(erreur: Exception) -> str:
    """Le nom de la contrainte violée (psycopg le fournit), pour le journal seulement."""
    diagnostic = getattr(erreur.orig, "diag", None)
    return getattr(diagnostic, "constraint_name", None) or "inconnue"


async def base_indisponible(request: Request, erreur: Exception) -> JSONResponse:
    reference = nouvelle_reference()
    # warning et pas exception : la pile d'appels n'apprendrait rien, la cause est dehors
    journal.warning(
        "Incident %s : base de données indisponible (%s %s) : %s",
        reference,
        request.method,
        request.url.path,
        type(getattr(erreur, "orig", erreur)).__name__,
    )
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": MESSAGE_INDISPONIBLE, "reference": reference},
        headers={"Retry-After": "5"},
    )


async def conflit_base(request: Request, erreur: Exception) -> JSONResponse:
    # Les modules rattrapent eux-mêmes les doublons qu'ils savent expliquer (e-mail déjà
    # utilisé...). Arriver ici signifie un cas non prévu : 409 plutôt que 500, car la
    # BASE a refusé, comme elle le doit ; et une trace pour ajouter un message précis.
    reference = nouvelle_reference()
    journal.warning(
        "Incident %s : contrainte %s violée (%s %s)",
        reference,
        _contrainte(erreur),
        request.method,
        request.url.path,
    )
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": MESSAGE_CONFLIT, "reference": reference},
    )


def installer(app: FastAPI) -> None:
    """Branche les gestionnaires sur l'application (appelé une fois, dans main.py)."""
    app.add_exception_handler(OperationalError, base_indisponible)
    app.add_exception_handler(IntegrityError, conflit_base)

    @app.middleware("http")
    async def capturer_incidents(request: Request, suivant):
        # L'équivalent d'un try/catch autour de TOUTES les routes. Les HTTPException et
        # les deux familles ci-dessus sont traitées plus près de la route ; seules les
        # exceptions que personne n'attendait arrivent jusqu'ici.
        try:
            return await suivant(request)
        except Exception:
            reference = nouvelle_reference()
            # exception() = niveau ERROR + la pile d'appels complète, dans le journal
            journal.exception(
                "Incident %s : erreur inattendue sur %s %s",
                reference,
                request.method,
                request.url.path,
            )
            return JSONResponse(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                content={
                    "detail": MESSAGE_INTERNE.format(reference=reference),
                    "reference": reference,
                },
            )
