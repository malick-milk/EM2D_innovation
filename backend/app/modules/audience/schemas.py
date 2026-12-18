"""Ce qui entre (une mesure) et ce qui sort (le tableau de bord) de l'API d'audience."""

from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.modules.erp.schemas_gestion import Comparaison, Periode

Evenement = Literal["vue", "ajout_panier", "commande"]
Source = Literal["direct", "moteur", "reseau_social", "site", "campagne", "interne"]
Appareil = Literal["mobile", "tablette", "ordinateur"]


class MesureEntree(BaseModel):
    """Envoyée par le serveur Next.js (jamais directement par le navigateur)."""

    evenement: Evenement = "vue"
    chemin: str = Field(min_length=1, max_length=500)  # /boutique?q=routeur
    referent: str | None = Field(default=None, max_length=500)  # page d'où l'on vient
    hote: str | None = Field(default=None, max_length=200)  # domaine du site (lien interne ?)
    largeur: int | None = Field(default=None, ge=0, le=10000)  # largeur d'écran en px
    agent: str = Field(default="", max_length=500)  # User-Agent du navigateur
    produit_id: int | None = Field(default=None, gt=0)


class Jour(BaseModel):
    jour: date
    visites: int
    pages_vues: int


class EtapeEntonnoir(BaseModel):
    etape: Literal["visite", "produit", "panier", "commande_page", "commande"]
    visites: int


class LigneSource(BaseModel):
    source: Source
    visites: int
    commandes: int


class LigneReferent(BaseModel):
    referent: str
    source: Source
    visites: int


class LigneAppareil(BaseModel):
    appareil: Appareil
    visites: int
    commandes: int


class LigneHeure(BaseModel):
    heure: int  # 0 à 23, heure de Dakar
    pages_vues: int


class LigneProduit(BaseModel):
    produit_id: int
    nom: str
    reference: str
    vues: int
    visites: int
    ajouts: int


class LigneRecherche(BaseModel):
    recherche: str
    nombre: int
    resultats: int  # résultats lors de la dernière recherche


class Audience(BaseModel):
    periode: Periode
    visites: Comparaison
    pages_vues: Comparaison
    pages_par_visite: Comparaison
    taux_ajout_panier: Comparaison  # % des visites avec au moins un ajout
    taux_conversion: Comparaison  # % des visites terminées par une commande
    jours: list[Jour]
    entonnoir: list[EtapeEntonnoir]
    sources: list[LigneSource]
    referents: list[LigneReferent]
    appareils: list[LigneAppareil]
    heures: list[LigneHeure]
    produits: list[LigneProduit]
    recherches: list[LigneRecherche]
    recherches_sans_resultat: list[LigneRecherche]
    taux_rebond: Decimal | None  # % des visites d'une seule page
