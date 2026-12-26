"""Fiches des ordinateurs portables pour le guide « Votre portable » (D-039).

Le guide pose cinq questions (état, système, usage, budget, mobilité) et classe les
portables en stock selon le nombre de critères remplis. Le budget se lit dans le
prix du produit ; les quatre autres critères ont besoin de données que la table
produits n'a pas : on les range dans une table à part, liée 1-1 au produit.

Les règles sont posées DANS la base (contraintes CHECK) en plus de Pydantic :
même un INSERT écrit à la main ne peut pas enregistrer un état « occasion » ou un
usage inconnu que le guide ne saurait pas lire.

Revision ID: 0010
Revises: 0009
Create Date: 2026-12-26
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0010"
down_revision: str | None = "0009"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE fiches_portables (
            -- La clé primaire EST la clé étrangère : au plus une fiche par produit.
            -- ON DELETE CASCADE : la fiche n'a pas de sens sans son produit.
            produit_id  bigint PRIMARY KEY REFERENCES produits (id) ON DELETE CASCADE,
            etat        text NOT NULL CHECK (etat IN ('neuf', 'reconditionne')),
            systeme     text NOT NULL CHECK (systeme IN ('pc', 'mac')),
            -- Tableau PostgreSQL : un portable convient souvent à plusieurs usages.
            -- <@ : « est contenu dans » ; cardinality : nombre d'éléments.
            usages      text[] NOT NULL CHECK (
                cardinality(usages) >= 1
                AND usages <@ ARRAY['gaming', 'maison', 'bureau', 'creation', 'donnees']
            ),
            poids_kg    numeric(3, 1) CHECK (poids_kg > 0),
            autonomie_h smallint CHECK (autonomie_h BETWEEN 1 AND 48)
        );
    """)


def downgrade() -> None:
    op.execute("DROP TABLE fiches_portables;")
