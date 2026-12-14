"""Étape 1 : sécurité, catalogue et formulaire de contact.

Écrite à la main plutôt que générée par `alembic revision --autogenerate` :
l'autogénération ne connaît ni les déclencheurs, ni les index sur expression
(recherche plein texte), ni les données de départ. Le SQL suit
docs/database/schema_reference.sql.

Revision ID: 0001
Revises:
Create Date: 2026-12-14
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0001"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # --- Fonctions communes (réutilisées par les déclencheurs des étapes suivantes)
    op.execute("""
        CREATE FUNCTION maj_modifie_le() RETURNS trigger AS $$
        BEGIN
            NEW.modifie_le := now();
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
    """)
    op.execute("""
        CREATE FUNCTION interdire_modification() RETURNS trigger AS $$
        BEGIN
            RAISE EXCEPTION 'La table % est en ajout seul : on corrige par une nouvelle ligne, on ne modifie pas l''historique', TG_TABLE_NAME;
        END;
        $$ LANGUAGE plpgsql;
    """)  # noqa: E501

    # --- Sécurité ------------------------------------------------------------------
    op.execute("""
        CREATE TABLE roles (
            id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            code     text NOT NULL UNIQUE CHECK (code IN ('administrateur', 'gestionnaire', 'commercial', 'comptable', 'client')),
            libelle  text NOT NULL
        );
    """)  # noqa: E501
    op.execute("""
        CREATE TABLE utilisateurs (
            id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            email               text NOT NULL,
            mot_de_passe_hash   text NOT NULL,
            nom_complet         text NOT NULL,
            role_id             bigint NOT NULL REFERENCES roles (id),
            actif               boolean NOT NULL DEFAULT true,
            derniere_connexion  timestamptz,
            cree_le             timestamptz NOT NULL DEFAULT now(),
            modifie_le          timestamptz NOT NULL DEFAULT now()
        );
        CREATE UNIQUE INDEX utilisateurs_email_unique ON utilisateurs (lower(email));
        CREATE TRIGGER utilisateurs_modifie_le BEFORE UPDATE ON utilisateurs
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();
    """)
    op.execute("""
        CREATE TABLE journal_audit (
            id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            utilisateur_id  bigint REFERENCES utilisateurs (id),
            acteur          text NOT NULL DEFAULT 'humain' CHECK (acteur IN ('humain', 'systeme', 'agent_ia')),
            action          text NOT NULL,
            entite          text NOT NULL,
            entite_id       bigint,
            avant           jsonb,
            apres           jsonb,
            adresse_ip      inet,
            cree_le         timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX journal_audit_entite_idx ON journal_audit (entite, entite_id);
        CREATE INDEX journal_audit_date_idx ON journal_audit (cree_le);
        CREATE TRIGGER journal_audit_ajout_seul BEFORE UPDATE OR DELETE ON journal_audit
            FOR EACH ROW EXECUTE FUNCTION interdire_modification();
    """)  # noqa: E501

    # --- Recherche en français, sans tenir compte des accents ---------------------
    # Un client tape « cable » ou « ecran » : il doit trouver « Câble » et « Écran ».
    # On copie la configuration « french » (racines : routeurs -> routeur) et on lui
    # ajoute d'abord le filtre unaccent (câble -> cable).
    op.execute("""
        CREATE EXTENSION IF NOT EXISTS unaccent;
        CREATE TEXT SEARCH CONFIGURATION francais_sans_accents (COPY = french);
        ALTER TEXT SEARCH CONFIGURATION francais_sans_accents
            ALTER MAPPING FOR hword, hword_part, word WITH unaccent, french_stem;
    """)

    # --- Catalogue -----------------------------------------------------------------
    op.execute("""
        CREATE TABLE categories (
            id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            nom        text NOT NULL,
            slug       text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
            parent_id  bigint REFERENCES categories (id),
            ordre      smallint NOT NULL DEFAULT 0,
            actif      boolean NOT NULL DEFAULT true,
            CONSTRAINT categories_pas_son_propre_parent CHECK (parent_id <> id)
        );
    """)
    # taux_tva : 0 par défaut, pas de TVA pour le moment (D-015)
    op.execute("""
        CREATE TABLE produits (
            id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            reference       text NOT NULL UNIQUE CHECK (reference ~ '^[A-Z]{3}-[0-9]{4,}$'),
            nom             text NOT NULL,
            slug            text NOT NULL UNIQUE,
            description     text,
            categorie_id    bigint NOT NULL REFERENCES categories (id),
            marque          text,
            prix_achat_ref  numeric(14, 2) NOT NULL DEFAULT 0 CHECK (prix_achat_ref >= 0),
            prix_vente_ht   numeric(14, 2) NOT NULL CHECK (prix_vente_ht >= 0),
            taux_tva        numeric(5, 2) NOT NULL DEFAULT 0 CHECK (taux_tva BETWEEN 0 AND 100),
            stock_actuel    integer NOT NULL DEFAULT 0 CHECK (stock_actuel >= 0),
            seuil_alerte    integer NOT NULL DEFAULT 5 CHECK (seuil_alerte >= 0),
            suivi_numero_serie boolean NOT NULL DEFAULT false,
            publie          boolean NOT NULL DEFAULT false,
            actif           boolean NOT NULL DEFAULT true,
            cree_le         timestamptz NOT NULL DEFAULT now(),
            modifie_le      timestamptz NOT NULL DEFAULT now()
        );
        CREATE INDEX produits_categorie_idx ON produits (categorie_id) WHERE actif;
        CREATE INDEX produits_recherche_idx ON produits USING gin (
            to_tsvector('francais_sans_accents', nom || ' ' || coalesce(marque, '') || ' ' || coalesce(description, ''))
        );
        CREATE TRIGGER produits_modifie_le BEFORE UPDATE ON produits
            FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();
    """)  # noqa: E501
    op.execute("""
        CREATE TABLE images_produits (
            id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            produit_id        bigint NOT NULL REFERENCES produits (id) ON DELETE CASCADE,
            chemin            text NOT NULL,
            texte_alternatif  text NOT NULL,
            ordre             smallint NOT NULL DEFAULT 0
        );
        CREATE INDEX images_produits_produit_idx ON images_produits (produit_id, ordre);
    """)

    # --- Contact -------------------------------------------------------------------
    op.execute("""
        CREATE TABLE demandes_contact (
            id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
            nom                 text NOT NULL,
            email               text,
            telephone           text,
            sujet               text NOT NULL CHECK (sujet IN ('produit', 'commande', 'entreprise', 'autre')),
            message             text NOT NULL CHECK (length(message) BETWEEN 10 AND 5000),
            consentement        boolean NOT NULL,
            statut              text NOT NULL DEFAULT 'nouvelle' CHECK (statut IN ('nouvelle', 'traitee', 'archivee')),
            traitee_par_id      bigint REFERENCES utilisateurs (id),
            traitee_le          timestamptz,
            cree_le             timestamptz NOT NULL DEFAULT now(),
            CONSTRAINT demandes_contact_moyen CHECK (email IS NOT NULL OR telephone IS NOT NULL),
            CONSTRAINT demandes_contact_consentement CHECK (consentement)
        );
        CREATE INDEX demandes_contact_nouvelles_idx ON demandes_contact (cree_le)
            WHERE statut = 'nouvelle';
    """)  # noqa: E501

    # --- Données de départ -----------------------------------------------------------
    op.execute("""
        INSERT INTO roles (code, libelle) VALUES
            ('administrateur', 'Administrateur'),
            ('gestionnaire', 'Gestionnaire'),
            ('comptable', 'Comptable'),
            ('client', 'Client');
    """)
    # Catégories de départ (ECO-02) et quelques sous-catégories
    op.execute("""
        INSERT INTO categories (nom, slug, ordre) VALUES
            ('Informatique', 'informatique', 1),
            ('Réseaux', 'reseaux', 2),
            ('Bureautique', 'bureautique', 3),
            ('Agriculture', 'agriculture', 4);
        INSERT INTO categories (nom, slug, parent_id, ordre)
        SELECT s.nom, s.slug, c.id, s.ordre
        FROM (VALUES
            ('Ordinateurs portables', 'ordinateurs-portables', 'informatique', 1),
            ('Stockage', 'stockage', 'informatique', 2),
            ('Accessoires', 'accessoires', 'informatique', 3),
            ('Routeurs', 'routeurs', 'reseaux', 1),
            ('Switchs', 'switchs', 'reseaux', 2),
            ('Wi-Fi', 'wi-fi', 'reseaux', 3),
            ('Imprimantes', 'imprimantes', 'bureautique', 1),
            ('Onduleurs', 'onduleurs', 'bureautique', 2),
            ('Irrigation', 'irrigation', 'agriculture', 1),
            ('Capteurs', 'capteurs', 'agriculture', 2)
        ) AS s (nom, slug, parent, ordre)
        JOIN categories c ON c.slug = s.parent;
    """)


def downgrade() -> None:
    op.execute("""
        DROP TABLE demandes_contact, images_produits, produits, categories,
                   journal_audit, utilisateurs, roles;
        DROP TEXT SEARCH CONFIGURATION francais_sans_accents;
        DROP FUNCTION interdire_modification();
        DROP FUNCTION maj_modifie_le();
    """)
