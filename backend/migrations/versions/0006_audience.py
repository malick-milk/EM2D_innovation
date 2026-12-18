"""Mesure d'audience de la boutique, sans cookie ni donnée personnelle (D-029).

Une ligne = un événement : une page vue, un ajout au panier ou une commande passée.
On n'enregistre ni adresse IP, ni identifiant de compte, ni cookie :
- `visiteur` est une empreinte (SHA-256 tronquée) de l'adresse IP et du navigateur,
  mélangés à un « sel » aléatoire qui change chaque jour et n'est gardé que 48 h
  dans Redis. Le même visiteur garde la même empreinte toute la journée (on peut
  compter les visiteurs uniques et suivre l'entonnoir), mais le lendemain il en a
  une autre, et l'ancienne ne peut plus être recalculée : impossible de suivre une
  personne dans le temps, ni de retrouver son adresse IP.
- `chemin` est normalisé : le lien de suivi d'une commande (/suivi/<jeton>) est
  un secret, il est enregistré « /suivi » sans le jeton.

Les lignes sont purgées après 13 mois (sauvegarde/purger.sh).

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-18
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0006"
down_revision: str | None = "0005"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("""
        CREATE TABLE visites (
            id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            cree_le       timestamptz NOT NULL DEFAULT now(),
            evenement     text NOT NULL DEFAULT 'vue'
                              CHECK (evenement IN ('vue', 'ajout_panier', 'commande')),
            visiteur      char(16) NOT NULL,
            chemin        text NOT NULL,
            type_page     text NOT NULL CHECK (type_page IN
                              ('accueil', 'liste', 'produit', 'panier', 'commande',
                               'confirmation', 'compte', 'autre')),
            -- ON DELETE SET NULL : supprimer un produit ne fait pas disparaître son trafic
            produit_id    bigint REFERENCES produits (id) ON DELETE SET NULL,
            categorie     text,
            recherche     text CHECK (char_length(recherche) <= 100),
            resultats     integer CHECK (resultats >= 0),
            source        text NOT NULL CHECK (source IN
                              ('direct', 'moteur', 'reseau_social', 'site', 'campagne', 'interne')),
            referent      text,  -- domaine seul (google.com), jamais l'adresse complète
            campagne      text,  -- utm_campaign
            appareil      text NOT NULL CHECK (appareil IN ('mobile', 'tablette', 'ordinateur'))
        );
        -- Toutes les questions du tableau de bord commencent par « sur cette période » ;
        -- BRIN : index minuscule, idéal pour une table où l'on n'ajoute qu'à la fin,
        -- dans l'ordre chronologique.
        CREATE INDEX visites_cree_le_brin ON visites USING brin (cree_le);
        CREATE INDEX visites_produit_idx ON visites (produit_id) WHERE produit_id IS NOT NULL;
    """)


def downgrade() -> None:
    op.execute("DROP TABLE visites")
