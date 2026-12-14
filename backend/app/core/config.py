"""Configuration de l'application, lue depuis les variables d'environnement.

Exigence de sécurité 6.3 : les secrets (mots de passe, clés) ne sont jamais écrits
dans le code. Ils arrivent par l'environnement (fichier .env en développement,
variables du serveur en production). pydantic-settings les lit et les valide.
"""

from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Chaque attribut correspond à une variable d'environnement du même nom
    # (insensible à la casse) : DATABASE_URL -> database_url.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_nom: str = "EM2D Innovation API"
    app_version: str = "0.1.0"
    environnement: str = "developpement"  # developpement | production

    database_url: str = "postgresql+psycopg://em2d:em2d_dev@localhost:5432/em2d"
    redis_url: str = "redis://localhost:6379/0"

    # Adresses autorisées à appeler l'API depuis un navigateur (le frontend).
    cors_origines: list[str] = ["http://localhost:3000"]


@lru_cache  # la configuration est lue une seule fois, puis réutilisée
def get_settings() -> Settings:
    return Settings()
