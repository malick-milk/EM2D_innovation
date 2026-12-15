"""Routes du panier, des commandes et des zones de livraison."""

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.limiteur import Limiteur
from app.modules.auth.dependances import exiger_role, utilisateur_optionnel
from app.modules.auth.models import Utilisateur
from app.modules.catalogue.schemas import Page
from app.modules.commandes import paiements, service
from app.modules.commandes.models import Commande, ZoneLivraison
from app.modules.commandes.schemas import (
    Calcul,
    ChangementStatut,
    CommandeAdmin,
    CommandeCreation,
    CommandeCreee,
    CommandeDetail,
    CommandeInterne,
    CommandeResume,
    DemandeCalcul,
    PaiementCreation,
    Remboursement,
    Statut,
    Suivi,
    ZoneCreation,
    ZoneLecture,
    ZoneModification,
)

router = APIRouter(prefix="/api")

# 10 commandes par IP et par heure : un vrai client n'en passe pas autant,
# un robot qui inonderait le back-office de fausses commandes est freiné.
limiteur_commande = Limiteur("commande", maximum=10, fenetre_secondes=3600)

Db = Annotated[Session, Depends(get_db)]
Visiteur = Annotated[Utilisateur | None, Depends(utilisateur_optionnel)]
Client = Annotated[Utilisateur, Depends(exiger_role("client"))]
Lecteur = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]
Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]
# Encaisser : le gestionnaire (livreur revenu avec les espèces) ou le comptable.
# Rembourser : le comptable seul (sortie d'argent).
Caissier = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]
Comptable = Annotated[Utilisateur, Depends(exiger_role("comptable"))]
NumeroPage = Annotated[int, Query(ge=1)]
TaillePage = Annotated[int, Query(ge=1, le=100)]


def _page(commandes: list[Commande], total: int, page: int, taille: int) -> Page[CommandeResume]:
    return Page(
        elements=[service.resume(c) for c in commandes], total=total, page=page, taille=taille
    )


# --- Boutique (public) ---------------------------------------------------------------


@router.get("/zones-livraison", response_model=list[ZoneLecture], tags=["Boutique"])
def zones(db: Db) -> list[ZoneLivraison]:
    return service.lister_zones(db)


@router.post("/panier/calcul", response_model=Calcul, tags=["Boutique"])
def calculer_panier(demande: DemandeCalcul, db: Db) -> Calcul:
    """Prix à jour, totaux et frais de livraison d'un panier (aucune écriture)."""
    return service.calculer(db, demande.lignes, demande.zone_id)


@router.post(
    "/commandes",
    response_model=CommandeCreee,
    status_code=status.HTTP_201_CREATED,
    tags=["Boutique"],
    dependencies=[Depends(limiteur_commande)],
    summary="Passer commande (avec ou sans compte)",
)
def commander(donnees: CommandeCreation, utilisateur: Visiteur, db: Db) -> CommandeCreee:
    if donnees.site_web:  # piège à robots rempli
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Commande refusée")
    try:
        commande = service.creer_commande(db, donnees, utilisateur)
    except service.ErreurCommande as erreur:
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    return CommandeCreee(
        numero=commande.numero, jeton_suivi=commande.jeton_suivi, total_ttc=commande.total_ttc
    )


@router.get("/commandes/suivi/{jeton}", response_model=Suivi, tags=["Boutique"])
def suivre(jeton: uuid.UUID, db: Db) -> Suivi:
    """Suivi par lien secret : un UUID aléatoire (122 bits) ne se devine pas."""
    commande = service.par_jeton(db, jeton)
    if commande is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Commande introuvable")
    return service.suivi(commande)


# --- Mon compte (client connecté) ------------------------------------------------------


@router.get("/compte/commandes", response_model=Page[CommandeResume], tags=["Mon compte"])
def mes_commandes(
    utilisateur: Client, db: Db, page: NumeroPage = 1, taille: TaillePage = 20
) -> Page[CommandeResume]:
    commandes, total = service.lister(db, passee_par_id=utilisateur.id, page=page, taille=taille)
    return _page(commandes, total, page, taille)


@router.get("/compte/commandes/{numero}", response_model=CommandeDetail, tags=["Mon compte"])
def ma_commande(numero: str, utilisateur: Client, db: Db) -> CommandeDetail:
    commande = service.commande_du_compte(db, numero, utilisateur.id)
    if commande is None:
        # 404 et non 403 : on ne confirme pas l'existence de la commande d'un autre
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Commande introuvable")
    return service.detail(commande)


# --- Back-office ------------------------------------------------------------------------


def _commande_ou_404(db: Session, commande_id: int) -> Commande:
    commande = db.get(Commande, commande_id)
    if commande is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Commande introuvable")
    return commande


@router.get("/admin/commandes", response_model=Page[CommandeResume], tags=["Back-office"])
def admin_lister(
    _: Lecteur,
    db: Db,
    statut: Statut | None = None,
    client_id: int | None = None,
    q: Annotated[str | None, Query(max_length=30, description="Numéro")] = None,
    page: NumeroPage = 1,
    taille: TaillePage = 20,
) -> Page[CommandeResume]:
    commandes, total = service.lister(
        db, statut=statut, client_id=client_id, numero=q, page=page, taille=taille
    )
    return _page(commandes, total, page, taille)


@router.get("/admin/commandes/compteurs", response_model=dict[str, int], tags=["Back-office"])
def admin_compteurs(_: Lecteur, db: Db) -> dict[str, int]:
    return service.compter_par_statut(db)


@router.get("/admin/commandes/{commande_id}", response_model=CommandeAdmin, tags=["Back-office"])
def admin_lire(commande_id: int, _: Lecteur, db: Db) -> CommandeAdmin:
    return service.admin(_commande_ou_404(db, commande_id))


@router.post(
    "/admin/commandes/{commande_id}/statut", response_model=CommandeAdmin, tags=["Back-office"]
)
def admin_changer_statut(
    commande_id: int, donnees: ChangementStatut, auteur: Gestionnaire, db: Db
) -> CommandeAdmin:
    commande = _commande_ou_404(db, commande_id)
    try:
        service.changer_statut(db, commande, donnees.statut, auteur.id)
    except service.ErreurCommande as erreur:
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    return service.admin(commande)


@router.post(
    "/admin/commandes",
    response_model=CommandeAdmin,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def admin_vente_interne(donnees: CommandeInterne, auteur: Gestionnaire, db: Db) -> CommandeAdmin:
    """ERP-04 : vente saisie par l'équipe (comptoir, téléphone)."""
    try:
        commande = service.creer_commande_interne(db, donnees, auteur.id)
    except service.ErreurCommande as erreur:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    return service.admin(commande)


@router.post(
    "/admin/commandes/{commande_id}/paiements",
    response_model=CommandeAdmin,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def admin_encaisser(
    commande_id: int, donnees: PaiementCreation, auteur: Caissier, db: Db
) -> CommandeAdmin:
    commande = _commande_ou_404(db, commande_id)
    try:
        paiements.enregistrer(db, commande, donnees, auteur.id)
    except service.ErreurCommande as erreur:
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    return service.admin(commande)


@router.post(
    "/admin/paiements/{paiement_id}/remboursement",
    response_model=CommandeAdmin,
    tags=["Back-office"],
)
def admin_rembourser(
    paiement_id: int, donnees: Remboursement, auteur: Comptable, db: Db
) -> CommandeAdmin:
    paiement = paiements.trouver(db, paiement_id)
    if paiement is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Paiement introuvable")
    try:
        commande = paiements.rembourser(db, paiement, auteur.id, donnees.motif)
    except service.ErreurCommande as erreur:
        raise HTTPException(status.HTTP_409_CONFLICT, str(erreur)) from None
    return service.admin(commande)


@router.get("/admin/zones-livraison", response_model=list[ZoneLecture], tags=["Back-office"])
def admin_zones(_: Lecteur, db: Db) -> list[ZoneLivraison]:
    return service.lister_zones(db, actives_seulement=False)


def _verifier_nom_libre(db: Session, nom: str, exclure_id: int | None = None) -> None:
    for zone in service.lister_zones(db, actives_seulement=False):
        if zone.nom.lower() == nom.lower() and zone.id != exclure_id:
            raise HTTPException(status.HTTP_409_CONFLICT, "Une zone porte déjà ce nom")


@router.post(
    "/admin/zones-livraison",
    response_model=ZoneLecture,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def admin_creer_zone(donnees: ZoneCreation, auteur: Gestionnaire, db: Db) -> ZoneLivraison:
    _verifier_nom_libre(db, donnees.nom)
    return service.creer_zone(db, donnees, auteur.id)


@router.patch("/admin/zones-livraison/{zone_id}", response_model=ZoneLecture, tags=["Back-office"])
def admin_modifier_zone(
    zone_id: int, donnees: ZoneModification, auteur: Gestionnaire, db: Db
) -> ZoneLivraison:
    zone = db.get(ZoneLivraison, zone_id)
    if zone is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Zone introuvable")
    if donnees.nom:
        _verifier_nom_libre(db, donnees.nom, zone_id)
    return service.modifier_zone(db, zone, donnees, auteur.id)
