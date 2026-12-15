"""Tables du module ERP à l'étape 3 : factures et avoirs (DATABASE.md §8, ERP-11)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import BigInteger, Date, DateTime, ForeignKey, Numeric, Text, func
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.modules.commandes.models import Commande


class Facture(Base):
    """Une facture ou un avoir. AJOUT SEUL : la base refuse UPDATE et DELETE.

    Une facture n'a pas de lignes à elle : elle imprime celles de la commande, que
    la base fige dès l'émission (déclencheur `lignes_commande_figees`). Les montants,
    le client et le vendeur sont COPIÉS : si le client déménage ou si le NINEA change,
    une facture d'hier reste exactement celle qui a été remise.
    """

    __tablename__ = "factures"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    numero: Mapped[str] = mapped_column(Text, unique=True)  # FAC-2026-000001
    type_facture: Mapped[str] = mapped_column(Text, default="facture")  # facture | avoir
    commande_id: Mapped[int] = mapped_column(ForeignKey("commandes.id"))
    facture_origine_id: Mapped[int | None] = mapped_column(ForeignKey("factures.id"))
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    date_emission: Mapped[date] = mapped_column(Date)
    date_echeance: Mapped[date | None] = mapped_column(Date)
    sous_total_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    total_tva: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    frais_livraison: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    total_ttc: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    client_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB)
    vendeur_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB)
    motif: Mapped[str | None] = mapped_column(Text)
    emise_par_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    commande: Mapped[Commande] = relationship(lazy="joined")
    facture_origine: Mapped["Facture | None"] = relationship(remote_side=[id], lazy="joined")
