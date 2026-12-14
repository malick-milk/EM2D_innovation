"""Point d'entrée de l'API EM2D Innovation.

Monolithe modulaire (cahier, section 7.3) : une seule application FastAPI, qui
assemble les routes de chaque module. Pour ajouter un module :
1. créer le dossier app/modules/<nom>/ (models.py, schemas.py, service.py, routes.py) ;
2. inclure son routeur ci-dessous ;
3. importer ses modèles dans migrations/env.py pour Alembic.
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import get_settings
from app.modules.systeme.routes import router as systeme_router

settings = get_settings()

app = FastAPI(
    title=settings.app_nom,
    version=settings.app_version,
    description="API de la plateforme EM2D Innovation : boutique, ERP, CRM, analytics.",
)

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
# app.include_router(catalogue_router)   <- étape 1
# app.include_router(erp_router)         <- étape 2
