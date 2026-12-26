"""Formats d'entrée et de sortie de l'API Catalogue."""

from decimal import Decimal
from typing import Annotated, Literal, get_args

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_serializer

# Types réutilisables : la règle est écrite une seule fois
Reference = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}-[0-9]{4,}$")]
Montant = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]
Taux = Annotated[Decimal, Field(ge=0, le=100, max_digits=5, decimal_places=2)]
Texte = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


# --- Guide « Votre portable » (D-039) -----------------------------------------
# Literal : la liste fermée des valeurs permises. Pydantic refuse toute autre valeur
# (422) et la documentation OpenAPI affiche la liste : une seule source de vérité,
# recopiée dans la contrainte CHECK de la migration 0010.
EtatPortable = Literal["neuf", "reconditionne"]
Systeme = Literal["pc", "mac"]
Usage = Literal["gaming", "maison", "bureau", "creation", "donnees"]


class FichePortable(BaseModel):
    """Caractéristiques d'un portable, en lecture comme en écriture."""

    model_config = ConfigDict(from_attributes=True)

    etat: EtatPortable
    systeme: Systeme
    # set : pas de doublon ; min_length=1 : au moins un usage
    usages: Annotated[set[Usage], Field(min_length=1)]
    poids_kg: Annotated[Decimal, Field(gt=0, max_digits=3, decimal_places=1)] | None = None
    autonomie_h: Annotated[int, Field(ge=1, le=48)] | None = None

    @field_serializer("usages")
    def _dans_l_ordre_du_guide(self, usages: set[Usage]) -> list[Usage]:
        # Un set n'a pas d'ordre : sans cela, le JSON pourrait varier d'un appel à l'autre
        return [u for u in get_args(Usage) if u in usages]


class CategorieLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nom: str
    slug: str
    parent_id: int | None


class ImageLecture(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    url: str  # chemin public, ex. /media/produits/3f2a.webp
    texte_alternatif: str


class ProduitResume(BaseModel):
    """Ce que la boutique affiche dans une liste (pas de prix d'achat !)."""

    id: int
    reference: str
    nom: str
    slug: str
    marque: str | None
    categorie: CategorieLecture
    prix_vente_ht: Decimal
    taux_tva: Decimal
    prix_ttc: Decimal
    image: ImageLecture | None
    # Étape 4 (D-022) : la boutique ne vend que ce qui est en stock. Le nombre exact
    # n'est publié que lorsqu'il en reste peu (« Plus que 2 »).
    disponibilite: Literal["en_stock", "stock_limite", "rupture"] = "en_stock"
    stock_restant: int | None = None


class ProduitDetail(ProduitResume):
    description: str | None
    images: list[ImageLecture]
    fiche_portable: FichePortable | None = None  # D-039 : seulement les portables


class ProduitAdmin(ProduitDetail):
    """Vue du back-office : ajoute les champs internes."""

    prix_achat_ref: Decimal
    marge_ht: Decimal
    stock_actuel: int
    seuil_alerte: int
    publie: bool
    actif: bool


class Page[T](BaseModel):
    """Liste paginée générique : Page[ProduitResume], Page[ProduitAdmin]..."""

    elements: list[T]
    total: int
    page: int
    taille: int


class PageProduits(Page[ProduitResume]):
    """Les produits de la boutique, avec un drapeau pour la recherche approchée (D-030)."""

    # Vrai si aucun produit ne correspondait exactement à la recherche et que ce sont
    # les plus ressemblants (fautes de frappe) : la boutique l'annonce au client.
    approchee: bool = False


class ProduitCreation(BaseModel):
    reference: Reference
    nom: Texte
    description: Annotated[str, StringConstraints(max_length=10_000)] | None = None
    categorie_id: int
    marque: Texte | None = None
    prix_achat_ref: Montant = Decimal("0")
    prix_vente_ht: Montant
    taux_tva: Taux = Decimal("0")  # pas de TVA pour le moment (D-015)
    seuil_alerte: int = Field(default=5, ge=0)
    publie: bool = False
    fiche_portable: FichePortable | None = None


class ProduitModification(BaseModel):
    """Tous les champs sont facultatifs : on n'envoie que ce qui change (PATCH)."""

    nom: Texte | None = None
    description: Annotated[str, StringConstraints(max_length=10_000)] | None = None
    categorie_id: int | None = None
    marque: Texte | None = None
    prix_achat_ref: Montant | None = None
    prix_vente_ht: Montant | None = None
    taux_tva: Taux | None = None
    seuil_alerte: int | None = Field(default=None, ge=0)
    publie: bool | None = None
    # Trois cas, distingués grâce à model_fields_set : absent (on ne touche pas à la
    # fiche), un objet (on la crée ou la remplace), null (on la supprime).
    fiche_portable: FichePortable | None = None


# Réponses du guide : « egal » (peu importe) et « nsp » (je ne sais pas) acceptent tout
ReponseEtat = Literal["neuf", "reconditionne", "egal"]
ReponseSysteme = Literal["pc", "mac", "nsp"]
ReponseBudget = Literal["0-300", "300-600", "600-1000", "1000+"]
ReponseMobilite = Literal["quotidien", "parfois", "bureau"]
Critere = Literal["etat", "systeme", "usage", "budget", "mobilite"]


class ResultatGuide(BaseModel):
    """Un portable proposé par le guide, avec le détail des critères remplis."""

    produit: ProduitResume
    fiche: FichePortable
    criteres: dict[Critere, bool]
    score: int  # nombre de critères remplis, de 0 à 5
