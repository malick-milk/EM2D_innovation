"""Étape 2 : fiche client unique, zones de livraison, commandes.

Le SQL suit docs/database/schema_reference.sql. Quatre colonnes de `commandes`
n'y figuraient pas encore (DECISIONS.md, D-018) :
- jeton_suivi : lien de suivi impossible à deviner pour une commande sans compte ;
- nom_livraison, telephone_livraison : la personne que le livreur appelle,
  qui n'est pas forcément le titulaire de la fiche client ;
- passee_par_id : le compte qui a passé la commande (historique de « Mon compte »).

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-14
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002"
down_revision: str | None = "0001"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- Numérotation des documents (CMD-2026-000001, puis FAC-, DEV-...)
    op.execute("""
        CREATE TABLE sequences_documents (
            type_document   text     NOT NULL CHECK (type_document IN ('commande', 'facture', 'devis', 'bon_commande', 'intervention')),
            annee           smallint NOT NULL,
            dernier_numero  integer  NOT NULL DEFAULT 0 CHECK (dernier_numero >= 0),
            PRIMARY KEY (type_document, annee)
        );
    """)  # noqa: E501

    # --- Fiche client unique (ECO-04) : une personne ou une entreprise = une ligne
    op.execute(r"""
        CREATE TABLE clients (
            id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            type_client             text NOT NULL CHECK (type_client IN ('particulier', 'entreprise')),
            nom                     text NOT NULL,
            raison_sociale          text,
            ninea                   text,
            email                   text,
            telephone               text,
            adresse                 text,
            ville                   text,
            secteur                 text,
            consentement_marketing  boolean NOT NULL DEFAULT false,
            consentement_le         timestamptz,
            anonymise_le            timestamptz,
            cree_le                 timestamptz NOT NULL DEFAULT now(),
            modifie_le              timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT clients_contact_obligatoire CHECK (email IS NOT NULL OR telephone IS NOT NULL OR anonymise_le IS NOT NULL),
            CONSTRAINT clients_entreprise_raison_sociale CHECK (type_client = 'particulier' OR raison_sociale IS NOT NULL),
            CONSTRAINT clients_telephone_format CHECK (telephone IS NULL OR telephone ~ '^\+[0-9]{8,15}$')
        );
        CREATE UNIQUE INDEX clients_email_unique ON clients (lower(email)) WHERE email IS NOT NULL;
        CREATE UNIQUE INDEX clients_telephone_unique ON clients (telephone) WHERE telephone IS NOT NULL;
        CREATE INDEX clients_nom_idx ON clients (lower(nom));
        CREATE TRIGGER clients_modifie_le BEFORE UPDATE ON clients
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

        -- Annoncée à l'étape 1 : relie un compte client à sa fiche
        ALTER TABLE utilisateurs ADD COLUMN client_id bigint UNIQUE REFERENCES clients (id);
    """)  # noqa: E501

    # --- Zones et frais de livraison (ECO-07)
    op.execute("""
        CREATE TABLE zones_livraison (
            id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            nom               text NOT NULL UNIQUE,
            frais             numeric(14, 2) NOT NULL CHECK (frais >= 0),
            seuil_gratuite    numeric(14, 2) CHECK (seuil_gratuite >= 0),
            delai_jours       smallint NOT NULL CHECK (delai_jours >= 0),
            actif             boolean NOT NULL DEFAULT true
        );
    """)

    # --- Commandes. devis_id et commercial_id viendront avec leurs tables (étape 5, V2).
    op.execute("""
        CREATE TABLE commandes (
            id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            numero              text NOT NULL UNIQUE,
            jeton_suivi         uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
            client_id           bigint NOT NULL REFERENCES clients (id),
            passee_par_id       bigint REFERENCES utilisateurs (id),
            canal               text NOT NULL CHECK (canal IN ('site', 'interne')),
            statut              text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'confirmee', 'preparee', 'expediee', 'livree', 'annulee')),
            statut_paiement     text NOT NULL DEFAULT 'non_paye' CHECK (statut_paiement IN ('non_paye', 'partiel', 'paye', 'rembourse')),
            sous_total_ht       numeric(14, 2) NOT NULL DEFAULT 0 CHECK (sous_total_ht >= 0),
            total_tva           numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_tva >= 0),
            frais_livraison     numeric(14, 2) NOT NULL DEFAULT 0 CHECK (frais_livraison >= 0),
            total_ttc           numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_ttc >= 0),
            zone_livraison_id   bigint REFERENCES zones_livraison (id),
            nom_livraison       text NOT NULL,
            telephone_livraison text NOT NULL CHECK (telephone_livraison ~ '^\\+[0-9]{8,15}$'),
            adresse_livraison   text,
            notes               text,
            confirmee_le        timestamptz,
            cree_le             timestamptz NOT NULL DEFAULT now(),
            modifie_le          timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT commandes_total_coherent CHECK (total_ttc = sous_total_ht + total_tva + frais_livraison),
            CONSTRAINT commandes_livraison_site CHECK (canal = 'interne' OR zone_livraison_id IS NOT NULL)
        );
        CREATE INDEX commandes_client_idx ON commandes (client_id, cree_le DESC);
        CREATE INDEX commandes_statut_idx ON commandes (statut);
        CREATE INDEX commandes_date_idx ON commandes (confirmee_le);
        CREATE INDEX commandes_passee_par_idx ON commandes (passee_par_id, cree_le DESC);
        CREATE TRIGGER commandes_modifie_le BEFORE UPDATE ON commandes
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();
    """)  # noqa: E501

    # --- Lignes : prix et coût COPIÉS au moment de la commande. Si le prix du
    # produit change demain, la commande d'hier garde son prix (et sa marge exacte).
    # service_id viendra avec le module services (V2).
    op.execute("""
        CREATE TABLE lignes_commande (
            id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            commande_id       bigint NOT NULL REFERENCES commandes (id) ON DELETE CASCADE,
            produit_id        bigint NOT NULL REFERENCES produits (id),
            libelle           text NOT NULL,
            quantite          numeric(10, 2) NOT NULL CHECK (quantite > 0),
            prix_unitaire_ht  numeric(14, 2) NOT NULL CHECK (prix_unitaire_ht >= 0),
            cout_unitaire     numeric(14, 2),
            remise_pct        numeric(5, 2) NOT NULL DEFAULT 0 CHECK (remise_pct BETWEEN 0 AND 100),
            taux_tva          numeric(5, 2) NOT NULL CHECK (taux_tva BETWEEN 0 AND 100),
            total_ht          numeric(14, 2) NOT NULL CHECK (total_ht >= 0),
            CONSTRAINT lignes_commande_produit_quantite_entiere CHECK (quantite = trunc(quantite))
        );
        CREATE INDEX lignes_commande_commande_idx ON lignes_commande (commande_id);
        CREATE INDEX lignes_commande_produit_idx ON lignes_commande (produit_id);
    """)


def downgrade() -> None:
    op.execute("""
        DROP TABLE lignes_commande, commandes, zones_livraison;
        ALTER TABLE utilisateurs DROP COLUMN client_id;
        DROP TABLE clients, sequences_documents;
    """)
