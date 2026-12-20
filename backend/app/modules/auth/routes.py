"""Routes du module Auth : connexion, renouvellement, profil, gestion des comptes."""

import uuid
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import get_db
from app.core.limiteur import CompteurEchecs, Limiteur, adresse_client
from app.modules.auth import double_auth, securite, service, sessions
from app.modules.auth.dependances import exiger_role, session_courante, utilisateur_courant
from app.modules.auth.models import Utilisateur
from app.modules.auth.schemas import (
    CodeSeul,
    CodesSecours,
    DemandeCode,
    DemandeRenouvellement,
    DesactivationDoubleAuth,
    EtapeDoubleAuth,
    Identifiants,
    Jetons,
    JournalSecurite,
    PreparationDoubleAuth,
    StatutDoubleAuth,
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
    response_model=Jetons | EtapeDoubleAuth,
    summary="Se connecter",
    dependencies=[Depends(limiteur_connexion)],
)
def connexion(
    identifiants: Identifiants,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Jetons | EtapeDoubleAuth:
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
    if double_auth.active(utilisateur):
        # Mot de passe bon, mais pas encore de session : il faut le code (D-034)
        return EtapeDoubleAuth(
            jeton_etape=service.creer_jeton_etape(utilisateur, settings),
            expire_dans=int(service.DUREE_ETAPE.total_seconds()),
        )
    securite.noter_reussite(db, utilisateur, adresse)
    return sessions.ouvrir(db, utilisateur, settings, adresse)


@router.post(
    "/auth/connexion/code",
    response_model=Jetons,
    summary="Se connecter, 2e étape : le code de l'application ou un code de secours",
    dependencies=[Depends(limiteur_connexion)],
)
def connexion_code(
    demande: DemandeCode,
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Jetons:
    adresse = adresse_client(request)
    try:
        utilisateur = service.utilisateur_actif(
            db, service.decoder_jeton_etape(demande.jeton_etape, settings)
        )
    except service.ErreurAuthentification:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Étape expirée : reconnectez-vous."
        ) from None
    # 6 chiffres = un million de possibilités, 3 codes acceptés à la fois (±1 pas) :
    # à 5 essais par quart d'heure (480 par jour), il faudrait environ 2 ans en moyenne,
    # APRÈS avoir volé le mot de passe, et chaque essai apparaît dans la page Sécurité.
    cle = f"double-auth:{utilisateur.id}"
    if echecs_par_compte.bloque(cle):
        raise COMPTE_BLOQUE
    if not double_auth.verifier_second_facteur(db, utilisateur, demande.code):
        nombre = echecs_par_compte.echec(cle)
        securite.noter_echec(
            db,
            "code_double_auth",
            utilisateur.id,
            adresse,
            bloque=nombre == echecs_par_compte.maximum,
        )
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Code incorrect.")
    echecs_par_compte.effacer(cle)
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


# --- Double authentification de l'équipe (D-034) ----------------------------------

# Toute l'équipe ; pas les clients (leur compte ne donne accès qu'à leurs commandes)
Equipe = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]


def _refus(erreur: double_auth.ErreurDoubleAuth) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, str(erreur))


@router.get("/auth/double-authentification", response_model=StatutDoubleAuth, tags=["Back-office"])
def statut_double_auth(
    utilisateur: Equipe, db: Annotated[Session, Depends(get_db)]
) -> StatutDoubleAuth:
    return StatutDoubleAuth(
        active=double_auth.active(utilisateur),
        codes_restants=double_auth.codes_restants(db, utilisateur),
    )


@router.post(
    "/auth/double-authentification/preparer",
    response_model=PreparationDoubleAuth,
    tags=["Back-office"],
)
def preparer_double_auth(
    utilisateur: Equipe, db: Annotated[Session, Depends(get_db)]
) -> PreparationDoubleAuth:
    try:
        return PreparationDoubleAuth(**double_auth.preparer(db, utilisateur)._asdict())
    except double_auth.ErreurDoubleAuth as erreur:
        raise _refus(erreur) from None


@router.post(
    "/auth/double-authentification/activer", response_model=CodesSecours, tags=["Back-office"]
)
def activer_double_auth(
    demande: CodeSeul,
    utilisateur: Equipe,
    sid: Annotated[uuid.UUID, Depends(session_courante)],
    db: Annotated[Session, Depends(get_db)],
) -> CodesSecours:
    try:
        return CodesSecours(codes=double_auth.activer(db, utilisateur, demande.code, sid))
    except double_auth.ErreurDoubleAuth as erreur:
        raise _refus(erreur) from None


@router.post(
    "/auth/double-authentification/codes-secours",
    response_model=CodesSecours,
    tags=["Back-office"],
)
def regenerer_codes_secours(
    demande: CodeSeul, utilisateur: Equipe, db: Annotated[Session, Depends(get_db)]
) -> CodesSecours:
    try:
        return CodesSecours(codes=double_auth.regenerer_codes(db, utilisateur, demande.code))
    except double_auth.ErreurDoubleAuth as erreur:
        raise _refus(erreur) from None


@router.post(
    "/auth/double-authentification/desactiver",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Back-office"],
)
def desactiver_double_auth(
    demande: DesactivationDoubleAuth, utilisateur: Equipe, db: Annotated[Session, Depends(get_db)]
) -> None:
    try:
        double_auth.desactiver(db, utilisateur, demande.mot_de_passe, demande.code)
    except double_auth.ErreurDoubleAuth as erreur:
        raise _refus(erreur) from None


@router.post(
    "/admin/utilisateurs/{utilisateur_id}/double-authentification/reinitialiser",
    status_code=status.HTTP_204_NO_CONTENT,
    tags=["Back-office"],
)
def reinitialiser_double_auth(
    utilisateur_id: int, admin: Administrateur, db: Annotated[Session, Depends(get_db)]
) -> None:
    """Téléphone et codes de secours perdus : l'administrateur efface la double
    authentification du compte (jamais la sienne : il faudrait un second administrateur)."""
    cible = db.get(Utilisateur, utilisateur_id)
    if cible is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Utilisateur introuvable")
    if cible.id == admin.id:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Un autre administrateur doit le faire pour vous."
        )
    if not double_auth.active(cible):
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "Ce compte n'a pas de double authentification."
        )
    double_auth.reinitialiser(db, cible, admin.id)
