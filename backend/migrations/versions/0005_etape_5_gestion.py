"""Étape 5 : devis, dépenses, revenus divers, vues financières.

Le SQL suit docs/database/schema_reference.sql. Écarts, expliqués dans D-024 :
- lignes_devis.produit_id est OBLIGATOIRE en V1 : un devis accepté devient une
  commande, et une ligne de commande vend toujours un produit. Les lignes de service
  (service_id) et les lignes libres arriveront avec la table services (V2).
- categories_depenses.charge : un achat de marchandises sort de la trésorerie mais
  n'est pas une charge du résultat (son coût y entre déjà par le coût des ventes).
- depenses.modifie_le : une dépense se corrige (journal d'audit), elle ne se réécrit
  pas en silence.
- commandes.livree_le : date de livraison, point de départ de l'âge d'une créance.

Revision ID: 0005
Revises: 0004
Create Date: 2026-12-16
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0005"
down_revision: str | None = "0004"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- Devis (ECO-09, ERP-11) ------------------------------------------------------
    op.execute("""
        CREATE TABLE devis (
            id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            numero           text NOT NULL UNIQUE,
            client_id        bigint NOT NULL REFERENCES clients (id),
            commercial_id    bigint REFERENCES utilisateurs (id),
            statut           text NOT NULL DEFAULT 'brouillon' CHECK (statut IN ('brouillon', 'envoye', 'accepte', 'refuse', 'expire')),
            valide_jusqu_au  date NOT NULL,
            sous_total_ht    numeric(14, 2) NOT NULL DEFAULT 0 CHECK (sous_total_ht >= 0),
            total_tva        numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_tva >= 0),
            total_ttc        numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_ttc >= 0),
            notes            text,
            cree_le          timestamptz NOT NULL DEFAULT now(),
            modifie_le       timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT devis_total_coherent CHECK (total_ttc = sous_total_ht + total_tva)
        );
        CREATE INDEX devis_client_idx ON devis (client_id);
        CREATE INDEX devis_statut_idx ON devis (statut, valide_jusqu_au);
        CREATE TRIGGER devis_modifie_le BEFORE UPDATE ON devis
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

        CREATE TABLE lignes_devis (
            id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            devis_id          bigint NOT NULL REFERENCES devis (id) ON DELETE CASCADE,
            produit_id        bigint NOT NULL REFERENCES produits (id),
            libelle           text NOT NULL,
            quantite          numeric(10, 2) NOT NULL CHECK (quantite > 0),
            prix_unitaire_ht  numeric(14, 2) NOT NULL CHECK (prix_unitaire_ht >= 0),
            remise_pct        numeric(5, 2) NOT NULL DEFAULT 0 CHECK (remise_pct BETWEEN 0 AND 100),
            taux_tva          numeric(5, 2) NOT NULL CHECK (taux_tva BETWEEN 0 AND 100),
            total_ht          numeric(14, 2) NOT NULL CHECK (total_ht >= 0),
            CONSTRAINT lignes_devis_quantite_entiere CHECK (quantite = trunc(quantite)),
            UNIQUE (devis_id, produit_id)
        );

        -- Un devis accepté devient UNE commande, jamais deux (UNIQUE)
        ALTER TABLE commandes ADD COLUMN devis_id bigint UNIQUE REFERENCES devis (id);
        ALTER TABLE commandes ADD COLUMN livree_le timestamptz;
        ALTER TABLE commandes ADD CONSTRAINT commandes_livree_datee
            CHECK (statut <> 'livree' OR livree_le IS NOT NULL) NOT VALID;
    """)  # noqa: E501

    # Commandes déjà livrées : la date vient du journal d'audit (changement de statut),
    # à défaut de la dernière modification. Puis la contrainte est validée.
    op.execute("""
        UPDATE commandes c
        SET livree_le = coalesce(
            (SELECT max(j.cree_le) FROM journal_audit j
             WHERE j.entite = 'commandes' AND j.entite_id = c.id
               AND j.action = 'commande.statut_modifie' AND j.apres ->> 'statut' = 'livree'),
            c.modifie_le)
        WHERE c.statut = 'livree';
        ALTER TABLE commandes VALIDATE CONSTRAINT commandes_livree_datee;
    """)

    # --- Dépenses (ERP-06) et revenus divers (ERP-07) -------------------------------
    op.execute("""
        CREATE TABLE categories_depenses (
            id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            nom     text NOT NULL UNIQUE,
            charge  boolean NOT NULL DEFAULT true
        );
        INSERT INTO categories_depenses (nom, charge) VALUES
            ('Achats de marchandises', false),
            ('Loyer', true),
            ('Électricité et eau', true),
            ('Téléphone et internet', true),
            ('Transport et livraison', true),
            ('Salaires et prestataires', true),
            ('Fournitures et petit matériel', true),
            ('Publicité et marketing', true),
            ('Frais bancaires et mobile money', true),
            ('Impôts et taxes', true),
            ('Autre', true);

        CREATE TABLE depenses (
            id                   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            categorie_id         bigint NOT NULL REFERENCES categories_depenses (id),
            libelle              text NOT NULL CHECK (length(trim(libelle)) >= 3),
            montant              numeric(14, 2) NOT NULL CHECK (montant > 0),
            date_depense         date NOT NULL,
            fournisseur_id       bigint REFERENCES fournisseurs (id),
            bon_commande_id      bigint REFERENCES bons_commande_fournisseur (id),
            moyen_paiement       text CHECK (moyen_paiement IN ('especes', 'wave', 'orange_money', 'carte', 'virement', 'cheque')),
            piece_justificative  text,
            auteur_id            bigint NOT NULL REFERENCES utilisateurs (id),
            cree_le              timestamptz NOT NULL DEFAULT now(),
            modifie_le           timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX depenses_date_idx ON depenses (date_depense);
        CREATE TRIGGER depenses_modifie_le BEFORE UPDATE ON depenses
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

        CREATE TABLE revenus_divers (
            id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            libelle      text NOT NULL CHECK (length(trim(libelle)) >= 3),
            nature       text NOT NULL CHECK (nature IN ('subvention', 'apport', 'exceptionnel', 'autre')),
            montant      numeric(14, 2) NOT NULL CHECK (montant > 0),
            date_revenu  date NOT NULL,
            auteur_id    bigint NOT NULL REFERENCES utilisateurs (id),
            cree_le      timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX revenus_divers_date_idx ON revenus_divers (date_revenu);
    """)  # noqa: E501

    # --- Vues financières -------------------------------------------------------------
    # Les dates sont ramenées à l'heure de Dakar : une vente payée à 23 h 30 le 31
    # compte pour le 31, pas pour le 1er du mois suivant (UTC).
    op.execute("""
        CREATE VIEW v_revenus AS
            SELECT (p.recu_le AT TIME ZONE 'Africa/Dakar')::date AS date_revenu,
                   'vente' AS origine, c.numero AS reference, p.montant
            FROM paiements p JOIN commandes c ON c.id = p.commande_id
            WHERE p.statut = 'reussi'
            UNION ALL
            SELECT r.date_revenu, r.nature, r.libelle, r.montant
            FROM revenus_divers r;

        CREATE VIEW v_ventes_mensuelles AS
            SELECT date_trunc('month', c.confirmee_le AT TIME ZONE 'Africa/Dakar')::date AS mois,
                   count(DISTINCT c.id)                                         AS nb_commandes,
                   sum(l.total_ht)                                              AS ca_ht,
                   sum(l.total_ht - l.quantite * coalesce(l.cout_unitaire, 0))  AS marge_brute
            FROM commandes c JOIN lignes_commande l ON l.commande_id = c.id
            WHERE c.confirmee_le IS NOT NULL AND c.statut <> 'annulee'
            GROUP BY 1;

        -- Créances : livré mais pas entièrement payé (ce que les clients nous doivent)
        CREATE VIEW v_creances AS
            SELECT c.id AS commande_id, c.numero, c.client_id, c.total_ttc,
                   coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) AS paye,
                   c.total_ttc - coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) AS reste,
                   c.livree_le
            FROM commandes c LEFT JOIN paiements p ON p.commande_id = c.id
            WHERE c.statut = 'livree'
            GROUP BY c.id
            HAVING c.total_ttc - coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) > 0;
    """)  # noqa: E501


def downgrade() -> None:
    op.execute("""
        DROP VIEW v_creances, v_ventes_mensuelles, v_revenus;
        DROP TABLE revenus_divers, depenses, categories_depenses;
        ALTER TABLE commandes DROP CONSTRAINT commandes_livree_datee;
        ALTER TABLE commandes DROP COLUMN livree_le, DROP COLUMN devis_id;
        DROP TABLE lignes_devis, devis;
    """)
