"""Fiche client unique (DATABASE.md §4, ECO-04).

Une personne ou une entreprise = UNE ligne, qu'elle commande avec ou sans compte,
sur le site ou au comptoir. C'est ce qui permettra au CRM (V2) et aux analyses
de voir tout l'historique d'un client au même endroit.
"""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Client(Base):
    __tablename__ = "clients"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    type_client: Mapped[str] = mapped_column(Text)  # particulier | entreprise
    nom: Mapped[str] = mapped_column(Text)
    raison_sociale: Mapped[str | None] = mapped_column(Text)
    ninea: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)  # unique sans tenir compte des majuscules
    telephone: Mapped[str | None] = mapped_column(Text)  # unique, format +221...
    adresse: Mapped[str | None] = mapped_column(Text)
    ville: Mapped[str | None] = mapped_column(Text)
    secteur: Mapped[str | None] = mapped_column(Text)
    consentement_marketing: Mapped[bool] = mapped_column(Boolean, default=False)
    consentement_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    anonymise_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
