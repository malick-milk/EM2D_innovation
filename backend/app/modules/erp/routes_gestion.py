"""Routes de l'étape 5 : devis, dépenses, revenus, indicateurs et rapports.

Qui fait quoi (SECURITY_GUIDE §2) :
- gestionnaire : devis (création, envoi, acceptation, refus) ;
- comptable : dépenses, pièces justificatives, revenus divers, indicateurs, rapports ;
  il lit les devis ;
- administrateur : tout.
"""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.catalogue.schemas import Page
from app.modules.erp import devis as devis_service
from app.modules.erp import finances, indicateurs, pdf, rapports
from app.modules.erp.models import Depense, Devis, RevenuDivers
from app.modules.erp.schemas_gestion import (
    Acceptation,
    CategorieDepenseLecture,
    DepenseEcriture,
    DepenseLecture,
    DevisDetail,
    DevisEcriture,
    DevisResume,
    Kpi,
    ListeMontants,
    RevenuConsolide,
    RevenuEcriture,
    RevenuLecture,
    StatutDevis,
)
from app.modules.erp.service import _vendeur

router = APIRouter(prefix="/api/admin", tags=["Gestion"])

Db = Annotated[Session, Depends(get_db)]
Reglages = Annotated[Settings, Depends(get_settings)]
Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]
LecteurDevis = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]
Comptable = Annotated[Utilisateur, Depends(exiger_role("comptable"))]

PRIVE = {"Cache-Control": "private, no-store"}  # document interne : aucun cache partagé


def _conflit(erreur: Exception) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, str(erreur))


def _periode(debut: date | None, fin: date | None):
    try:
        return indicateurs.periode(debut, fin)
    except indicateurs.ErreurPeriode as erreur:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(erreur)) from None


# --- Devis -------------------------------------------------------------------------------


def _devis_ou_404(db: Session, devis_id: int) -> Devis:
    devis = db.get(Devis, devis_id)
    if devis is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Devis introuvable")
    return devis


@router.get("/devis", response_model=Page[DevisResume])
def lister_devis(
    _: LecteurDevis,
    db: Db,
    statut: StatutDevis | None = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[DevisResume]:
    liste, total = devis_service.lister(db, statut, q, page, taille)
    return Page(elements=devis_service.resumes(db, liste), total=total, page=page, taille=taille)


@router.post("/devis", response_model=DevisDetail, status_code=status.HTTP_201_CREATED)
def creer_devis(donnees: DevisEcriture, auteur: Gestionnaire, db: Db) -> DevisDetail:
    try:
        devis = devis_service.creer(db, donnees, auteur.id)
    except devis_service.ErreurDevis as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return devis_service.detail(db, devis)


@router.get("/devis/{devis_id}", response_model=DevisDetail)
def lire_devis(devis_id: int, _: LecteurDevis, db: Db) -> DevisDetail:
    return devis_service.detail(db, _devis_ou_404(db, devis_id))


@router.put("/devis/{devis_id}", response_model=DevisDetail)
def modifier_devis(
    devis_id: int, donnees: DevisEcriture, auteur: Gestionnaire, db: Db
) -> DevisDetail:
    devis = _devis_ou_404(db, devis_id)
    try:
        devis_service.modifier(db, devis, donnees, auteur.id)
    except devis_service.ErreurDevis as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return devis_service.detail(db, devis)


@router.post("/devis/{devis_id}/envoyer", response_model=DevisDetail)
def envoyer_devis(devis_id: int, auteur: Gestionnaire, db: Db) -> DevisDetail:
    devis = _devis_ou_404(db, devis_id)
    try:
        devis_service.envoyer(db, devis, auteur.id)
    except devis_service.ErreurDevis as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return devis_service.detail(db, devis)


@router.post("/devis/{devis_id}/refuser", response_model=DevisDetail)
def refuser_devis(devis_id: int, auteur: Gestionnaire, db: Db) -> DevisDetail:
    devis = _devis_ou_404(db, devis_id)
    try:
        devis_service.refuser(db, devis, auteur.id)
    except devis_service.ErreurDevis as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return devis_service.detail(db, devis)


@router.post("/devis/{devis_id}/accepter", response_model=DevisDetail)
def accepter_devis(
    devis_id: int, donnees: Acceptation, auteur: Gestionnaire, db: Db
) -> DevisDetail:
    """Crée la commande (en attente) ET marque le devis accepté, en une transaction."""
    devis = _devis_ou_404(db, devis_id)
    try:
        devis_service.accepter(db, devis, donnees, auteur.id)
    except devis_service.ErreurDevis as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return devis_service.detail(db, devis)


@router.get("/devis/{devis_id}/pdf")
def pdf_devis(devis_id: int, _: LecteurDevis, db: Db) -> Response:
    devis = _devis_ou_404(db, devis_id)
    return Response(
        pdf.generer_devis(devis, _vendeur()),
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{devis.numero}.pdf"', **PRIVE},
    )


# --- Dépenses ------------------------------------------------------------------------------


def _depense_ou_404(db: Session, depense_id: int) -> Depense:
    depense = db.get(Depense, depense_id)
    if depense is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dépense introuvable")
    return depense


@router.get("/depenses/categories", response_model=list[CategorieDepenseLecture])
def categories_depenses(_: Comptable, db: Db):
    return finances.lister_categories(db)


@router.get("/depenses", response_model=ListeMontants[DepenseLecture])
def lister_depenses(
    _: Comptable,
    db: Db,
    debut: date | None = None,
    fin: date | None = None,
    categorie_id: int | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=200)] = 50,
) -> ListeMontants[DepenseLecture]:
    elements, nombre, total = finances.lister_depenses(db, debut, fin, categorie_id, page, taille)
    return ListeMontants(
        elements=[finances.lecture_depense(d) for d in elements], nombre=nombre, total=total
    )


@router.post("/depenses", response_model=DepenseLecture, status_code=status.HTTP_201_CREATED)
def creer_depense(donnees: DepenseEcriture, auteur: Comptable, db: Db) -> DepenseLecture:
    try:
        depense = finances.creer_depense(db, donnees, auteur.id)
    except finances.ErreurFinance as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    db.refresh(depense)
    return finances.lecture_depense(depense)


@router.get("/depenses/{depense_id}", response_model=DepenseLecture)
def lire_depense(depense_id: int, _: Comptable, db: Db) -> DepenseLecture:
    return finances.lecture_depense(_depense_ou_404(db, depense_id))


@router.put("/depenses/{depense_id}", response_model=DepenseLecture)
def modifier_depense(
    depense_id: int, donnees: DepenseEcriture, auteur: Comptable, db: Db
) -> DepenseLecture:
    depense = _depense_ou_404(db, depense_id)
    try:
        finances.modifier_depense(db, depense, donnees, auteur.id)
    except finances.ErreurFinance as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return finances.lecture_depense(depense)


@router.delete("/depenses/{depense_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_depense(depense_id: int, auteur: Comptable, db: Db, reglages: Reglages) -> None:
    finances.supprimer_depense(
        db, _depense_ou_404(db, depense_id), reglages.dossier_pieces, auteur.id
    )
    db.commit()


@router.post("/depenses/{depense_id}/piece", response_model=DepenseLecture)
def joindre_piece(
    depense_id: int,
    fichier: Annotated[UploadFile, File(description="PDF, JPEG, PNG ou WebP, 5 Mo maximum")],
    auteur: Comptable,
    db: Db,
    reglages: Reglages,
) -> DepenseLecture:
    depense = _depense_ou_404(db, depense_id)
    # Un octet de plus que la limite : assez pour savoir si elle est dépassée.
    # `with` : fichier temporaire de l'envoi fermé aussitôt lu, même en cas d'erreur.
    with fichier.file as flux:
        contenu = flux.read(reglages.taille_max_piece_octets + 1)
    try:
        finances.joindre_piece(
            db, depense, contenu, reglages.dossier_pieces, reglages.taille_max_piece_octets,
            auteur.id,
        )  # fmt: skip
    except finances.ErreurFinance as erreur:
        db.rollback()
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(erreur)) from None
    db.commit()
    return finances.lecture_depense(depense)


@router.get("/depenses/{depense_id}/piece")
def lire_piece(depense_id: int, _: Comptable, db: Db, reglages: Reglages) -> FileResponse:
    trouve = finances.chemin_piece(_depense_ou_404(db, depense_id), reglages.dossier_pieces)
    if trouve is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Aucune pièce justificative")
    chemin, type_mime = trouve
    return FileResponse(
        chemin,
        media_type=type_mime,
        filename=f"piece-depense-{depense_id}{chemin.suffix}",
        content_disposition_type="inline",
        headers={**PRIVE, "X-Content-Type-Options": "nosniff"},
    )


# --- Revenus divers ------------------------------------------------------------------------


def _revenu_ou_404(db: Session, revenu_id: int) -> RevenuDivers:
    revenu = db.get(RevenuDivers, revenu_id)
    if revenu is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Revenu introuvable")
    return revenu


@router.get("/revenus", response_model=ListeMontants[RevenuLecture])
def lister_revenus(
    _: Comptable, db: Db, debut: date | None = None, fin: date | None = None
) -> ListeMontants[RevenuLecture]:
    revenus = finances.lister_revenus(db, debut, fin)
    return ListeMontants(
        elements=[RevenuLecture.model_validate(r) for r in revenus],
        nombre=len(revenus),
        total=sum((r.montant for r in revenus), finances.ZERO),
    )


@router.get("/revenus/consolides", response_model=ListeMontants[RevenuConsolide])
def revenus_consolides(
    _: Comptable, db: Db, debut: date | None = None, fin: date | None = None
) -> ListeMontants[RevenuConsolide]:
    p = _periode(debut, fin)
    lignes = finances.revenus_consolides(db, p.debut, p.fin)
    return ListeMontants(
        elements=lignes, nombre=len(lignes), total=sum((r.montant for r in lignes), finances.ZERO)
    )


@router.post("/revenus", response_model=RevenuLecture, status_code=status.HTTP_201_CREATED)
def creer_revenu(donnees: RevenuEcriture, auteur: Comptable, db: Db) -> RevenuDivers:
    try:
        revenu = finances.creer_revenu(db, donnees, auteur.id)
    except finances.ErreurFinance as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return revenu


@router.put("/revenus/{revenu_id}", response_model=RevenuLecture)
def modifier_revenu(
    revenu_id: int, donnees: RevenuEcriture, auteur: Comptable, db: Db
) -> RevenuDivers:
    revenu = _revenu_ou_404(db, revenu_id)
    try:
        finances.modifier_revenu(db, revenu, donnees, auteur.id)
    except finances.ErreurFinance as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return revenu


@router.delete("/revenus/{revenu_id}", status_code=status.HTTP_204_NO_CONTENT)
def supprimer_revenu(revenu_id: int, auteur: Comptable, db: Db) -> None:
    finances.supprimer_revenu(db, _revenu_ou_404(db, revenu_id), auteur.id)
    db.commit()


# --- Indicateurs et rapports ----------------------------------------------------------------


@router.get("/finances/kpi", response_model=Kpi)
def kpi(_: Comptable, db: Db, debut: date | None = None, fin: date | None = None) -> Kpi:
    _periode(debut, fin)  # 422 lisible si la période est invalide
    return indicateurs.tableau_de_bord(db, debut, fin)


@router.get("/finances/rapport.xlsx")
def rapport_excel(
    _: Comptable, db: Db, debut: date | None = None, fin: date | None = None
) -> Response:
    p = _periode(debut, fin)
    contenu = rapports.excel(db, indicateurs.tableau_de_bord(db, p.debut, p.fin))
    nom = f"rapport-em2d-{p.debut:%Y%m%d}-{p.fin:%Y%m%d}.xlsx"
    return Response(
        contenu,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{nom}"', **PRIVE},
    )


@router.get("/finances/rapport.pdf")
def rapport_pdf(
    _: Comptable, db: Db, debut: date | None = None, fin: date | None = None
) -> Response:
    p = _periode(debut, fin)
    contenu = rapports.rapport_pdf(db, indicateurs.tableau_de_bord(db, p.debut, p.fin), _vendeur())
    nom = f"rapport-em2d-{p.debut:%Y%m%d}-{p.fin:%Y%m%d}.pdf"
    return Response(
        contenu,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{nom}"', **PRIVE},
    )
