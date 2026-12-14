"""Table du module Contact (DATABASE.md §4, COR-04)."""

from datetime import datetime

from sqlalchemy import BigInteger, Boolean, DateTime, ForeignKey, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class DemandeContact(Base):
    __tablename__ = "demandes_contact"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    nom: Mapped[str] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    telephone: Mapped[str | None] = mapped_column(Text)
    sujet: Mapped[str] = mapped_column(Text)
    message: Mapped[str] = mapped_column(Text)
    consentement: Mapped[bool] = mapped_column(Boolean)
    statut: Mapped[str] = mapped_column(Text, default="nouvelle")
    traitee_par_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    traitee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
