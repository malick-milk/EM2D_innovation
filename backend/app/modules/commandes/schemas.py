"""Formats d'entrée et de sortie de l'API Commandes."""

import uuid
from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal
from typing import Annotated, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    computed_field,
    model_validator,
)

from app.modules.catalogue.schemas import ImageLecture
from app.modules.clients.schemas import Coordonnees

Statut = Literal["en_attente", "confirmee", "preparee", "expediee", "livree", "annulee"]
StatutPaiement = Literal["non_paye", "partiel", "paye", "rembourse"]
Montant = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
# Moyens acceptés à l'étape 3 (D-021). « carte » existe en base pour plus tard.
MoyenPaiement = Literal["especes_livraison", "wave", "orange_money", "virement", "cheque"]
StatutEncaissement = Literal["en_attente", "reussi", "echoue", "rembourse"]

# Limites anti-abus : un panier raisonnable, pas un tableur de 10 000 lignes
MAX_LIGNES = 30
MAX_QUANTITE = 99


class LignePanier(BaseModel):
    """Le panier ne transporte QUE des identifiants et des quantités : jamais de prix."""

    produit_id: int = Field(gt=0)
    quantite: int = Field(ge=1, le=MAX_QUANTITE)


class DemandeCalcul(BaseModel):
    lignes: list[LignePanier] = Field(max_length=MAX_LIGNES)
    zone_id: int | None = None


# --- Zones de livraison -------------------------------------------------------


class ZoneLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nom: str
    frais: Decimal
    seuil_gratuite: Decimal | None
    delai_jours: int
    actif: bool


class ZoneCreation(BaseModel):
    nom: Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)]
    frais: Montant
    seuil_gratuite: Montant | None = None
    delai_jours: int = Field(ge=0, le=60)
    actif: bool = True


class ZoneModification(BaseModel):
    nom: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=80)] | None
    ) = None  # noqa: E501
    frais: Montant | None = None
    seuil_gratuite: Montant | None = None
    supprimer_seuil: bool = False  # None ne suffit pas à dire « plus de seuil »
    delai_jours: int | None = Field(default=None, ge=0, le=60)
    actif: bool | None = None


# --- Panier calculé -------------------------------------------------------------


class LigneCalculee(BaseModel):
    produit_id: int
    reference: str
    nom: str
    slug: str
    image: ImageLecture | None
    quantite: int
    prix_unitaire_ht: Decimal
    taux_tva: Decimal
    prix_unitaire_ttc: Decimal
    total_ht: Decimal
    total_tva: Decimal
    total_ttc: Decimal
    # Rempli seulement si la quantité demandée dépasse le stock : « il n'en reste que 2 ».
    # On ne publie pas le stock exact de chaque produit (information commerciale).
    quantite_max: int | None = None


class Calcul(BaseModel):
    lignes: list[LigneCalculee]
    # Produits du panier qui ne sont plus en vente (retirés ou archivés)
    retires: list[int]
    # Produits dont la quantité demandée dépasse le stock (étape 4, D-022)
    stock_insuffisant: list[int] = []
    nombre_articles: int
    sous_total_ht: Decimal
    total_tva: Decimal
    sous_total_ttc: Decimal
    zone: ZoneLecture | None
    frais_livraison: Decimal | None  # None tant qu'aucune zone n'est choisie
    total_ttc: Decimal


# --- Commandes --------------------------------------------------------------------


class CommandeCreation(BaseModel):
    lignes: list[LignePanier] = Field(min_length=1, max_length=MAX_LIGNES)
    zone_id: int
    coordonnees: Coordonnees
    notes: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None
    site_web: str | None = Field(default=None, max_length=200)  # piège à robots


class CoordonneesComptoir(Coordonnees):
    """Client servi par l'équipe (magasin, téléphone) : l'adresse n'est utile que livré."""

    adresse: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None
    ville: Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)] | None = None


class CommandeInterne(BaseModel):
    """ERP-04 : vente saisie par l'équipe (comptoir, téléphone, WhatsApp)."""

    lignes: list[LignePanier] = Field(min_length=1, max_length=MAX_LIGNES)
    # Fiche existante (choisie dans la liste) OU coordonnées (fiche retrouvée ou créée)
    client_id: int | None = None
    coordonnees: CoordonneesComptoir | None = None
    zone_id: int | None = None  # vide : retrait au magasin, sans frais de livraison
    notes: Annotated[str, StringConstraints(strip_whitespace=True, max_length=1000)] | None = None
    # Vente au comptoir : payée et emportée tout de suite -> confirmée puis livrée
    # dans la même transaction (sortie de stock et facture comprises)
    remise_immediate: bool = False

    @model_validator(mode="after")
    def un_client(self):
        if (self.client_id is None) == (self.coordonnees is None):
            raise ValueError("Choisissez une fiche client OU saisissez ses coordonnées")
        return self


class LigneLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    produit_id: int
    libelle: str
    quantite: int
    prix_unitaire_ht: Decimal
    taux_tva: Decimal
    total_ht: Decimal

    @computed_field  # calculé ici pour que l'affichage ne refasse aucun calcul d'argent
    @property
    def total_ttc(self) -> Decimal:
        tva = (self.total_ht * self.taux_tva / 100).quantize(Decimal("0.01"), ROUND_HALF_UP)
        return self.total_ht + tva


class CommandeResume(BaseModel):
    id: int
    numero: str
    statut: Statut
    statut_paiement: StatutPaiement
    client_id: int
    client_nom: str
    nombre_articles: int
    total_ttc: Decimal
    cree_le: datetime


class CommandeDetail(CommandeResume):
    jeton_suivi: uuid.UUID
    canal: str
    lignes: list[LigneLecture]
    sous_total_ht: Decimal
    total_tva: Decimal
    frais_livraison: Decimal
    zone_livraison: str | None
    delai_jours: int | None
    nom_livraison: str
    telephone_livraison: str
    adresse_livraison: str | None
    notes: str | None
    confirmee_le: datetime | None
    # Statuts vers lesquels on peut passer depuis le statut actuel (boutons du back-office)
    statuts_suivants: list[Statut]
    montant_paye: Decimal
    reste_a_payer: Decimal


class PaiementCreation(BaseModel):
    moyen: MoyenPaiement
    montant: Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=2)]
    # Identifiant de transaction lu dans le SMS Wave / Orange Money, ou numéro de chèque
    reference_externe: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=4, max_length=100)]
        | None
    ) = None
    note: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None


class Remboursement(BaseModel):
    motif: Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=500)]


class PaiementLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    moyen: str
    montant: Decimal
    statut: StatutEncaissement
    reference_externe: str | None
    recu_le: datetime | None
    note: str | None


class CommandeAdmin(CommandeDetail):
    client_email: str | None
    client_telephone: str | None
    marge_ht: Decimal | None  # réservé au back-office (prix d'achat)
    paiements: list[PaiementLecture]


class Suivi(BaseModel):
    """Page de suivi publique (lien secret) : pas d'adresse ni de téléphone."""

    numero: str
    statut: Statut
    cree_le: datetime
    confirmee_le: datetime | None
    lignes: list[LigneLecture]
    sous_total_ht: Decimal
    total_tva: Decimal
    frais_livraison: Decimal
    total_ttc: Decimal
    zone_livraison: str | None
    delai_jours: int | None


class CommandeCreee(BaseModel):
    numero: str
    jeton_suivi: uuid.UUID
    total_ttc: Decimal


class ChangementStatut(BaseModel):
    statut: Statut
