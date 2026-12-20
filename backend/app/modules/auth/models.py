"""Tables du module Auth : rôles, utilisateurs et sessions (DATABASE.md §3)."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Text, Uuid, func
from sqlalchemy.dialects.postgresql import INET
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

# Les quatre rôles actifs en V1 (D-013). « commercial » arrive avec le CRM en V2.
ROLES_V1 = ("administrateur", "gestionnaire", "comptable", "client")


class Role(Base):
    __tablename__ = "roles"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    code: Mapped[str] = mapped_column(Text, unique=True)
    libelle: Mapped[str] = mapped_column(Text)


class Utilisateur(Base):
    __tablename__ = "utilisateurs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    email: Mapped[str] = mapped_column(Text)  # unique sans tenir compte des majuscules (index)
    mot_de_passe_hash: Mapped[str] = mapped_column(Text)  # Argon2, jamais le mot de passe
    nom_complet: Mapped[str] = mapped_column(Text)
    role_id: Mapped[int] = mapped_column(ForeignKey("roles.id"))
    # Rempli seulement pour un compte client : relie le compte à sa fiche (étape 2)
    client_id: Mapped[int | None] = mapped_column(ForeignKey("clients.id"), unique=True)
    actif: Mapped[bool] = mapped_column(Boolean, default=True)
    derniere_connexion: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Double authentification (D-034). Le secret est CHIFFRÉ (totp.chiffrer) ; il est
    # rempli dès la préparation, mais ne compte qu'une fois l'activation confirmée.
    totp_secret: Mapped[str | None] = mapped_column(Text)
    totp_active_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    totp_dernier_pas: Mapped[int | None] = mapped_column(BigInteger)  # anti-rejeu
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # lazy="joined" : le rôle est chargé dans la même requête SQL que l'utilisateur
    role: Mapped[Role] = relationship(lazy="joined")


class SessionConnexion(Base):
    """Une connexion ouverte (un navigateur), révocable à tout moment (D-032).

    Les jetons JWT portent l'identifiant de leur session (« sid ») : l'API vérifie
    à chaque requête que la session existe encore. Se déconnecter, c'est donc
    révoquer une ligne ici, et le jeton devient inutilisable immédiatement.
    """

    __tablename__ = "sessions_connexion"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id", ondelete="CASCADE"))
    # Identifiant (« jti ») du SEUL jeton de renouvellement valable en ce moment...
    jeton_courant: Mapped[uuid.UUID] = mapped_column(Uuid)
    # ... et celui d'avant, toléré quelques secondes (renouvellements simultanés)
    jeton_precedent: Mapped[uuid.UUID | None] = mapped_column(Uuid)
    adresse_ip: Mapped[str | None] = mapped_column(INET)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    renouvelee_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expire_le: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    revoquee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    motif: Mapped[str | None] = mapped_column(Text)


class CodeSecours(Base):
    """Codes de secours de la double authentification (téléphone perdu), D-034.

    Dix codes à usage unique, montrés UNE fois. On n'en garde que l'empreinte
    SHA-256 : ils sont aléatoires (50 bits), donc un hachage lent comme Argon2,
    indispensable pour un mot de passe choisi par un humain, n'apporterait rien.
    """

    __tablename__ = "codes_secours"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    utilisateur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id", ondelete="CASCADE"))
    empreinte: Mapped[str] = mapped_column(Text)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    utilise_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
