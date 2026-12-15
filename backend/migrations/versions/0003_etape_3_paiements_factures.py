"""Étape 3 : paiements enregistrés et factures émises à la livraison.

Le SQL suit docs/database/schema_reference.sql. Écarts, expliqués dans D-021 :
- paiements : `enregistre_par_id` (qui a saisi l'encaissement) et `note` ;
- factures : `motif` (obligatoire pour un avoir) et un seul avoir par facture ;
- lignes_commande : figées dès qu'une facture existe (déclencheur), car la facture
  imprime ces lignes et ne doit jamais changer.

Revision ID: 0003
Revises: 0002
Create Date: 2026-12-15
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0003"
down_revision: str | None = "0002"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- Paiements (ECO-05) : plusieurs par commande (acompte + solde) -------------
    op.execute("""
        CREATE TABLE paiements (
            id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            commande_id        bigint NOT NULL REFERENCES commandes (id),
            moyen              text NOT NULL CHECK (moyen IN ('especes_livraison', 'wave', 'orange_money', 'carte', 'virement', 'cheque')),
            montant            numeric(14, 2) NOT NULL CHECK (montant > 0),
            statut             text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'reussi', 'echoue', 'rembourse')),
            reference_externe  text UNIQUE,
            recu_le            timestamptz,
            enregistre_par_id  bigint REFERENCES utilisateurs (id),
            note               text CHECK (length(note) <= 500),
            cree_le            timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT paiements_reussi_date CHECK (statut <> 'reussi' OR recu_le IS NOT NULL)
        );
        CREATE INDEX paiements_commande_idx ON paiements (commande_id);
        CREATE INDEX paiements_date_idx ON paiements (recu_le) WHERE statut = 'reussi';
    """)  # noqa: E501

    # --- Factures et avoirs (ERP-11) : ajout seul -------------------------------------
    op.execute("""
        CREATE TABLE factures (
            id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            numero              text NOT NULL UNIQUE,
            type_facture        text NOT NULL DEFAULT 'facture' CHECK (type_facture IN ('facture', 'avoir')),
            commande_id         bigint NOT NULL REFERENCES commandes (id),
            facture_origine_id  bigint REFERENCES factures (id),
            client_id           bigint NOT NULL REFERENCES clients (id),
            date_emission       date NOT NULL DEFAULT current_date,
            date_echeance       date,
            sous_total_ht       numeric(14, 2) NOT NULL CHECK (sous_total_ht >= 0),
            total_tva           numeric(14, 2) NOT NULL CHECK (total_tva >= 0),
            frais_livraison     numeric(14, 2) NOT NULL DEFAULT 0 CHECK (frais_livraison >= 0),
            total_ttc           numeric(14, 2) NOT NULL CHECK (total_ttc >= 0),
            client_snapshot     jsonb NOT NULL,
            vendeur_snapshot    jsonb NOT NULL,
            motif               text CHECK (length(motif) <= 500),
            emise_par_id        bigint REFERENCES utilisateurs (id),
            cree_le             timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT factures_total_coherent CHECK (total_ttc = sous_total_ht + total_tva + frais_livraison),
            CONSTRAINT factures_avoir_origine CHECK ((type_facture = 'avoir') = (facture_origine_id IS NOT NULL)),
            CONSTRAINT factures_avoir_motif CHECK (type_facture = 'facture' OR motif IS NOT NULL)
        );
        CREATE UNIQUE INDEX factures_une_par_commande ON factures (commande_id) WHERE type_facture = 'facture';
        CREATE UNIQUE INDEX factures_un_avoir_par_facture ON factures (facture_origine_id) WHERE type_facture = 'avoir';
        CREATE INDEX factures_client_idx ON factures (client_id);
        CREATE TRIGGER factures_ajout_seul BEFORE UPDATE OR DELETE ON factures
            FOR EACH ROW EXECUTE FUNCTION interdire_modification();
    """)  # noqa: E501

    # --- Les lignes d'une commande facturée ne bougent plus --------------------------
    # La facture n'a pas ses propres lignes : elle imprime celles de la commande.
    # Ce déclencheur garantit qu'elles restent telles qu'au jour de l'émission.
    op.execute("""
        CREATE FUNCTION figer_lignes_facturees() RETURNS trigger AS $$
        BEGIN
            IF EXISTS (SELECT 1 FROM factures WHERE commande_id = OLD.commande_id) THEN
                RAISE EXCEPTION 'La commande % est facturée : ses lignes ne se modifient plus (émettre un avoir)', OLD.commande_id;
            END IF;
            RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
        END;
        $$ LANGUAGE plpgsql;
        CREATE TRIGGER lignes_commande_figees BEFORE UPDATE OR DELETE ON lignes_commande
            FOR EACH ROW EXECUTE FUNCTION figer_lignes_facturees();
    """)  # noqa: E501


def downgrade() -> None:
    op.execute("""
        DROP TRIGGER lignes_commande_figees ON lignes_commande;
        DROP FUNCTION figer_lignes_facturees();
        DROP TABLE factures, paiements;
    """)
