"""Routes des factures et avoirs (ERP-11).

Qui fait quoi (SECURITY_GUIDE §2) :
- gestionnaire et comptable : consulter, télécharger ;
- comptable : émettre un avoir, émettre les factures en attente ;
- client connecté : télécharger les factures de SES commandes.

Pas de PDF sur le lien de suivi public : une facture contient l'adresse et le
téléphone, alors que ce lien peut circuler (D-018, D-021).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.database import get_db
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.catalogue.schemas import Page
from app.modules.commandes import service as commandes
from app.modules.commandes.models import Commande
from app.modules.erp import pdf, service
from app.modules.erp.models import Facture
from app.modules.erp.schemas import (
    AFacturer,
    Avoir,
    EmissionGroupee,
    FactureResume,
    TypeFacture,
)

router = APIRouter(prefix="/api")

Db = Annotated[Session, Depends(get_db)]
Lecteur = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]
Comptable = Annotated[Utilisateur, Depends(exiger_role("comptable"))]
Client = Annotated[Utilisateur, Depends(exiger_role("client"))]


def _facture_ou_404(db: Session, facture_id: int) -> Facture:
    facture = service.trouver(db, facture_id)
    if facture is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Facture introuvable")
    return facture


def _pdf(facture: Facture) -> Response:
    return Response(
        pdf.generer(facture),
        media_type="application/pdf",
        headers={
            # « inline » : le navigateur l'affiche ; le nom sert si on l'enregistre
            "Content-Disposition": f'inline; filename="{facture.numero}.pdf"',
            # Document personnel : aucun cache partagé (proxy, CDN) ne doit le garder
            "Cache-Control": "private, no-store",
        },
    )


# --- Back-office ---------------------------------------------------------------------


@router.get("/admin/factures", response_model=Page[FactureResume], tags=["Back-office"])
def admin_factures(
    _: Lecteur,
    db: Db,
    type_facture: Annotated[TypeFacture | None, Query(alias="type")] = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[FactureResume]:
    factures, total = service.lister(db, type_facture=type_facture, q=q, page=page, taille=taille)
    return Page(elements=service.resumes(db, factures), total=total, page=page, taille=taille)


@router.get("/admin/factures/a-emettre", response_model=AFacturer, tags=["Back-office"])
def admin_a_facturer(_: Lecteur, db: Db) -> AFacturer:
    return AFacturer(
        facturation_active=get_settings().facturation_active, commandes=service.a_facturer(db)
    )


@router.post(
    "/admin/factures/emettre-en-attente", response_model=EmissionGroupee, tags=["Back-office"]
)
def admin_emettre_en_attente(auteur: Comptable, db: Db) -> EmissionGroupee:
    try:
        emises = service.emettre_en_attente(db, auteur.id)
    except service.ErreurFacture as erreur:
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    db.commit()
    return EmissionGroupee(emises=emises)


@router.get("/admin/factures/{facture_id}/pdf", tags=["Back-office"])
def admin_pdf(facture_id: int, _: Lecteur, db: Db) -> Response:
    return _pdf(_facture_ou_404(db, facture_id))


@router.post(
    "/admin/factures/{facture_id}/avoir",
    response_model=FactureResume,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def admin_avoir(facture_id: int, donnees: Avoir, auteur: Comptable, db: Db) -> FactureResume:
    facture = _facture_ou_404(db, facture_id)
    try:
        avoir = service.emettre_avoir(db, facture, donnees.motif, auteur.id)
    except service.ErreurFacture as erreur:
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    db.commit()
    return service.resumes(db, [avoir])[0]


@router.get(
    "/admin/commandes/{commande_id}/documents",
    response_model=list[FactureResume],
    tags=["Back-office"],
)
def admin_documents(commande_id: int, _: Lecteur, db: Db) -> list[FactureResume]:
    if db.get(Commande, commande_id) is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Commande introuvable")
    return service.resumes(db, service.documents_de_commande(db, commande_id))


# --- Espace client -------------------------------------------------------------------


def _commande_du_client(db: Session, numero: str, client: Utilisateur) -> Commande:
    commande = commandes.commande_du_compte(db, numero, client.id)
    if commande is None:
        # 404 et non 403 : on ne confirme pas l'existence de la commande d'un autre
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Commande introuvable")
    return commande


@router.get(
    "/compte/commandes/{numero}/documents",
    response_model=list[FactureResume],
    tags=["Mon compte"],
)
def compte_documents(numero: str, client: Client, db: Db) -> list[FactureResume]:
    commande = _commande_du_client(db, numero, client)
    return service.resumes(db, service.documents_de_commande(db, commande.id))


@router.get("/compte/commandes/{numero}/documents/{facture_id}/pdf", tags=["Mon compte"])
def compte_pdf(numero: str, facture_id: int, client: Client, db: Db) -> Response:
    commande = _commande_du_client(db, numero, client)
    facture = service.trouver(db, facture_id)
    # La facture doit appartenir à CETTE commande : sinon, changer l'id dans l'URL
    # donnerait la facture d'un autre client (faille IDOR, SECURITY_GUIDE §3)
    if facture is None or facture.commande_id != commande.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Facture introuvable")
    return _pdf(facture)
