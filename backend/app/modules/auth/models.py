"""Tables du module Auth : rôles et utilisateurs (DATABASE.md §3)."""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Text, func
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
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    # lazy="joined" : le rôle est chargé dans la même requête SQL que l'utilisateur
    role: Mapped[Role] = relationship(lazy="joined")
