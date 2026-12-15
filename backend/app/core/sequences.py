"""Numéros de documents continus et sans trou : CMD-2026-000001, FAC-2026-000001...

Pourquoi pas l'id de la table ? Une séquence PostgreSQL « saute » des numéros quand
une transaction est annulée (l'id 41 consommé puis abandonné ne revient jamais).
Pour une facture, un trou dans la numérotation est une anomalie comptable.

Ici, un seul ordre SQL incrémente le compteur et renvoie la nouvelle valeur :

    INSERT ... ON CONFLICT DO UPDATE SET dernier_numero = dernier_numero + 1 RETURNING

PostgreSQL verrouille la ligne du compteur jusqu'à la fin de la transaction : deux
commandes simultanées attendent leur tour et n'obtiennent jamais le même numéro. Si
la transaction est annulée, l'incrément l'est aussi : pas de trou.
"""

from datetime import datetime
from zoneinfo import ZoneInfo

from sqlalchemy import text
from sqlalchemy.orm import Session

PREFIXES = {
    "commande": "CMD",
    "facture": "FAC",
    "devis": "DEV",
    "bon_commande": "BC",
    "intervention": "INT",
}
DAKAR = ZoneInfo("Africa/Dakar")


def prochain_numero(db: Session, type_document: str, maintenant: datetime | None = None) -> str:
    annee = (maintenant or datetime.now(DAKAR)).astimezone(DAKAR).year
    numero = db.execute(
        text("""
            INSERT INTO sequences_documents (type_document, annee, dernier_numero)
            VALUES (:type, :annee, 1)
            ON CONFLICT (type_document, annee)
            DO UPDATE SET dernier_numero = sequences_documents.dernier_numero + 1
            RETURNING dernier_numero
        """),
        {"type": type_document, "annee": annee},
    ).scalar_one()
    return f"{PREFIXES[type_document]}-{annee}-{numero:06d}"
