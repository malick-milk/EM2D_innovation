"""Formats d'entrée et de sortie de l'API Contact."""

from datetime import datetime
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.core.telephone import normaliser_telephone

Sujet = Literal["produit", "commande", "entreprise", "autre"]
Message = Annotated[str, StringConstraints(strip_whitespace=True, min_length=10, max_length=5000)]
Statut = Literal["nouvelle", "traitee", "archivee"]


class DemandeContactCreation(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
    email: EmailStr | None = None
    telephone: str | None = None
    sujet: Sujet
    message: Message
    consentement: bool
    # Piège à robots (« honeypot ») : champ caché dans le formulaire. Un humain le
    # laisse vide ; un robot qui remplit tout se trahit.
    site_web: str | None = Field(default=None, max_length=200)

    @field_validator("telephone")
    @classmethod
    def valider_telephone(cls, valeur: str | None) -> str | None:
        return normaliser_telephone(valeur) if valeur else None

    @field_validator("email", mode="before")
    @classmethod
    def email_vide_vers_none(cls, valeur):
        return valeur or None  # un champ de formulaire vide arrive comme ""

    @model_validator(mode="after")
    def verifier_regles(self) -> "DemandeContactCreation":
        if not self.email and not self.telephone:
            raise ValueError("Indiquez un e-mail ou un numéro de téléphone")
        if not self.consentement:
            raise ValueError("Le consentement est nécessaire pour vous recontacter")
        return self


class DemandeContactLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nom: str
    email: str | None
    telephone: str | None
    sujet: str
    message: str
    statut: str
    traitee_le: datetime | None
    cree_le: datetime


class DemandeContactStatut(BaseModel):
    statut: Statut
