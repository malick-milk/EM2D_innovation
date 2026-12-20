"""Formats d'entrée et de sortie de l'API Clients."""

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
from app.modules.auth import mots_de_passe

TypeClient = Literal["particulier", "entreprise"]
Texte = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=200)]
TexteFacultatif = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


class Coordonnees(BaseModel):
    """Ce que le client saisit au moment de commander (ou de créer son compte)."""

    type_client: TypeClient = "particulier"
    nom: Texte
    raison_sociale: TexteFacultatif | None = None
    ninea: TexteFacultatif | None = None
    email: EmailStr | None = None
    telephone: str
    adresse: Annotated[str, StringConstraints(strip_whitespace=True, min_length=5, max_length=500)]
    ville: Texte
    consentement_marketing: bool = False

    @field_validator("telephone")
    @classmethod
    def valider_telephone(cls, valeur: str) -> str:
        return normaliser_telephone(valeur)

    @field_validator("email", "raison_sociale", "ninea", mode="before")
    @classmethod
    def vide_vers_none(cls, valeur):
        return valeur or None  # un champ de formulaire vide arrive comme ""

    @model_validator(mode="after")
    def entreprise_complete(self):
        if self.type_client == "entreprise" and not self.raison_sociale:
            raise ValueError("Indiquez la raison sociale de l'entreprise")
        return self


class ClientLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type_client: TypeClient
    nom: str
    raison_sociale: str | None
    ninea: str | None
    email: str | None
    telephone: str | None
    adresse: str | None
    ville: str | None
    consentement_marketing: bool
    a_un_compte: bool = False
    nombre_commandes: int = 0
    cree_le: datetime


class Inscription(BaseModel):
    nom_complet: Texte
    email: EmailStr
    telephone: str | None = None
    # 12 caractères minimum, comme les comptes internes (SECURITY_GUIDE §3)
    mot_de_passe: str = Field(min_length=12, max_length=200)
    consentement_marketing: bool = False

    @field_validator("telephone", mode="before")
    @classmethod
    def valider_telephone(cls, valeur: str | None) -> str | None:
        return normaliser_telephone(valeur) if valeur else None

    @model_validator(mode="after")
    def mot_de_passe_robuste(self) -> "Inscription":
        # Mêmes règles que les comptes de l'équipe (D-033)
        mots_de_passe.valider(self.mot_de_passe, self.email, self.nom_complet)
        return self
