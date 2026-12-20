"""Double authentification de l'équipe : activation, vérification, secours (D-034).

Le parcours d'activation, en deux temps :
1. preparer()  : un secret est créé et chiffré en base, le QR code est montré.
                 La double authentification n'est PAS encore active ;
2. activer()   : la personne tape le code affiché par son téléphone. S'il est bon,
                 le téléphone a bien le secret : on active, et on donne les 10 codes
                 de secours, une seule fois.
Sans l'étape 2, une personne qui scanne mal le QR code serait enfermée dehors.
"""

import hashlib
import secrets
import uuid
from datetime import UTC, datetime
from typing import NamedTuple

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.modules.auth import totp
from app.modules.auth.models import CodeSecours, Utilisateur
from app.modules.auth.service import revoquer_sessions, verifier_mot_de_passe

NOMBRE_CODES_SECOURS = 10
# Sans 0/O, 1/I/L, U : un code recopié à la main ne prête pas à confusion
ALPHABET_SECOURS = "ABCDEFGHJKMNPQRSTVWXYZ23456789"


class ErreurDoubleAuth(Exception):
    """Action impossible (déjà active, pas préparée, code faux...)."""


class Preparation(NamedTuple):
    secret: str  # en groupes de 4, pour la saisie à la main
    uri: str
    qr_svg: str


def active(utilisateur: Utilisateur) -> bool:
    return utilisateur.totp_active_le is not None


def codes_restants(db: Session, utilisateur: Utilisateur) -> int:
    return (
        db.scalar(
            select(func.count()).where(
                CodeSecours.utilisateur_id == utilisateur.id, CodeSecours.utilise_le.is_(None)
            )
        )
        or 0
    )


def _empreinte(code: str) -> str:
    # Normalisé : « abcde-fghjk », « ABCDE FGHJK » et « ABCDEFGHJK » sont le même code
    propre = "".join(c for c in code.upper() if c.isalnum())
    return hashlib.sha256(propre.encode()).hexdigest()


def _nouveaux_codes(db: Session, utilisateur: Utilisateur) -> list[str]:
    """Remplace tous les codes de secours ; renvoie les nouveaux, en clair, une fois."""
    db.execute(delete(CodeSecours).where(CodeSecours.utilisateur_id == utilisateur.id))
    codes = []
    for _ in range(NOMBRE_CODES_SECOURS):
        brut = "".join(secrets.choice(ALPHABET_SECOURS) for _ in range(10))  # 49 bits
        codes.append(f"{brut[:5]}-{brut[5:]}")
        db.add(CodeSecours(utilisateur_id=utilisateur.id, empreinte=_empreinte(brut)))
    return codes


def _verrouiller(db: Session, utilisateur: Utilisateur) -> Utilisateur:
    """Relit le compte avec un verrou : deux vérifications simultanées du même code
    passent l'une après l'autre, et la seconde voit le pas déjà consommé."""
    return db.scalars(
        select(Utilisateur)
        .where(Utilisateur.id == utilisateur.id)
        # of=Utilisateur : le rôle est chargé par une jointure externe (lazy="joined"),
        # et PostgreSQL refuse de verrouiller le côté facultatif d'une jointure externe.
        .with_for_update(of=Utilisateur)
        .execution_options(populate_existing=True)
    ).one()


def preparer(db: Session, utilisateur: Utilisateur) -> Preparation:
    if active(utilisateur):
        raise ErreurDoubleAuth("La double authentification est déjà active.")
    secret = totp.generer_secret()
    utilisateur.totp_secret = totp.chiffrer(secret)
    utilisateur.totp_dernier_pas = None
    db.commit()
    lien = totp.uri(secret, utilisateur.email)
    return Preparation(totp.secret_lisible(secret), lien, totp.qr_svg(lien))


def activer(
    db: Session, utilisateur: Utilisateur, code: str, session_courante: uuid.UUID
) -> list[str]:
    utilisateur = _verrouiller(db, utilisateur)
    if active(utilisateur):
        raise ErreurDoubleAuth("La double authentification est déjà active.")
    if utilisateur.totp_secret is None:
        raise ErreurDoubleAuth("Commencez par afficher le QR code.")
    pas = totp.verifier(totp.dechiffrer(utilisateur.totp_secret), code)
    if pas is None:
        raise ErreurDoubleAuth("Code incorrect. Vérifiez l'heure de votre téléphone.")
    utilisateur.totp_active_le = datetime.now(UTC)
    utilisateur.totp_dernier_pas = pas
    codes = _nouveaux_codes(db, utilisateur)
    # Si quelqu'un était entré avec le mot de passe volé, il est mis dehors
    fermees = revoquer_sessions(db, utilisateur.id, "double_auth", sauf=session_courante)
    journaliser(
        db,
        action="double_auth.activee",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        apres={"autres_sessions_fermees": fermees},
        utilisateur_id=utilisateur.id,
    )
    db.commit()
    return codes


def verifier_second_facteur(db: Session, utilisateur: Utilisateur, code: str) -> bool:
    """Code de l'application (6 chiffres) OU code de secours. Consomme le code."""
    utilisateur = _verrouiller(db, utilisateur)
    if not active(utilisateur) or utilisateur.totp_secret is None:
        return False
    propre = code.strip().replace(" ", "")
    if propre.isdigit():
        pas = totp.verifier(
            totp.dechiffrer(utilisateur.totp_secret), propre, utilisateur.totp_dernier_pas
        )
        if pas is None:
            return False
        utilisateur.totp_dernier_pas = pas
        db.commit()
        return True
    secours = db.scalars(
        select(CodeSecours)
        .where(
            CodeSecours.utilisateur_id == utilisateur.id,
            CodeSecours.empreinte == _empreinte(propre),
            CodeSecours.utilise_le.is_(None),
        )
        .with_for_update()
    ).first()
    if secours is None:
        return False
    secours.utilise_le = datetime.now(UTC)
    journaliser(
        db,
        action="double_auth.code_secours_utilise",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        # autoflush : le code qu'on vient de marquer est déjà compté comme utilisé
        apres={"codes_restants": codes_restants(db, utilisateur)},
        utilisateur_id=utilisateur.id,
    )
    db.commit()
    return True


def regenerer_codes(db: Session, utilisateur: Utilisateur, code: str) -> list[str]:
    if not verifier_second_facteur(db, utilisateur, code):
        raise ErreurDoubleAuth("Code incorrect.")
    codes = _nouveaux_codes(db, utilisateur)
    journaliser(
        db,
        action="double_auth.codes_regeneres",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        utilisateur_id=utilisateur.id,
    )
    db.commit()
    return codes


def _effacer(db: Session, utilisateur: Utilisateur) -> None:
    utilisateur.totp_secret = None
    utilisateur.totp_active_le = None
    utilisateur.totp_dernier_pas = None
    db.execute(delete(CodeSecours).where(CodeSecours.utilisateur_id == utilisateur.id))


def desactiver(db: Session, utilisateur: Utilisateur, mot_de_passe: str, code: str) -> None:
    """Le mot de passe ET un code : une session laissée ouverte ne suffit pas."""
    if not verifier_mot_de_passe(utilisateur.mot_de_passe_hash, mot_de_passe):
        raise ErreurDoubleAuth("Mot de passe incorrect.")
    if not verifier_second_facteur(db, utilisateur, code):
        raise ErreurDoubleAuth("Code incorrect.")
    _effacer(db, utilisateur)
    journaliser(
        db,
        action="double_auth.desactivee",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        utilisateur_id=utilisateur.id,
    )
    db.commit()


def reinitialiser(db: Session, cible: Utilisateur, admin_id: int | None) -> None:
    """Téléphone perdu ET codes de secours perdus : l'administrateur efface la double
    authentification. Ses sessions sont fermées : elle se reconnecte, puis réactive.
    admin_id vaut None quand la commande est lancée sur le serveur (reinitialiser_double_auth)."""
    _effacer(db, cible)
    revoquer_sessions(db, cible.id, "double_auth")
    journaliser(
        db,
        action="double_auth.reinitialisee",
        entite="utilisateurs",
        entite_id=cible.id,
        utilisateur_id=admin_id,
    )
    db.commit()
