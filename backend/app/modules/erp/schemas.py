"""Formats d'entrée et de sortie de l'API Factures."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, StringConstraints

TypeFacture = Literal["facture", "avoir"]


class FactureResume(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    numero: str
    type_facture: TypeFacture
    commande_id: int
    commande_numero: str
    client_id: int
    client_nom: str
    date_emission: date
    total_ttc: Decimal
    # Pour un avoir : la facture qu'il annule. Pour une facture : son avoir éventuel.
    facture_origine_numero: str | None = None
    avoir_numero: str | None = None


class Avoir(BaseModel):
    motif: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


class CommandeAFacturer(BaseModel):
    id: int
    numero: str
    client_nom: str
    total_ttc: Decimal
    modifie_le: datetime


class AFacturer(BaseModel):
    """Commandes livrées sans facture, et pourquoi elles attendent."""

    facturation_active: bool
    commandes: list[CommandeAFacturer]


class EmissionGroupee(BaseModel):
    emises: int
