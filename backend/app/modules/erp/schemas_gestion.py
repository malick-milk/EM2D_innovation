"""Schémas de l'étape 5 : devis, dépenses, revenus divers, indicateurs (KPI)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.modules.commandes.schemas import CoordonneesComptoir
from app.modules.erp.schemas import Prix, TexteLong

Montant = Annotated[Decimal, Field(gt=0, max_digits=14, decimal_places=2)]
Remise = Annotated[Decimal, Field(ge=0, le=100, max_digits=5, decimal_places=2)]
Libelle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=3, max_length=200)]

StatutDevis = Literal["brouillon", "envoye", "accepte", "refuse", "expire"]
MoyenDepense = Literal["especes", "wave", "orange_money", "carte", "virement", "cheque"]
NatureRevenu = Literal["subvention", "apport", "exceptionnel", "autre"]


# --- Devis ---------------------------------------------------------------------------


class LigneDevisEcriture(BaseModel):
    produit_id: int = Field(gt=0)
    quantite: int = Field(ge=1, le=9999)
    # Vide : prix du catalogue. Rempli : prix négocié pour ce client.
    prix_unitaire_ht: Prix | None = None
    remise_pct: Remise = Decimal("0")


class DevisEcriture(BaseModel):
    lignes: list[LigneDevisEcriture] = Field(min_length=1, max_length=50)
    client_id: int | None = None
    coordonnees: CoordonneesComptoir | None = None
    valide_jusqu_au: date | None = None  # vide : 30 jours
    notes: TexteLong | None = None

    @model_validator(mode="after")
    def un_client(self):
        if (self.client_id is None) == (self.coordonnees is None):
            raise ValueError("Choisissez une fiche client OU saisissez ses coordonnées")
        if len({ligne.produit_id for ligne in self.lignes}) != len(self.lignes):
            raise ValueError("Un même produit apparaît deux fois : regroupez les quantités")
        return self


class Acceptation(BaseModel):
    """Le devis devient une commande : livrée (zone) ou retirée au magasin (vide)."""

    zone_id: int | None = None
    adresse: TexteLong | None = None


class LigneDevisLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    produit_id: int
    libelle: str
    quantite: int
    prix_unitaire_ht: Decimal
    remise_pct: Decimal
    taux_tva: Decimal
    total_ht: Decimal


class DevisResume(BaseModel):
    id: int
    numero: str
    client_id: int
    client_nom: str
    statut: StatutDevis  # statut EFFECTIF : « expire » si la date est passée
    valide_jusqu_au: date
    total_ttc: Decimal
    cree_le: datetime
    commande_id: int | None = None
    commande_numero: str | None = None


class DevisDetail(DevisResume):
    client_telephone: str | None
    client_email: str | None
    sous_total_ht: Decimal
    total_tva: Decimal
    notes: str | None
    lignes: list[LigneDevisLecture]


# --- Dépenses et revenus divers ------------------------------------------------------


class CategorieDepenseLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nom: str
    charge: bool


class DepenseEcriture(BaseModel):
    categorie_id: int = Field(gt=0)
    libelle: Libelle
    montant: Montant
    date_depense: date
    fournisseur_id: int | None = None
    bon_commande_id: int | None = None
    moyen_paiement: MoyenDepense | None = None


class DepenseLecture(BaseModel):
    id: int
    categorie_id: int
    categorie_nom: str
    charge: bool
    libelle: str
    montant: Decimal
    date_depense: date
    fournisseur_id: int | None
    fournisseur_nom: str | None
    bon_commande_id: int | None
    bon_commande_numero: str | None
    moyen_paiement: str | None
    a_piece: bool
    cree_le: datetime


class RevenuEcriture(BaseModel):
    libelle: Libelle
    nature: NatureRevenu
    montant: Montant
    date_revenu: date


class RevenuLecture(RevenuEcriture):
    model_config = ConfigDict(from_attributes=True)

    id: int
    libelle: str  # lecture : pas de revalidation
    cree_le: datetime


class RevenuConsolide(BaseModel):
    """Une ligne de la vue v_revenus : paiement d'une vente OU revenu divers."""

    date_revenu: date
    origine: str
    reference: str
    montant: Decimal


class ListeMontants[T](BaseModel):
    """Une page d'éléments, plus le nombre et la somme de TOUS ceux du filtre."""

    elements: list[T]
    nombre: int
    total: Decimal


# --- Indicateurs ---------------------------------------------------------------------


class Comparaison(BaseModel):
    valeur: Decimal
    precedente: Decimal
    evolution_pct: Decimal | None  # None : la période précédente valait 0


class Periode(BaseModel):
    debut: date
    fin: date
    jours: int
    precedente_debut: date
    precedente_fin: date


class TrancheCreance(BaseModel):
    tranche: Literal["0-30", "31-60", "61-90", "plus-90"]
    nombre: int
    montant: Decimal


class Creances(BaseModel):
    total: Decimal
    nombre: int
    tranches: list[TrancheCreance]


class IndicateursStock(BaseModel):
    valeur: Decimal
    ruptures: int
    stock_bas: int
    cout_des_ventes: Decimal
    rotation_annuelle: Decimal | None  # combien de fois le stock « tourne » en un an
    jours_de_stock: Decimal | None  # combien de jours de ventes le stock couvre


class IndicateursDevis(BaseModel):
    emis: int
    acceptes: int
    taux_transformation: Decimal | None


class Mois(BaseModel):
    mois: date
    ca_ht: Decimal
    marge_brute: Decimal
    charges: Decimal


class TopProduit(BaseModel):
    produit_id: int
    reference: str
    nom: str
    quantite: int
    ca_ht: Decimal
    marge_brute: Decimal


class ParCategorie(BaseModel):
    categorie: str
    ca_ht: Decimal
    marge_brute: Decimal


class Kpi(BaseModel):
    periode: Periode
    ca_ht: Comparaison
    marge_brute: Comparaison
    taux_marge: Comparaison
    nb_commandes: Comparaison
    panier_moyen: Comparaison
    encaissements: Comparaison
    revenus_divers: Comparaison
    charges: Comparaison
    achats_marchandises: Comparaison
    resultat: Comparaison
    creances: Creances
    stock: IndicateursStock
    devis: IndicateursDevis
    mois: list[Mois]
    top_produits: list[TopProduit]
    par_categorie: list[ParCategorie]
