"""Formats d'entrée et de sortie de l'API Auth (Pydantic)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

CodeRole = Literal["administrateur", "gestionnaire", "comptable", "client"]


class Identifiants(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=1, max_length=200)


class Jetons(BaseModel):
    jeton_acces: str
    jeton_renouvellement: str
    type_jeton: str = "bearer"
    expire_dans: int  # secondes avant expiration du jeton d'accès


class DemandeRenouvellement(BaseModel):
    jeton_renouvellement: str


class UtilisateurLecture(BaseModel):
    # from_attributes : Pydantic lit les attributs d'un objet SQLAlchemy
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str
    nom_complet: str
    role: str
    actif: bool
    derniere_connexion: datetime | None


class UtilisateurCreation(BaseModel):
    email: EmailStr
    nom_complet: str = Field(min_length=2, max_length=120)
    # 12 caractères minimum : la longueur protège mieux que la complexité
    mot_de_passe: str = Field(min_length=12, max_length=200)
    role: CodeRole


class UtilisateurModification(BaseModel):
    role: CodeRole | None = None
    actif: bool | None = None
