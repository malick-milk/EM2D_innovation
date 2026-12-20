"""Sessions de connexion révocables (D-032).

Le cycle de vie d'une session :

    connexion ─► ouvrir()  ──► jetons (accès 15 min + renouvellement à usage unique)
                    │
    toutes les 15 min : renouveler() ─► nouveau jeton de renouvellement (rotation)
                    │
    fin : fermer() (déconnexion), revoquer_sessions() (partout, désactivation),
          ou expiration (7 jours sans visite, 30 jours au plus).

Rotation et détection de réutilisation
--------------------------------------
Chaque jeton de renouvellement a un identifiant (« jti ») ; la session ne retient
que le courant. Un jeton déjà échangé qui revient signale une copie : un voleur et
le vrai propriétaire utilisent le même jeton. On ne sait pas lequel est lequel, donc
on révoque toute la session : les deux devront se reconnecter, et seul le vrai
propriétaire connaît le mot de passe.

Le délai de grâce
-----------------
Deux pages ouvertes en même temps peuvent renouveler avec le même jeton, à quelques
millisecondes d'écart. Ce n'est pas un vol : pendant DELAI_GRACE, le jeton précédent
reçoit les jetons COURANTS (les mêmes que la première requête, voir
creer_jeton_renouvellement), au lieu de déclencher l'alarme.
"""

import ipaddress
import uuid
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.config import Settings
from app.modules.auth.models import SessionConnexion, Utilisateur
from app.modules.auth.schemas import Jetons
from app.modules.auth.service import (
    ContenuJeton,
    ErreurAuthentification,
    creer_jeton_acces,
    creer_jeton_renouvellement,
    decoder_jeton,
    revoquer_sessions,
    utilisateur_actif,
)

DELAI_GRACE = timedelta(seconds=60)


def _ip_valide(adresse: str | None) -> str | None:
    """La colonne est de type inet : « testclient » ou « inconnue » n'y entrent pas."""
    try:
        return str(ipaddress.ip_address(adresse)) if adresse else None
    except ValueError:
        return None


def _expiration(session: SessionConnexion, maintenant: datetime, settings: Settings) -> datetime:
    """Fenêtre glissante (7 jours après le dernier passage), plafonnée (30 jours)."""
    glissante = maintenant + timedelta(days=settings.jwt_duree_renouvellement_jours)
    plafond = session.cree_le + timedelta(days=settings.jwt_duree_session_max_jours)
    return min(glissante, plafond)


def _jetons(utilisateur: Utilisateur, session: SessionConnexion, settings: Settings) -> Jetons:
    return Jetons(
        jeton_acces=creer_jeton_acces(utilisateur, session.id, settings),
        jeton_renouvellement=creer_jeton_renouvellement(utilisateur, session, settings),
        expire_dans=settings.jwt_duree_acces_minutes * 60,
    )


def ouvrir(
    db: Session, utilisateur: Utilisateur, settings: Settings, adresse_ip: str | None = None
) -> Jetons:
    """Nouvelle session après une connexion ou une inscription réussie."""
    maintenant = datetime.now(UTC)
    session = SessionConnexion(
        utilisateur_id=utilisateur.id,
        jeton_courant=uuid.uuid4(),
        adresse_ip=_ip_valide(adresse_ip),
        cree_le=maintenant,
        renouvelee_le=maintenant,
    )
    session.expire_le = _expiration(session, maintenant, settings)
    db.add(session)
    db.commit()
    return _jetons(utilisateur, session, settings)


def active(db: Session, session_id: uuid.UUID, utilisateur_id: int) -> SessionConnexion:
    """La session si elle est encore valable, sinon ErreurAuthentification."""
    session = db.get(SessionConnexion, session_id)
    if (
        session is None
        or session.utilisateur_id != utilisateur_id
        or session.revoquee_le is not None
        or session.expire_le <= datetime.now(UTC)
    ):
        raise ErreurAuthentification
    return session


def renouveler(
    db: Session, jeton: str, settings: Settings, adresse_ip: str | None = None
) -> Jetons:
    contenu = decoder_jeton(jeton, "renouvellement", settings)
    # FOR UPDATE : deux renouvellements simultanés de la même session passent l'un
    # après l'autre. Sans ce verrou, les deux liraient le même jeton_courant et
    # feraient chacun leur rotation : l'un des deux jetons émis serait perdu.
    session = db.scalars(
        select(SessionConnexion).where(SessionConnexion.id == contenu.session_id).with_for_update()
    ).first()
    if session is None or session.utilisateur_id != contenu.utilisateur_id:
        raise ErreurAuthentification
    maintenant = datetime.now(UTC)
    if session.revoquee_le is not None or session.expire_le <= maintenant:
        raise ErreurAuthentification
    utilisateur = utilisateur_actif(db, contenu.utilisateur_id)

    if contenu.jti == session.jeton_courant:
        # Cas normal : rotation. L'ancien jeton devient « précédent ».
        session.jeton_precedent = session.jeton_courant
        session.jeton_courant = uuid.uuid4()
        session.renouvelee_le = maintenant
        session.expire_le = _expiration(session, maintenant, settings)
        jetons = _jetons(utilisateur, session, settings)
        db.commit()  # libère le verrou
        return jetons

    if contenu.jti == session.jeton_precedent and maintenant - session.renouvelee_le < DELAI_GRACE:
        # Renouvellement simultané : mêmes jetons que la requête qui a gagné le verrou
        jetons = _jetons(utilisateur, session, settings)
        db.commit()
        return jetons

    _signaler_reutilisation(db, session, contenu, adresse_ip)
    raise ErreurAuthentification


def _signaler_reutilisation(
    db: Session, session: SessionConnexion, contenu: ContenuJeton, adresse_ip: str | None
) -> None:
    session.revoquee_le = datetime.now(UTC)
    session.motif = "reutilisation"
    journaliser(
        db,
        action="session.reutilisation",
        entite="utilisateurs",
        entite_id=session.utilisateur_id,
        apres={"session": str(session.id), "jeton": str(contenu.jti)},
        adresse_ip=_ip_valide(adresse_ip),
        acteur="systeme",
    )
    db.commit()  # AVANT de lever l'erreur : la révocation doit être enregistrée


def fermer(db: Session, jeton: str, settings: Settings) -> None:
    """Déconnexion : révoque la session du jeton. Sans effet si elle l'est déjà.

    Le jeton de renouvellement suffit (pas besoin d'un jeton d'accès encore valable) :
    le posséder prouve qu'on détient la session. Un jeton invalide est ignoré.
    """
    try:
        contenu = decoder_jeton(jeton, "renouvellement", settings)
    except ErreurAuthentification:
        return
    session = db.get(SessionConnexion, contenu.session_id)
    if session is not None and session.revoquee_le is None:
        session.revoquee_le = datetime.now(UTC)
        session.motif = "deconnexion"
        db.commit()


def fermer_toutes(db: Session, utilisateur: Utilisateur, adresse_ip: str | None = None) -> int:
    """« Se déconnecter partout » : téléphone perdu, poste partagé oublié..."""
    nombre = revoquer_sessions(db, utilisateur.id, "deconnexion_partout")
    journaliser(
        db,
        action="session.deconnexion_partout",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        apres={"sessions_revoquees": nombre},
        utilisateur_id=utilisateur.id,
        adresse_ip=_ip_valide(adresse_ip),
    )
    db.commit()
    return nombre
