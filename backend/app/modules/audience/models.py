"""Table de la mesure d'audience (migration 0006, D-029)."""

from datetime import datetime

from sqlalchemy import BigInteger, DateTime, ForeignKey, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Visite(Base):
    """Un événement : page vue, ajout au panier ou commande. Aucune donnée personnelle."""

    __tablename__ = "visites"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    evenement: Mapped[str] = mapped_column(Text, default="vue")
    visiteur: Mapped[str] = mapped_column(String(16))
    chemin: Mapped[str] = mapped_column(Text)
    type_page: Mapped[str] = mapped_column(Text)
    produit_id: Mapped[int | None] = mapped_column(ForeignKey("produits.id", ondelete="SET NULL"))
    categorie: Mapped[str | None] = mapped_column(Text)
    recherche: Mapped[str | None] = mapped_column(Text)
    resultats: Mapped[int | None] = mapped_column(Integer)
    source: Mapped[str] = mapped_column(Text)
    referent: Mapped[str | None] = mapped_column(Text)
    campagne: Mapped[str | None] = mapped_column(Text)
    appareil: Mapped[str] = mapped_column(Text)
