"""Formats d'entrée et de sortie de l'API Factures."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints, computed_field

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


# --- Étape 4 : fournisseurs, achats, stock -------------------------------------------

Texte = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
TexteLong = Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)]
Motif = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=300)]
Prix = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
StatutBon = Literal["brouillon", "envoye", "partiellement_recu", "recu", "annule"]


class FournisseurEcriture(BaseModel):
    nom: Texte
    contact: Texte | None = None
    telephone: Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)] | None = None
    email: EmailStr | None = None
    adresse: TexteLong | None = None
    pays: Texte = "Sénégal"
    delai_moyen_jours: int | None = Field(default=None, ge=0, le=365)
    notes: TexteLong | None = None
    actif: bool = True


class FournisseurLecture(FournisseurEcriture):
    model_config = ConfigDict(from_attributes=True)

    id: int
    email: str | None = None  # lecture : pas de revalidation


class Tarif(BaseModel):
    """Prix d'achat d'un produit chez un fournisseur."""

    fournisseur_id: int
    prix_achat: Prix
    reference_fournisseur: Texte | None = None
    delai_jours: int | None = Field(default=None, ge=0, le=365)
    fournisseur_principal: bool = False


class TarifLecture(BaseModel):
    produit_id: int
    produit_reference: str
    produit_nom: str
    fournisseur_id: int
    fournisseur_nom: str
    prix_achat: Decimal
    reference_fournisseur: str | None
    delai_jours: int | None
    fournisseur_principal: bool


class LigneBonEcriture(BaseModel):
    produit_id: int
    quantite: int = Field(ge=1, le=100_000)
    # Vide : prix du fournisseur pour ce produit, sinon dernier coût moyen du produit
    prix_achat_unitaire: Prix | None = None


class BonEcriture(BaseModel):
    fournisseur_id: int
    lignes: list[LigneBonEcriture] = Field(min_length=1, max_length=100)
    date_livraison_prevue: date | None = None
    notes: TexteLong | None = None


class LigneBonLecture(BaseModel):
    id: int
    produit_id: int
    produit_reference: str
    produit_nom: str
    quantite_commandee: int
    quantite_recue: int
    prix_achat_unitaire: Decimal

    @computed_field
    @property
    def total_ht(self) -> Decimal:
        return self.prix_achat_unitaire * self.quantite_commandee

    @computed_field
    @property
    def reste_a_recevoir(self) -> int:
        return self.quantite_commandee - self.quantite_recue


class BonResume(BaseModel):
    id: int
    numero: str
    fournisseur_id: int
    fournisseur_nom: str
    statut: StatutBon
    date_commande: date | None
    date_livraison_prevue: date | None
    total_ht: Decimal
    cree_le: datetime


class BonDetail(BonResume):
    notes: str | None
    lignes: list[LigneBonLecture]


class LigneReception(BaseModel):
    ligne_id: int
    quantite: int = Field(ge=0, le=100_000)


class Reception(BaseModel):
    lignes: list[LigneReception] = Field(min_length=1, max_length=100)


TypeMouvementManuel = Literal["stock_initial", "ajustement", "retour_client", "retour_fournisseur"]


class MouvementManuel(BaseModel):
    type: TypeMouvementManuel
    quantite: int = Field(ge=-100_000, le=100_000)
    motif: Motif
    cout_unitaire: Prix | None = None


class LigneInventaire(BaseModel):
    produit_id: int
    quantite: int = Field(ge=1, le=100_000)
    cout_unitaire: Prix | None = None


class InventaireInitial(BaseModel):
    lignes: list[LigneInventaire] = Field(min_length=1, max_length=1000)


class MouvementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    produit_id: int
    type: str
    quantite: int
    stock_apres: int
    cout_unitaire: Decimal | None
    motif: str
    auteur_nom: str | None = None
    commande_numero: str | None = None
    bon_numero: str | None = None
    cree_le: datetime


class AlerteStock(BaseModel):
    id: int
    reference: str
    nom: str
    stock_actuel: int
    seuil_alerte: int
    niveau: Literal["rupture", "stock_bas"]
    # Bon de commande déjà en cours pour ce produit : inutile de recommander
    en_commande: int = 0


class ProduitStock(BaseModel):
    """Ligne de la page Stock : un produit, son stock et sa valeur."""

    id: int
    reference: str
    nom: str
    stock_actuel: int
    seuil_alerte: int
    prix_achat_ref: Decimal
    a_des_mouvements: bool

    @computed_field
    @property
    def valeur_stock(self) -> Decimal:
        return self.prix_achat_ref * self.stock_actuel
