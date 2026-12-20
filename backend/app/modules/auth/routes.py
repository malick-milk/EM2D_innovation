"""Routes du module Auth : connexion, renouvellement, profil, gestion des comptes."""

from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.limiteur import CompteurEchecs, Limiteur, adresse_client
from app.modules.auth import securite, service, sessions
from app.modules.auth.dependances import exiger_role, utilisateur_courant
from app.modules.auth.models import Utilisateur
from app.modules.auth.schemas import (
    DemandeRenouvellement,
    Identifiants,
    Jetons,
    JournalSecurite,
    UtilisateurCreation,
    UtilisateurLecture,
    UtilisateurModification,
)

router = APIRouter(prefix="/api", tags=["Authentification"])

# 10 tentatives de connexion par IP et par quart d'heure : freine la force brute
limiteur_connexion = Limiteur("connexion", maximum=10, fenetre_secondes=15 * 60)
# ... et 5 ÉCHECS par compte visé, toutes IP confondues : freine un botnet (D-033)
echecs_par_compte = CompteurEchecs(maximum=5, fenetre_secondes=15 * 60)

COMPTE_BLOQUE = HTTPException(
    status.HTTP_429_TOO_MANY_REQUESTS,
    "Trop de tentatives sur ce compte. Réessayez dans 15 minutes.",
)

IDENTIFIANTS_INVALIDES = HTTPException(
    status.HTTP_401_UNAUTHORIZED, "E-mail ou mot de passe incorrect"
)


@router.post(
    "/auth/connexion",
    response_model=Jetons,
    summary="Se connecter",
    dependencies=[Depends(limiteur_connexion)],
)
def connexion(
    identifiants: Identifiants,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Jetons:
    adresse = adresse_client(request)
    # Compte bloqué : on refuse AVANT de vérifier le mot de passe, sinon l'attaquant
    # pourrait continuer d'essayer et reconnaître le bon à une réponse différente.
    if echecs_par_compte.bloque(identifiants.email):
        raise COMPTE_BLOQUE
    try:
        utilisateur = service.authentifier(db, identifiants.email, identifiants.mot_de_passe)
    except service.EchecConnexion as echec:
        nombre = echecs_par_compte.echec(identifiants.email)
        securite.noter_echec(
            db,
            echec.motif,
            echec.utilisateur_id,
            adresse,
            bloque=nombre == echecs_par_compte.maximum,  # une seule alerte par fenêtre
        )
        # Même message que l'e-mail existe ou non : on ne renseigne pas un attaquant
        raise IDENTIFIANTS_INVALIDES from None
    echecs_par_compte.effacer(identifiants.email)
    securite.noter_reussite(db, utilisateur, adresse)
    return sessions.ouvrir(db, utilisateur, settings, adresse)


@router.post("/auth/renouveler", response_model=Jetons, summary="Renouveler les jetons")
def renouveler(
    demande: DemandeRenouvellement,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Jetons:
    """Échange le jeton de renouvellement contre de nouveaux jetons (rotation, D-032)."""
    try:
        return sessions.renouveler(
            db, demande.jeton_renouvellement, settings, adresse_client(request)
        )
    except service.ErreurAuthentification:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expirée") from None


@router.post("/auth/deconnexion", status_code=status.HTTP_204_NO_CONTENT, summary="Se déconnecter")
def deconnexion(
    demande: DemandeRenouvellement,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> None:
    """Révoque la session : ses jetons, même copiés ailleurs, ne valent plus rien."""
    sessions.fermer(db, demande.jeton_renouvellement, settings)


@router.post(
    "/auth/deconnexion-partout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Se déconnecter de tous ses appareils",
)
def deconnexion_partout(
    utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)],
    request: Request,
    db: Annotated[Session, Depends(get_db)],
) -> None:
    sessions.fermer_toutes(db, utilisateur, adresse_client(request))


@router.get("/auth/moi", response_model=UtilisateurLecture, summary="Mon profil")
def moi(utilisateur: Annotated[Utilisateur, Depends(utilisateur_courant)]) -> UtilisateurLecture:
    return service.lire(utilisateur)


# --- Gestion des comptes (administrateur seulement) ---------------------------

Administrateur = Annotated[Utilisateur, Depends(exiger_role())]


@router.get("/admin/utilisateurs", response_model=list[UtilisateurLecture], tags=["Back-office"])
def lister_utilisateurs(
    _: Administrateur, db: Annotated[Session, Depends(get_db)]
) -> list[UtilisateurLecture]:
    return [service.lire(u) for u in service.lister_utilisateurs(db)]


@router.post(
    "/admin/utilisateurs",
    response_model=UtilisateurLecture,
    status_code=status.HTTP_201_CREATED,
    tags=["Back-office"],
)
def creer_utilisateur(
    donnees: UtilisateurCreation, admin: Administrateur, db: Annotated[Session, Depends(get_db)]
) -> UtilisateurLecture:
    try:
        utilisateur = service.creer_utilisateur(db, donnees, auteur_id=admin.id)
    except service.ConflitEmail:
        raise HTTPException(status.HTTP_409_CONFLICT, "Cet e-mail est déjà utilisé") from None
    return service.lire(utilisateur)


@router.patch(
    "/admin/utilisateurs/{utilisateur_id}",
    response_model=UtilisateurLecture,
    tags=["Back-office"],
)
def modifier_utilisateur(
    utilisateur_id: int,
    donnees: UtilisateurModification,
    admin: Administrateur,
    db: Annotated[Session, Depends(get_db)],
) -> UtilisateurLecture:
    cible = db.get(Utilisateur, utilisateur_id)
    if cible is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Utilisateur introuvable")
    if cible.id == admin.id:
        # Évite de se retirer soi-même l'accès (et de laisser le site sans administrateur)
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Impossible de modifier son propre compte")
    utilisateur = service.modifier_utilisateur(
        db, cible, donnees.role, donnees.actif, auteur_id=admin.id
    )
    return service.lire(utilisateur)


@router.get("/admin/securite", response_model=JournalSecurite, tags=["Back-office"])
def journal_securite(
    _: Administrateur,
    db: Annotated[Session, Depends(get_db)],
    filtre: Literal["tout", "echecs", "alertes"] = "tout",
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 30,
) -> JournalSecurite:
    """Connexions refusées, comptes bloqués, alertes de session (D-033)."""
    elements, total = securite.evenements(db, filtre, page, taille)
    return JournalSecurite(
        resume=securite.resume(db),
        evenements=elements,
        total=total,
        page=page,
        taille=taille,
    )
