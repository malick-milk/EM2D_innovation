"""Sessions révocables : se déconnecter coupe l'accès tout de suite (D-032).

Jusqu'ici, un jeton JWT restait valable jusqu'à son expiration, quoi qu'il arrive :
le bouton « Se déconnecter » effaçait les cookies du navigateur, mais un jeton
recopié ailleurs (vol, poste partagé) continuait de marcher jusqu'à 7 jours.

Chaque connexion crée maintenant une ligne dans sessions_connexion. Les jetons
portent son identifiant (« sid ») et l'API vérifie la ligne à chaque requête :
- déconnexion          -> la ligne est révoquée, les jetons ne valent plus rien ;
- jeton de renouvellement : à usage unique. Chaque renouvellement en fabrique un
  nouveau (rotation) ; si un ANCIEN revient, quelqu'un l'a copié : la session est
  révoquée (motif « reutilisation ») et l'incident va au journal d'audit.

Revision ID: 0008
Revises: 0007
Create Date: 2026-12-20
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0008"
down_revision: str | None = "0007"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE sessions_connexion (
            id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
            utilisateur_id   bigint NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
            jeton_courant    uuid NOT NULL,
            jeton_precedent  uuid,
            adresse_ip       inet,
            cree_le          timestamptz NOT NULL DEFAULT now(),
            renouvelee_le    timestamptz NOT NULL DEFAULT now(),
            expire_le        timestamptz NOT NULL,
            revoquee_le      timestamptz,
            motif            text CHECK (motif IN (
                                 'deconnexion', 'deconnexion_partout',
                                 'reutilisation', 'desactivation')),
            -- une session révoquée dit toujours pourquoi, une session active jamais
            CONSTRAINT sessions_connexion_motif_ck CHECK ((revoquee_le IS NULL) = (motif IS NULL)),
            CONSTRAINT sessions_connexion_dates_ck CHECK (expire_le > cree_le)
        );
        -- Index partiel : seules les sessions actives sont cherchées par utilisateur
        -- (« déconnecter partout », désactivation d'un compte).
        CREATE INDEX sessions_connexion_actives_idx ON sessions_connexion (utilisateur_id)
            WHERE revoquee_le IS NULL;
        -- La purge (sauvegarde/scripts/purger.sh) supprime par date d'expiration
        CREATE INDEX sessions_connexion_expire_idx ON sessions_connexion (expire_le);
    """)


def downgrade() -> None:
    op.execute("DROP TABLE sessions_connexion;")
