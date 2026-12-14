"""Configuration de l'application, lue depuis les variables d'environnement.

Exigence de sécurité 6.3 : les secrets (mots de passe, clés) ne sont jamais écrits
dans le code. Ils arrivent par l'environnement (fichier .env en développement,
variables du serveur en production). pydantic-settings les lit et les valide.
"""

from functools import lru_cache

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Valeur de développement uniquement : l'application refuse de démarrer en
# production avec elle (voir verifier_production ci-dessous).
CLE_JWT_DEVELOPPEMENT = "cle-de-developpement-a-ne-jamais-utiliser-en-production"


class Settings(BaseSettings):
    # Chaque attribut correspond à une variable d'environnement du même nom
    # (insensible à la casse) : DATABASE_URL -> database_url.
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    app_nom: str = "EM2D Innovation API"
    app_version: str = "0.3.0"
    environnement: str = "developpement"  # developpement | production

    database_url: str = "postgresql+psycopg://em2d:em2d_dev@localhost:5432/em2d"
    redis_url: str = "redis://localhost:6379/0"

    # Adresses autorisées à appeler l'API depuis un navigateur (le frontend).
    cors_origines: list[str] = ["http://localhost:3000"]

    # Authentification (étape 1, ARCHITECTURE.md §6)
    jwt_cle: str = CLE_JWT_DEVELOPPEMENT
    jwt_duree_acces_minutes: int = 15
    jwt_duree_renouvellement_jours: int = 7

    # Intermédiaires de confiance (serveur Next.js, reverse proxy) : seuls eux peuvent
    # indiquer la vraie adresse IP du visiteur dans l'en-tête X-Forwarded-For.
    # Par défaut : la machine elle-même et les réseaux privés (réseau Docker).
    proxies_de_confiance: list[str] = [
        "127.0.0.0/8",
        "10.0.0.0/8",
        "172.16.0.0/12",
        "192.168.0.0/16",
        "::1/128",
    ]

    # Photos produits : dossier sur le disque, servi sous /media
    dossier_media: str = "media"
    taille_max_image_octets: int = 2 * 1024 * 1024  # 2 Mo : pages légères sur connexion lente

    @model_validator(mode="after")
    def verifier_production(self) -> "Settings":
        # Un oubli de configuration en production ne doit pas passer inaperçu.
        if self.environnement == "production" and self.jwt_cle == CLE_JWT_DEVELOPPEMENT:
            raise ValueError("JWT_CLE doit être définie en production (clé longue et aléatoire)")
        return self


@lru_cache  # la configuration est lue une seule fois, puis réutilisée
def get_settings() -> Settings:
    return Settings()
