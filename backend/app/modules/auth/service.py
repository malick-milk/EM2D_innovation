"""Règles métier de l'authentification.

Deux jetons JWT (ARCHITECTURE.md §6) :
- le jeton d'ACCÈS (15 min) accompagne chaque requête : Authorization: Bearer <jeton> ;
- le jeton de RENOUVELLEMENT (7 jours) sert seulement à obtenir un nouveau jeton d'accès.
Un jeton volé ne sert donc que peu de temps, et l'utilisateur ne se reconnecte pas
toutes les 15 minutes. Les deux portent l'identifiant de leur session (sessions.py,
D-032) : se déconnecter les rend inutilisables aussitôt.
"""

import uuid
from datetime import UTC, datetime, timedelta
from typing import NamedTuple

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.config import Settings
from app.modules.auth.models import Role, SessionConnexion, Utilisateur
from app.modules.auth.schemas import UtilisateurCreation, UtilisateurLecture

_hacheur = PasswordHasher()  # paramètres Argon2id recommandés par défaut

# Hachage calculé une fois, utilisé quand l'e-mail n'existe pas (voir authentifier).
_HACHAGE_FACTICE = _hacheur.hash("mot-de-passe-factice")

ALGORITHME = "HS256"


class ErreurAuthentification(Exception):
    """Identifiants ou jeton invalides. Le message reste volontairement vague."""


class EchecConnexion(ErreurAuthentification):
    """Connexion refusée. Le motif sert au journal de sécurité (D-033), jamais à la
    réponse : le visiteur reçoit le même message dans tous les cas."""

    def __init__(self, motif: str, utilisateur_id: int | None = None):
        super().__init__(motif)
        self.motif = motif  # compte_inconnu, mot_de_passe, compte_desactive
        self.utilisateur_id = utilisateur_id


class ConflitEmail(Exception):
    """Un utilisateur utilise déjà cette adresse e-mail."""


# --- Mots de passe -----------------------------------------------------------


def hacher_mot_de_passe(mot_de_passe: str) -> str:
    return _hacheur.hash(mot_de_passe)


def verifier_mot_de_passe(hachage: str, mot_de_passe: str) -> bool:
    try:
        return _hacheur.verify(hachage, mot_de_passe)
    except (VerifyMismatchError, InvalidHashError):
        return False


# --- Jetons JWT --------------------------------------------------------------


class ContenuJeton(NamedTuple):
    """Ce qu'un jeton valide nous apprend. jti n'existe que pour le renouvellement."""

    utilisateur_id: int
    session_id: uuid.UUID
    jti: uuid.UUID | None


def creer_jeton_acces(utilisateur: Utilisateur, session_id: uuid.UUID, settings: Settings) -> str:
    maintenant = datetime.now(UTC)
    contenu = {
        "sub": str(utilisateur.id),  # « subject » : à qui appartient le jeton
        "role": utilisateur.role.code,
        "type": "acces",
        "sid": str(session_id),  # sa session : révoquée, le jeton ne vaut plus rien (D-032)
        "iat": maintenant,  # émis le
        "exp": maintenant + timedelta(minutes=settings.jwt_duree_acces_minutes),
    }
    return jwt.encode(contenu, settings.jwt_cle, algorithm=ALGORITHME)


def creer_jeton_renouvellement(
    utilisateur: Utilisateur, session: SessionConnexion, settings: Settings
) -> str:
    """Le jeton de renouvellement COURANT de la session.

    Tout vient de la session (jti, dates) : appeler deux fois cette fonction donne
    exactement le même jeton (HS256 est déterministe). C'est ce qui permet de
    renvoyer le même jeton à deux renouvellements simultanés (voir sessions.py).
    """
    contenu = {
        "sub": str(utilisateur.id),
        "role": utilisateur.role.code,
        "type": "renouvellement",
        "sid": str(session.id),
        "jti": str(session.jeton_courant),  # « JWT ID » : identifie CE jeton-là
        "iat": session.renouvelee_le,
        "exp": session.expire_le,
    }
    return jwt.encode(contenu, settings.jwt_cle, algorithm=ALGORITHME)


def decoder_jeton(jeton: str, type_attendu: str, settings: Settings) -> ContenuJeton:
    """Lit un jeton signé par nous, ou lève ErreurAuthentification."""
    try:
        # algorithms=[...] est obligatoire : sinon un attaquant pourrait choisir « none »
        contenu = jwt.decode(jeton, settings.jwt_cle, algorithms=[ALGORITHME])
        if contenu.get("type") != type_attendu:
            # Empêche d'utiliser un jeton de renouvellement comme jeton d'accès
            raise ErreurAuthentification
        jti = contenu.get("jti")
        # Un jeton sans « sid » date d'avant D-032 : refusé (KeyError ci-dessous)
        return ContenuJeton(
            int(contenu["sub"]), uuid.UUID(contenu["sid"]), uuid.UUID(jti) if jti else None
        )
    except (jwt.PyJWTError, KeyError, ValueError, TypeError) as erreur:
        # signature fausse, jeton expiré, mal formé, ancien format...
        raise ErreurAuthentification from erreur


DUREE_ETAPE = timedelta(minutes=5)


def creer_jeton_etape(utilisateur: Utilisateur, settings: Settings) -> str:
    """Preuve que le mot de passe était bon, en attendant le code (D-034).

    Ce n'est PAS un jeton de session : son type « etape_double_auth » est refusé
    partout ailleurs, il n'a pas de « sid », et il expire en 5 minutes.
    """
    maintenant = datetime.now(UTC)
    contenu = {
        "sub": str(utilisateur.id),
        "type": "etape_double_auth",
        "iat": maintenant,
        "exp": maintenant + DUREE_ETAPE,
    }
    return jwt.encode(contenu, settings.jwt_cle, algorithm=ALGORITHME)


def decoder_jeton_etape(jeton: str, settings: Settings) -> int:
    try:
        contenu = jwt.decode(jeton, settings.jwt_cle, algorithms=[ALGORITHME])
        if contenu.get("type") != "etape_double_auth":
            raise ErreurAuthentification
        return int(contenu["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as erreur:
        raise ErreurAuthentification from erreur


def revoquer_sessions(
    db: Session, utilisateur_id: int, motif: str, sauf: uuid.UUID | None = None
) -> int:
    """Révoque toutes les sessions actives d'un compte (sauf une). Renvoie leur nombre."""
    requete = (
        update(SessionConnexion)
        .where(
            SessionConnexion.utilisateur_id == utilisateur_id,
            SessionConnexion.revoquee_le.is_(None),
        )
        .values(revoquee_le=func.now(), motif=motif)
    )
    if sauf is not None:
        requete = requete.where(SessionConnexion.id != sauf)
    return db.execute(requete).rowcount


# --- Utilisateurs ------------------------------------------------------------


def trouver_par_email(db: Session, email: str) -> Utilisateur | None:
    requete = select(Utilisateur).where(func.lower(Utilisateur.email) == email.lower())
    return db.scalars(requete).first()


def authentifier(db: Session, email: str, mot_de_passe: str) -> Utilisateur:
    utilisateur = trouver_par_email(db, email)
    if utilisateur is None:
        # On calcule quand même un hachage : la réponse prend le même temps, et un
        # attaquant ne peut pas deviner quels e-mails existent en mesurant le délai.
        verifier_mot_de_passe(_HACHAGE_FACTICE, mot_de_passe)
        raise EchecConnexion("compte_inconnu")
    if not verifier_mot_de_passe(utilisateur.mot_de_passe_hash, mot_de_passe):
        raise EchecConnexion("mot_de_passe", utilisateur.id)
    if not utilisateur.actif:
        raise EchecConnexion("compte_desactive", utilisateur.id)
    utilisateur.derniere_connexion = datetime.now(UTC)
    db.commit()
    return utilisateur


def utilisateur_actif(db: Session, utilisateur_id: int) -> Utilisateur:
    """Recharge l'utilisateur à chaque requête : un compte désactivé perd l'accès
    immédiatement, sans attendre l'expiration de son jeton."""
    utilisateur = db.get(Utilisateur, utilisateur_id)
    if utilisateur is None or not utilisateur.actif:
        raise ErreurAuthentification
    return utilisateur


def lire(utilisateur: Utilisateur) -> UtilisateurLecture:
    return UtilisateurLecture(
        id=utilisateur.id,
        email=utilisateur.email,
        nom_complet=utilisateur.nom_complet,
        role=utilisateur.role.code,
        actif=utilisateur.actif,
        derniere_connexion=utilisateur.derniere_connexion,
        double_authentification=utilisateur.totp_active_le is not None,
    )


def role_par_code(db: Session, code: str) -> Role:
    return db.scalars(select(Role).where(Role.code == code)).one()


def creer_utilisateur(
    db: Session,
    donnees: UtilisateurCreation,
    auteur_id: int | None = None,
    client_id: int | None = None,
) -> Utilisateur:
    if trouver_par_email(db, donnees.email) is not None:
        raise ConflitEmail
    utilisateur = Utilisateur(
        email=donnees.email.lower(),
        nom_complet=donnees.nom_complet,
        mot_de_passe_hash=hacher_mot_de_passe(donnees.mot_de_passe),
        role=role_par_code(db, donnees.role),
        client_id=client_id,  # compte client : sa fiche dans la table clients
    )
    db.add(utilisateur)
    db.flush()  # envoie l'INSERT pour obtenir l'id, sans valider la transaction
    journaliser(
        db,
        action="utilisateur.cree",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        apres={"email": utilisateur.email, "role": donnees.role},  # jamais le mot de passe
        utilisateur_id=auteur_id,
        acteur="humain" if auteur_id else "systeme",
    )
    db.commit()
    return utilisateur


def clients_avec_compte(db: Session, client_ids: list[int]) -> set[int]:
    """Parmi ces fiches clients, celles qui ont un compte sur le site."""
    if not client_ids:
        return set()
    return set(
        db.scalars(select(Utilisateur.client_id).where(Utilisateur.client_id.in_(client_ids)))
    )


def lister_utilisateurs(db: Session) -> list[Utilisateur]:
    return list(db.scalars(select(Utilisateur).order_by(Utilisateur.nom_complet)))


def modifier_utilisateur(
    db: Session, utilisateur: Utilisateur, role: str | None, actif: bool | None, auteur_id: int
) -> Utilisateur:
    avant = {"role": utilisateur.role.code, "actif": utilisateur.actif}
    if role is not None:
        utilisateur.role = role_par_code(db, role)
    if actif is not None:
        utilisateur.actif = actif
        if not actif:
            # Le compte perdait déjà l'accès (utilisateur_actif) ; on ferme aussi ses
            # sessions, pour qu'une réactivation ne les ressuscite pas.
            revoquer_sessions(db, utilisateur.id, "desactivation")
    apres = {"role": utilisateur.role.code, "actif": utilisateur.actif}
    if avant != apres:
        journaliser(
            db,
            action="utilisateur.modifie",
            entite="utilisateurs",
            entite_id=utilisateur.id,
            avant=avant,
            apres=apres,
            utilisateur_id=auteur_id,
        )
    db.commit()
    return utilisateur
