"""Routes du catalogue : la boutique (publique) et le back-office (connecté)."""

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.catalogue import service
from app.modules.catalogue.models import Produit
from app.modules.catalogue.schemas import (
    CategorieLecture,
    ImageLecture,
    Page,
    PageProduits,
    ProduitAdmin,
    ProduitCreation,
    ProduitDetail,
    ProduitModification,
    ReponseEtat,
    ReponseMobilite,
    ReponseSysteme,
    ResultatGuide,
    Usage,
)

router = APIRouter(prefix="/api")

Db = Annotated[Session, Depends(get_db)]
NumeroPage = Annotated[int, Query(ge=1)]
TaillePage = Annotated[int, Query(ge=1, le=100)]


# --- Boutique (public) ---------------------------------------------------------


@router.get("/categories", response_model=list[CategorieLecture], tags=["Boutique"])
def lister_categories(db: Db) -> list[CategorieLecture]:
    return [CategorieLecture.model_validate(c) for c in service.lister_categories(db)]


@router.get("/produits", response_model=PageProduits, tags=["Boutique"])
def lister_produits(
    db: Db,
    q: Annotated[str | None, Query(max_length=100, description="Recherche")] = None,
    categorie: Annotated[str | None, Query(description="Slug de catégorie")] = None,
    disponible: Annotated[bool, Query(description="Seulement les produits en stock")] = False,
    tri: Annotated[
        service.Tri | None,
        Query(description="Ordre d'affichage ; par défaut pertinence si q, sinon récents"),
    ] = None,
    page: NumeroPage = 1,
    taille: TaillePage = 20,
) -> PageProduits:
    resultats = service.rechercher_produits(
        db,
        texte=q,
        categorie=categorie,
        disponible=disponible,
        tri=tri,
        page=page,
        taille=taille,
    )
    return PageProduits(
        elements=[service.resume(p) for p in resultats.produits],
        total=resultats.total,
        page=page,
        taille=taille,
        approchee=resultats.approchee,
    )


@router.get("/produits/{slug}", response_model=ProduitDetail, tags=["Boutique"])
def lire_produit(slug: str, db: Db) -> ProduitDetail:
    produit = service.produit_publie_par_slug(db, slug)
    if produit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Produit introuvable")
    return service.detail(produit)


# --- Back-office ---------------------------------------------------------------

# Lecture : gestionnaire et comptable (qui a besoin des prix d'achat) ; écriture : gestionnaire
Lecteur = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]
Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]


@router.get("/guide-portable", response_model=list[ResultatGuide], tags=["Boutique"])
def guide_portable(
    db: Db,
    etat: ReponseEtat,
    systeme: ReponseSysteme,
    usage: Usage,
    mobilite: ReponseMobilite,
) -> list[ResultatGuide]:
    """Guide « Votre portable » (D-039) : tous les portables en stock adaptés aux réponses.

    Les quatre réponses sont obligatoires ; une valeur hors liste est refusée (422).
    Si aucun portable ne remplit tous les critères, renvoie les plus proches.
    """
    reponses = service.ReponsesGuide(etat, systeme, usage, mobilite)
    return service.guide_portable(db, reponses)


def _produit_ou_404(db: Session, produit_id: int) -> Produit:
    produit = db.get(Produit, produit_id)
    if produit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Produit introuvable")
    return produit


@router.get("/admin/produits", response_model=Page[ProduitAdmin], tags=["Back-office"])
def admin_lister_produits(
    _: Lecteur,
    db: Db,
    q: Annotated[str | None, Query(max_length=100)] = None,
    categorie: str | None = None,
    page: NumeroPage = 1,
    taille: TaillePage = 20,
) -> Page[ProduitAdmin]:
    produits, total, _ = service.rechercher_produits(
        db, texte=q, categorie=categorie, page=page, taille=taille, boutique=False
    )
    return Page(
        elements=[service.admin(p) for p in produits], total=total, page=page, taille=taille
    )


@router.get("/admin/produits/{produit_id}", response_model=ProduitAdmin, tags=["Back-office"])
def admin_lire_produit(produit_id: int, _: Lecteur, db: Db) -> ProduitAdmin:
    return service.admin(_produit_ou_404(db, produit_id))


@router.post(
    "/admin/produits",
    response_model=ProduitAdmin,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def admin_creer_produit(donnees: ProduitCreation, auteur: Gestionnaire, db: Db) -> ProduitAdmin:
    try:
        produit = service.creer_produit(db, donnees, auteur.id)
    except service.ConflitReference:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cette référence existe déjà") from None
    except service.ErreurCatalogue as erreur:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(erreur)) from None
    return service.admin(produit)


@router.patch("/admin/produits/{produit_id}", response_model=ProduitAdmin, tags=["Back-office"])
def admin_modifier_produit(
    produit_id: int, donnees: ProduitModification, auteur: Gestionnaire, db: Db
) -> ProduitAdmin:
    produit = _produit_ou_404(db, produit_id)
    try:
        produit = service.modifier_produit(db, produit, donnees, auteur.id)
    except service.ErreurCatalogue as erreur:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(erreur)) from None
    return service.admin(produit)


@router.post(
    "/admin/produits/{produit_id}/archiver", response_model=ProduitAdmin, tags=["Back-office"]
)
def admin_archiver_produit(produit_id: int, auteur: Gestionnaire, db: Db) -> ProduitAdmin:
    return service.admin(service.archiver_produit(db, _produit_ou_404(db, produit_id), auteur.id))


@router.post(
    "/admin/produits/{produit_id}/images",
    response_model=ImageLecture,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def admin_ajouter_image(
    produit_id: int,
    fichier: Annotated[UploadFile, File(description="JPEG, PNG ou WebP, 2 Mo maximum")],
    texte_alternatif: Annotated[str, Form(min_length=3, max_length=200)],
    auteur: Gestionnaire,
    db: Db,
    settings: Annotated[Settings, Depends(get_settings)],
) -> ImageLecture:
    produit = _produit_ou_404(db, produit_id)
    # On lit un octet de plus que la limite : suffisant pour savoir si elle est dépassée.
    # `with` ferme le fichier temporaire de l'envoi dès la lecture faite, même si elle
    # échoue (D-035), au lieu d'attendre la fin de la requête.
    with fichier.file as flux:
        contenu = flux.read(settings.taille_max_image_octets + 1)
    try:
        image = service.ajouter_image(
            db,
            produit,
            contenu,
            texte_alternatif,
            settings.dossier_media,
            settings.taille_max_image_octets,
            auteur.id,
        )
    except service.ErreurCatalogue as erreur:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(erreur)) from None
    return ImageLecture(
        id=image.id, url=f"/media/{image.chemin}", texte_alternatif=image.texte_alternatif
    )


@router.delete(
    "/admin/produits/{produit_id}/images/{image_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Back-office"],
)
def admin_supprimer_image(
    produit_id: int,
    image_id: int,
    auteur: Gestionnaire,
    db: Db,
    settings: Annotated[Settings, Depends(get_settings)],
) -> None:
    produit = _produit_ou_404(db, produit_id)
    try:
        service.supprimer_image(db, produit, image_id, settings.dossier_media, auteur.id)
    except service.ErreurCatalogue as erreur:
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(erreur)) from None
