"""Étape 4 : fournisseurs, bons de commande, mouvements de stock, alertes.

Le SQL suit docs/database/schema_reference.sql. Écart, expliqué dans D-022 :
- mouvements_stock.type accepte `annulation_vente` : une commande confirmée puis
  annulée rend au stock ce qui était sorti. Ce n'est pas un « retour client » (la
  marchandise n'a jamais quitté le magasin) : un type à part garde les analyses justes.

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-15
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004"
down_revision: str | None = "0003"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- Fournisseurs et prix d'achat par fournisseur (ERP-02) -----------------------
    op.execute("""
        CREATE TABLE fournisseurs (
            id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            nom                text NOT NULL UNIQUE,
            contact            text,
            telephone          text,
            email              text,
            adresse            text,
            pays               text NOT NULL DEFAULT 'Sénégal',
            delai_moyen_jours  smallint CHECK (delai_moyen_jours >= 0),
            notes              text,
            actif              boolean NOT NULL DEFAULT true,
            cree_le            timestamptz NOT NULL DEFAULT now(),
            modifie_le         timestamptz NOT NULL DEFAULT now()
        );
        CREATE TRIGGER fournisseurs_modifie_le BEFORE UPDATE ON fournisseurs
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

        CREATE TABLE produits_fournisseurs (
            produit_id             bigint NOT NULL REFERENCES produits (id),
            fournisseur_id         bigint NOT NULL REFERENCES fournisseurs (id),
            reference_fournisseur  text,
            prix_achat             numeric(14, 2) NOT NULL CHECK (prix_achat >= 0),
            delai_jours            smallint CHECK (delai_jours >= 0),
            fournisseur_principal  boolean NOT NULL DEFAULT false,
            PRIMARY KEY (produit_id, fournisseur_id)
        );
        CREATE UNIQUE INDEX produits_fournisseurs_principal_unique
            ON produits_fournisseurs (produit_id) WHERE fournisseur_principal;
    """)

    # --- Bons de commande fournisseur (ERP-03) ------------------------------------------
    op.execute("""
        CREATE TABLE bons_commande_fournisseur (
            id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            numero                 text NOT NULL UNIQUE,
            fournisseur_id         bigint NOT NULL REFERENCES fournisseurs (id),
            statut                 text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'envoye', 'partiellement_recu', 'recu', 'annule')),
            date_commande          date,
            date_livraison_prevue  date,
            total_ht               numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_ht >= 0),
            auteur_id              bigint NOT NULL REFERENCES utilisateurs (id),
            notes                  text,
            cree_le                timestamptz NOT NULL DEFAULT now(),
            modifie_le             timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX bons_commande_fournisseur_idx ON bons_commande_fournisseur (fournisseur_id, statut);
        CREATE TRIGGER bons_commande_modifie_le BEFORE UPDATE ON bons_commande_fournisseur
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

        CREATE TABLE lignes_bon_commande (
            id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            bon_commande_id      bigint NOT NULL REFERENCES bons_commande_fournisseur (id) ON DELETE CASCADE,
            produit_id           bigint NOT NULL REFERENCES produits (id),
            quantite_commandee   integer NOT NULL CHECK (quantite_commandee > 0),
            quantite_recue       integer NOT NULL DEFAULT 0 CHECK (quantite_recue >= 0),
            prix_achat_unitaire  numeric(14, 2) NOT NULL CHECK (prix_achat_unitaire >= 0),
            CONSTRAINT lignes_bc_pas_de_surplus CHECK (quantite_recue <= quantite_commandee),
            UNIQUE (bon_commande_id, produit_id)
        );
    """)  # noqa: E501

    # --- Mouvements de stock : ils font foi (D-010, ERP-05, ANA-06) ------------------
    op.execute("""
        CREATE TABLE mouvements_stock (
            id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            produit_id             bigint NOT NULL REFERENCES produits (id),
            type                   text NOT NULL CHECK (type IN ('entree_achat', 'sortie_vente', 'annulation_vente', 'retour_client', 'retour_fournisseur', 'ajustement', 'stock_initial')),
            quantite               integer NOT NULL CHECK (quantite <> 0),
            stock_apres            integer NOT NULL CHECK (stock_apres >= 0),
            cout_unitaire          numeric(14, 2) CHECK (cout_unitaire >= 0),
            motif                  text NOT NULL CHECK (length(trim(motif)) >= 3),
            auteur_id              bigint REFERENCES utilisateurs (id),
            ligne_commande_id      bigint REFERENCES lignes_commande (id),
            ligne_bon_commande_id  bigint REFERENCES lignes_bon_commande (id),
            cree_le                timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT mouvements_sens_coherent CHECK (
                (type IN ('entree_achat', 'annulation_vente', 'retour_client', 'stock_initial') AND quantite > 0)
                OR (type IN ('sortie_vente', 'retour_fournisseur') AND quantite < 0)
                OR type = 'ajustement'
            ),
            CONSTRAINT mouvements_vente_liee CHECK (type NOT IN ('sortie_vente', 'annulation_vente') OR ligne_commande_id IS NOT NULL),
            CONSTRAINT mouvements_achat_lie CHECK (type <> 'entree_achat' OR ligne_bon_commande_id IS NOT NULL)
        );
        CREATE INDEX mouvements_produit_date_idx ON mouvements_stock (produit_id, cree_le);
        CREATE INDEX mouvements_ligne_commande_idx ON mouvements_stock (ligne_commande_id) WHERE ligne_commande_id IS NOT NULL;
        CREATE TRIGGER mouvements_ajout_seul BEFORE UPDATE OR DELETE ON mouvements_stock
            FOR EACH ROW EXECUTE FUNCTION interdire_modification();
    """)  # noqa: E501

    # --- Vues : alertes (ERP-10) et contrôle de cohérence (D-010) --------------------
    op.execute("""
        CREATE VIEW v_alertes_stock AS
            SELECT p.id, p.reference, p.nom, p.stock_actuel, p.seuil_alerte,
                   CASE WHEN p.stock_actuel = 0 THEN 'rupture' ELSE 'stock_bas' END AS niveau
            FROM produits p
            WHERE p.actif AND p.stock_actuel <= p.seuil_alerte;

        -- Doit TOUJOURS être vide : la copie stock_actuel = la somme des mouvements
        CREATE VIEW v_controle_stock AS
            SELECT p.id, p.reference, p.stock_actuel, coalesce(sum(m.quantite), 0) AS stock_calcule
            FROM produits p LEFT JOIN mouvements_stock m ON m.produit_id = p.id
            GROUP BY p.id
            HAVING p.stock_actuel <> coalesce(sum(m.quantite), 0);
    """)


def downgrade() -> None:
    op.execute("""
        DROP VIEW v_controle_stock, v_alertes_stock;
        DROP TABLE mouvements_stock, lignes_bon_commande, bons_commande_fournisseur,
                   produits_fournisseurs, fournisseurs;
    """)
