"""Dépendances FastAPI de sécurité, utilisées par tous les modules.

    @router.get("/admin/produits")
    def lister(utilisateur: Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]):

`administrateur` a toujours accès : inutile de le répéter sur chaque route.
"""

import uuid
from collections.abc import Callable
from typing import Annotated

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.modules.auth import sessions
from app.modules.auth.models import Utilisateur
from app.modules.auth.service import ErreurAuthentification, decoder_jeton, utilisateur_actif

# auto_error=False : on renvoie nous-mêmes un 401 avec un message en français
_schema_bearer = HTTPBearer(auto_error=False)

NON_CONNECTE = HTTPException(
    status.HTTP_401_UNAUTHORIZED,
    "Connexion requise",
    headers={"WWW-Authenticate": "Bearer"},
)


def utilisateur_courant(
    identifiants: Annotated[HTTPAuthorizationCredentials | None, Depends(_schema_bearer)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Utilisateur:
    if identifiants is None:
        raise NON_CONNECTE
    try:
        contenu = decoder_jeton(identifiants.credentials, "acces", settings)
        # Une requête SQL de plus par appel : c'est le prix d'une déconnexion qui
        # coupe l'accès tout de suite, au lieu d'attendre 15 minutes (D-032).
        sessions.active(db, contenu.session_id, contenu.utilisateur_id)
        return utilisateur_actif(db, contenu.utilisateur_id)
    except ErreurAuthentification:
        raise NON_CONNECTE from None


def session_courante(
    identifiants: Annotated[HTTPAuthorizationCredentials | None, Depends(_schema_bearer)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> uuid.UUID:
    """L'identifiant de la session de la requête. À utiliser APRÈS utilisateur_courant,
    qui a déjà vérifié le jeton et la session (D-034 : « fermer les AUTRES sessions »)."""
    if identifiants is None:
        raise NON_CONNECTE
    try:
        return decoder_jeton(identifiants.credentials, "acces", settings).session_id
    except ErreurAuthentification:
        raise NON_CONNECTE from None


def utilisateur_optionnel(
    identifiants: Annotated[HTTPAuthorizationCredentials | None, Depends(_schema_bearer)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Utilisateur | None:
    """Pour les routes ouvertes à tous (commander) : l'utilisateur s'il est connecté.

    Un jeton présent mais invalide est refusé (401) plutôt qu'ignoré : sinon une
    commande passée avec une session expirée partirait sans être reliée au compte.
    """
    if identifiants is None:
        return None
    return utilisateur_courant(identifiants, db, settings)


def exiger_role(*roles: str) -> Callable[..., Utilisateur]:
    """Fabrique une dépendance qui n'accepte que certains rôles (401 puis 403).

    C'est une fonction qui renvoie une fonction (une « fermeture ») : `roles`
    reste mémorisé dans `verifier`. Voir ROADMAP_PYTHON 6.1.
    """
    autorises = {"administrateur", *roles}

    def verifier(utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)]) -> Utilisateur:
        if utilisateur.role.code not in autorises:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Accès refusé pour ce rôle")
        return utilisateur

    return verifier
