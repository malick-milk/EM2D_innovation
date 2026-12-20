"""Journal d'audit : qui a fait quoi, quand, avec l'état avant/après.

La table est dans `core` parce que tous les modules écrivent dedans, et qu'un
module ne doit pas dépendre d'un autre pour cela (ARCHITECTURE.md §2.3).
Un déclencheur PostgreSQL interdit toute modification ou suppression (ajout seul).
"""

import ipaddress
from datetime import datetime
from typing import Any

from sqlalchemy import BigInteger, DateTime, ForeignKey, Text, func
from sqlalchemy.dialects.postgresql import INET, JSONB
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.core.database import Base


def ip_valide(adresse: str | None) -> str | None:
    """L'adresse si c'en est une, sinon None.

    Les colonnes d'adresse sont de type inet : PostgreSQL refuserait « inconnue »
    (adresse_client sans connexion) ou « testclient » (client de test de FastAPI).
    """
    try:
        return str(ipaddress.ip_address(adresse.strip())) if adresse else None
    except ValueError:
        return None


class JournalAudit(Base):
    __tablename__ = "journal_audit"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    # NULL = action du système ou d'un agent IA
    utilisateur_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    acteur: Mapped[str] = mapped_column(Text, default="humain")
    action: Mapped[str] = mapped_column(Text)  # ex. 'produit.modifie'
    entite: Mapped[str] = mapped_column(Text)  # ex. 'produits'
    entite_id: Mapped[int | None] = mapped_column(BigInteger)
    avant: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    apres: Mapped[dict[str, Any] | None] = mapped_column(JSONB)
    adresse_ip: Mapped[str | None] = mapped_column(INET)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


def journaliser(
    db: Session,
    *,  # tous les arguments suivants doivent être nommés : journaliser(db, action=...)
    action: str,
    entite: str,
    entite_id: int | None = None,
    avant: dict[str, Any] | None = None,
    apres: dict[str, Any] | None = None,
    utilisateur_id: int | None = None,
    adresse_ip: str | None = None,
    acteur: str = "humain",
) -> None:
    """Ajoute une ligne au journal, dans la même transaction que l'action.

    Si l'action échoue (rollback), la ligne du journal disparaît avec elle :
    le journal ne raconte que ce qui s'est vraiment passé.
    """
    db.add(
        JournalAudit(
            utilisateur_id=utilisateur_id,
            acteur=acteur,
            action=action,
            entite=entite,
            entite_id=entite_id,
            avant=avant,
            apres=apres,
            adresse_ip=ip_valide(adresse_ip),
        )
    )
