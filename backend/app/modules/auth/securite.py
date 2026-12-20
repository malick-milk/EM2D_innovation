"""Journal de sécurité : tentatives de connexion et alertes de session (D-033).

Tout est écrit dans le journal d'audit (ajout seul) : un attaquant qui obtiendrait
un accès ne pourrait pas effacer la trace de ses essais.

Ce qu'on note :
- chaque connexion REFUSÉE, avec son motif (compte inconnu, mauvais mot de
  passe, compte désactivé) et l'adresse IP. Pour un compte inconnu, l'e-mail
  tapé n'est PAS gardé : souvent une faute de frappe d'un vrai client, ce serait
  une donnée personnelle conservée sans raison ;
- le blocage d'un compte (trop d'échecs), une seule fois par fenêtre ;
- les connexions RÉUSSIES de l'équipe seulement (accès au back-office). Celles des
  clients n'apprendraient rien et rempliraient le journal de leurs adresses IP.
"""

from datetime import UTC, datetime, timedelta
from typing import Any

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.audit import JournalAudit, journaliser
from app.modules.auth.models import SessionConnexion, Utilisateur

ACTIONS = {
    "tout": None,
    "echecs": ("connexion.echec", "connexion.blocage"),
    "alertes": (
        "connexion.blocage",
        "session.reutilisation",
        "double_auth.reinitialisee",
        "double_auth.code_secours_utilise",
    ),
}


def noter_echec(
    db: Session, motif: str, utilisateur_id: int | None, adresse_ip: str, bloque: bool
) -> None:
    journaliser(
        db,
        action="connexion.echec",
        entite="utilisateurs",
        entite_id=utilisateur_id,
        apres={"motif": motif},
        adresse_ip=adresse_ip,
        acteur="systeme",
    )
    if bloque:
        journaliser(
            db,
            action="connexion.blocage",
            entite="utilisateurs",
            entite_id=utilisateur_id,
            apres={"motif": "trop_d_echecs"},
            adresse_ip=adresse_ip,
            acteur="systeme",
        )
    db.commit()


def noter_reussite(db: Session, utilisateur: Utilisateur, adresse_ip: str) -> None:
    if utilisateur.role.code == "client":
        return
    journaliser(
        db,
        action="connexion.reussie",
        entite="utilisateurs",
        entite_id=utilisateur.id,
        utilisateur_id=utilisateur.id,
        adresse_ip=adresse_ip,
    )
    db.commit()


def _evenements_de_securite():
    """Les lignes du journal qui concernent la sécurité des comptes."""
    return or_(
        JournalAudit.action.like("connexion.%"),
        JournalAudit.action.like("session.%"),
        JournalAudit.action.like("double_auth.%"),
        JournalAudit.action.in_(("utilisateur.cree", "utilisateur.modifie")),
    )


def resume(db: Session) -> dict[str, int]:
    maintenant = datetime.now(UTC)
    depuis_24h = JournalAudit.cree_le >= maintenant - timedelta(hours=24)

    def compter(action: str, *conditions) -> int:
        requete = select(func.count()).where(JournalAudit.action == action, *conditions)
        return db.scalar(requete) or 0

    return {
        "echecs_24h": compter("connexion.echec", depuis_24h),
        "blocages_24h": compter("connexion.blocage", depuis_24h),
        "reutilisations_7j": compter(
            "session.reutilisation", JournalAudit.cree_le >= maintenant - timedelta(days=7)
        ),
        "sessions_actives": db.scalar(
            select(func.count()).where(
                SessionConnexion.revoquee_le.is_(None), SessionConnexion.expire_le > maintenant
            )
        )
        or 0,
    }


def evenements(
    db: Session, filtre: str, page: int, taille: int
) -> tuple[list[dict[str, Any]], int]:
    conditions = [_evenements_de_securite()]
    if ACTIONS[filtre] is not None:
        conditions.append(JournalAudit.action.in_(ACTIONS[filtre]))
    total = db.scalar(select(func.count()).select_from(JournalAudit).where(*conditions)) or 0
    # Jointure externe : le compte VISÉ (entite_id), quand il existe
    lignes = db.execute(
        select(JournalAudit, Utilisateur.email, Utilisateur.nom_complet)
        .outerjoin(
            Utilisateur,
            (JournalAudit.entite == "utilisateurs") & (Utilisateur.id == JournalAudit.entite_id),
        )
        .where(*conditions)
        .order_by(JournalAudit.cree_le.desc(), JournalAudit.id.desc())
        .limit(taille)
        .offset((page - 1) * taille)
    ).all()
    return [
        {
            "id": ligne.id,
            "action": ligne.action,
            "cree_le": ligne.cree_le,
            "adresse_ip": str(ligne.adresse_ip) if ligne.adresse_ip else None,
            "email": email,
            "nom": nom,
            "details": ligne.apres,
        }
        for ligne, email, nom in lignes
    ], total
