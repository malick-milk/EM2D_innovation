"""Point d'entrée de l'API EM2D Innovation.

Monolithe modulaire (cahier, section 7.3) : une seule application FastAPI, qui
assemble les routes de chaque module. Pour ajouter un module :
1. créer le dossier app/modules/<nom>/ (models.py, schemas.py, service.py, routes.py) ;
2. inclure son routeur ci-dessous ;
3. importer ses modèles dans migrations/env.py pour Alembic.
"""

import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.core import erreurs, journalisation
from app.core.cache import client_redis
from app.core.config import get_settings
from app.core.database import engine
from app.modules.audience.routes import router as audience_router
from app.modules.auth.routes import router as auth_router
from app.modules.catalogue.routes import router as catalogue_router
from app.modules.clients.routes import router as clients_router
from app.modules.commandes.routes import router as commandes_router
from app.modules.contact.routes import router as contact_router
from app.modules.erp import abonnements  # noqa: F401  (l'import inscrit les abonnés au bus)
from app.modules.erp.routes import router as erp_router
from app.modules.erp.routes_gestion import router as gestion_router
from app.modules.erp.routes_stock import router as stock_router
from app.modules.systeme.routes import router as systeme_router

settings = get_settings()
journalisation.configurer(settings.journal_niveau)
journal = logging.getLogger(__name__)


@asynccontextmanager
async def cycle_de_vie(_: FastAPI) -> AsyncIterator[None]:
    """Ouverture et fermeture de l'application : le « finally » de tout le serveur.

    Le code avant `yield` s'exécute au démarrage, celui après `yield` à l'arrêt
    (docker compose stop, redéploiement). Le `finally` garantit la fermeture même si
    l'arrêt est provoqué par une erreur : les connexions PostgreSQL du pool sont
    rendues proprement (le serveur de base n'attend pas qu'elles expirent) et la
    connexion Redis est fermée.
    """
    journal.info(
        "Démarrage de %s %s (%s)", settings.app_nom, settings.app_version, settings.environnement
    )
    try:
        yield
    finally:
        engine.dispose()
        client_redis.close()
        journal.info("Arrêt : connexions PostgreSQL et Redis fermées")


app = FastAPI(
    title=settings.app_nom,
    version=settings.app_version,
    description="API de la plateforme EM2D Innovation : boutique, ERP, CRM, analytics.",
    lifespan=cycle_de_vie,
)

# Erreurs inattendues : réponse générique + référence, détail dans le journal (D-035).
# Installé AVANT le CORS : le dernier intergiciel ajouté est le plus extérieur, et le
# CORS doit envelopper aussi les réponses d'erreur.
erreurs.installer(app)

# CORS : autorise le navigateur à appeler l'API depuis le site (autre port = autre origine).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origines,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Modules
app.include_router(systeme_router)
app.include_router(auth_router)
app.include_router(catalogue_router)
app.include_router(contact_router)
app.include_router(clients_router)
app.include_router(commandes_router)
app.include_router(erp_router)
app.include_router(stock_router)
app.include_router(gestion_router)
app.include_router(audience_router)

# Photos produits : servies directement depuis le disque sous /media/...
# (en production, le reverse proxy s'en chargera, plus rapide que Python)
Path(settings.dossier_media).mkdir(parents=True, exist_ok=True)
app.mount("/media", StaticFiles(directory=settings.dossier_media), name="media")
