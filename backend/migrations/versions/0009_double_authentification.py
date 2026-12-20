"""Double authentification pour l'équipe : code à 6 chiffres + codes de secours (D-034).

Un mot de passe volé (hameçonnage, réutilisé sur un site piraté, regardé
par-dessus l'épaule) ne suffit plus pour entrer dans le back-office : il faut
aussi le code affiché par une application d'authentification sur le téléphone.

- utilisateurs.totp_secret      : secret partagé avec le téléphone, CHIFFRÉ
- utilisateurs.totp_active_le   : NULL tant que l'activation n'est pas confirmée
- utilisateurs.totp_dernier_pas : pas (tranche de 30 s) du dernier code accepté,
                                  pour qu'un code ne serve qu'une fois
- codes_secours                 : 10 codes à usage unique, en empreinte SHA-256

Revision ID: 0009
Revises: 0008
Create Date: 2026-12-20
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0009"
down_revision: str | None = "0008"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("""
        ALTER TABLE utilisateurs
            ADD COLUMN totp_secret      text,
            ADD COLUMN totp_active_le   timestamptz,
            ADD COLUMN totp_dernier_pas bigint,
            -- activée => un secret existe (l'inverse est faux : préparation en cours)
            ADD CONSTRAINT utilisateurs_totp_ck
                CHECK (totp_active_le IS NULL OR totp_secret IS NOT NULL);

        CREATE TABLE codes_secours (
            id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            utilisateur_id  bigint NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
            empreinte       text NOT NULL CHECK (empreinte ~ '^[0-9a-f]{64}$'),
            cree_le         timestamptz NOT NULL DEFAULT now(),
            utilise_le      timestamptz,
            UNIQUE (utilisateur_id, empreinte)
        );

        -- Activer ou réinitialiser la double authentification ferme des sessions
        ALTER TABLE sessions_connexion DROP CONSTRAINT sessions_connexion_motif_check;
        ALTER TABLE sessions_connexion ADD CONSTRAINT sessions_connexion_motif_check
            CHECK (motif IN ('deconnexion', 'deconnexion_partout', 'reutilisation',
                             'desactivation', 'double_auth'));
    """)


def downgrade() -> None:
    op.execute("""
        UPDATE sessions_connexion SET motif = 'desactivation' WHERE motif = 'double_auth';
        ALTER TABLE sessions_connexion DROP CONSTRAINT sessions_connexion_motif_check;
        ALTER TABLE sessions_connexion ADD CONSTRAINT sessions_connexion_motif_check
            CHECK (motif IN ('deconnexion', 'deconnexion_partout', 'reutilisation',
                             'desactivation'));
        DROP TABLE codes_secours;
        ALTER TABLE utilisateurs
            DROP CONSTRAINT utilisateurs_totp_ck,
            DROP COLUMN totp_dernier_pas,
            DROP COLUMN totp_active_le,
            DROP COLUMN totp_secret;
    """)
