"""Formats d'entrée et de sortie de l'API Auth (Pydantic)."""

from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator

from app.modules.auth import mots_de_passe

CodeRole = Literal["administrateur", "gestionnaire", "comptable", "client"]


class Identifiants(BaseModel):
    email: EmailStr
    mot_de_passe: str = Field(min_length=1, max_length=200)


class Jetons(BaseModel):
    jeton_acces: str
    jeton_renouvellement: str
    type_jeton: str = "bearer"
    expire_dans: int  # secondes avant expiration du jeton d'accès


class EtapeDoubleAuth(BaseModel):
    """Réponse à la connexion quand le compte a la double authentification (D-034)."""

    double_authentification: Literal[True] = True
    jeton_etape: str  # 5 minutes, à renvoyer avec le code
    expire_dans: int


class DemandeCode(BaseModel):
    jeton_etape: str
    # 6 chiffres, ou un code de secours « ABCDE-FGHJK »
    code: str = Field(min_length=6, max_length=20)


class CodeSeul(BaseModel):
    code: str = Field(min_length=6, max_length=20)


class DesactivationDoubleAuth(BaseModel):
    mot_de_passe: str = Field(min_length=1, max_length=200)
    code: str = Field(min_length=6, max_length=20)


class StatutDoubleAuth(BaseModel):
    active: bool
    codes_restants: int


class PreparationDoubleAuth(BaseModel):
    secret: str
    uri: str
    qr_svg: str


class CodesSecours(BaseModel):
    codes: list[str]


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
    double_authentification: bool = False  # D-034


class UtilisateurCreation(BaseModel):
    email: EmailStr
    nom_complet: str = Field(min_length=2, max_length=120)
    # 12 caractères minimum : la longueur protège mieux que la complexité
    mot_de_passe: str = Field(min_length=12, max_length=200)
    role: CodeRole

    @model_validator(mode="after")  # après les champs : on connaît l'e-mail et le nom
    def mot_de_passe_robuste(self) -> "UtilisateurCreation":
        mots_de_passe.valider(self.mot_de_passe, self.email, self.nom_complet)
        return self


class UtilisateurModification(BaseModel):
    role: CodeRole | None = None
    actif: bool | None = None


class EvenementSecurite(BaseModel):
    """Une ligne du journal de sécurité (D-033)."""

    id: int
    action: str  # connexion.echec, connexion.blocage, connexion.reussie, session.…
    cree_le: datetime
    adresse_ip: str | None
    email: str | None  # compte visé, s'il existe
    nom: str | None
    details: dict[str, Any] | None


class ResumeSecurite(BaseModel):
    echecs_24h: int
    blocages_24h: int
    reutilisations_7j: int
    sessions_actives: int


class JournalSecurite(BaseModel):
    resume: ResumeSecurite
    evenements: list[EvenementSecurite]
    total: int
    page: int
    taille: int
