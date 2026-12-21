"""Configuration de l'application, lue depuis les variables d'environnement.

Exigence de sécurité 6.3 : les secrets (mots de passe, clés) ne sont jamais écrits
dans le code. Ils arrivent par l'environnement (fichier .env en développement,
variables du serveur en production). pydantic-settings les lit et les valide.
"""

from functools import lru_cache
from typing import Literal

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
    app_version: str = "0.6.0"
    environnement: str = "developpement"  # developpement | production
    # Journal technique (D-035) : DEBUG, INFO, WARNING, ERROR
    journal_niveau: Literal["DEBUG", "INFO", "WARNING", "ERROR"] = "INFO"

    database_url: str = "postgresql+psycopg://em2d:em2d_dev@localhost:5432/em2d"
    redis_url: str = "redis://localhost:6379/0"

    # Adresses autorisées à appeler l'API depuis un navigateur (le frontend).
    cors_origines: list[str] = ["http://localhost:3000"]

    # Authentification (étape 1, ARCHITECTURE.md §6)
    jwt_cle: str = CLE_JWT_DEVELOPPEMENT
    jwt_duree_acces_minutes: int = 15
    jwt_duree_renouvellement_jours: int = 7
    # Une session se prolonge à chaque renouvellement, mais jamais au-delà (D-032)
    jwt_duree_session_max_jours: int = 30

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

    # Pièces justificatives des dépenses (étape 5) : dossier PRIVÉ, jamais servi sous
    # /media. Un reçu ou une facture fournisseur ne regarde que la comptabilité ; on
    # ne le lit qu'à travers l'API, connecté avec le bon rôle.
    dossier_pieces: str = "pieces"
    taille_max_piece_octets: int = 5 * 1024 * 1024  # 5 Mo : une photo de reçu ou un PDF

    # Identité du vendeur imprimée sur les factures (D-015, D-021). Ce sont des
    # paramètres, pas du code : le jour où le NINEA et le RCCM arrivent, on les met
    # dans .env et les factures partent, sans redéployer de code.
    entreprise_nom: str = "EM2D Innovation"
    entreprise_adresse: str = ""
    entreprise_telephone: str = ""
    entreprise_email: str = ""
    entreprise_ninea: str = ""
    entreprise_rccm: str = ""
    # Phrase légale facultative sur la TVA, à fixer avec l'expert (D-015).
    facture_mention_tva: str = ""

    @property
    def facturation_active(self) -> bool:
        """Sans NINEA ni RCCM, aucune facture n'est émise : les commandes livrées
        attendent dans la liste « à facturer » (D-021)."""
        return bool(self.entreprise_ninea.strip() and self.entreprise_rccm.strip())

    @model_validator(mode="after")
    def verifier_production(self) -> "Settings":
        # Un oubli de configuration en production ne doit pas passer inaperçu.
        if self.environnement == "production" and self.jwt_cle == CLE_JWT_DEVELOPPEMENT:
            raise ValueError("JWT_CLE doit être définie en production (clé longue et aléatoire)")
        # Les valeurs d'exemple du développement ne doivent jamais finir sur une vraie facture.
        if self.environnement == "production" and "exemple" in (
            f"{self.entreprise_ninea} {self.entreprise_rccm}".lower()
        ):
            raise ValueError("ENTREPRISE_NINEA / ENTREPRISE_RCCM : valeurs d'exemple en production")
        return self


@lru_cache  # la configuration est lue une seule fois, puis réutilisée
def get_settings() -> Settings:
    return Settings()
