-- =============================================================================
-- EM2D Innovation : schéma de référence de la base de données (PostgreSQL 17)
-- =============================================================================
--
-- Ce fichier est la traduction exécutable de docs/DATABASE.md.
-- Il sert à VÉRIFIER que le modèle tient debout (types, clés, contraintes).
--
-- Ce n'est PAS lui qui crée la base de l'application : ce rôle revient aux
-- migrations Alembic, écrites module par module (étapes 1 à 5) à partir des
-- modèles SQLAlchemy. Les migrations doivent produire un schéma équivalent.
--
-- Essai dans une base jetable :
--   docker compose exec -T db psql -U em2d -c "CREATE DATABASE em2d_reference"
--   docker compose exec -T db psql -U em2d -d em2d_reference -v ON_ERROR_STOP=1 < docs/database/schema_reference.sql
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- Outils communs
-- -----------------------------------------------------------------------------

-- Met à jour automatiquement la colonne modifie_le à chaque UPDATE.
CREATE FUNCTION maj_modifie_le() RETURNS trigger AS $$
BEGIN
    NEW.modifie_le := now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Interdit toute modification ou suppression (tables « historique », ANA-06).
CREATE FUNCTION interdire_modification() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'La table % est en ajout seul : on corrige par une nouvelle ligne, on ne modifie pas l''historique', TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

-- Numérotation continue des documents (ERP-11) : une ligne par type et par année.
CREATE TABLE sequences_documents (
    type_document   text     NOT NULL CHECK (type_document IN ('commande', 'facture', 'devis', 'bon_commande', 'intervention')),
    annee           smallint NOT NULL,
    dernier_numero  integer  NOT NULL DEFAULT 0 CHECK (dernier_numero >= 0),
    PRIMARY KEY (type_document, annee)
);

-- =============================================================================
-- 1. Utilisateurs et sécurité
-- =============================================================================

CREATE TABLE roles (
    id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code     text NOT NULL UNIQUE CHECK (code IN ('administrateur', 'gestionnaire', 'commercial', 'comptable', 'client')),
    libelle  text NOT NULL
);

-- =============================================================================
-- 2. Clients et CRM
-- =============================================================================

CREATE TABLE clients (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type_client             text NOT NULL CHECK (type_client IN ('particulier', 'entreprise')),
    nom                     text NOT NULL,                 -- personne, ou contact principal de l'entreprise
    raison_sociale          text,                          -- entreprises uniquement
    ninea                   text,                          -- identifiant fiscal sénégalais (entreprises)
    email                   text,
    telephone               text,                          -- format international : +221771234567
    adresse                 text,
    ville                   text,
    secteur                 text,                          -- segmentation (CRM-07)
    consentement_marketing  boolean NOT NULL DEFAULT false, -- protection des données (6.4)
    consentement_le         timestamptz,
    anonymise_le            timestamptz,                   -- droit à l'effacement (6.4)
    cree_le                 timestamptz NOT NULL DEFAULT now(),
    modifie_le              timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT clients_contact_obligatoire CHECK (email IS NOT NULL OR telephone IS NOT NULL OR anonymise_le IS NOT NULL),
    CONSTRAINT clients_entreprise_raison_sociale CHECK (type_client = 'particulier' OR raison_sociale IS NOT NULL),
    CONSTRAINT clients_telephone_format CHECK (telephone IS NULL OR telephone ~ '^\+[0-9]{8,15}$')
);
-- Identité unique (CRM-06) : un même e-mail ou téléphone ne peut appartenir qu'à un client.
-- lower(email) : « Awa@Ex.sn » et « awa@ex.sn » sont le même client.
CREATE UNIQUE INDEX clients_email_unique ON clients (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX clients_telephone_unique ON clients (telephone) WHERE telephone IS NOT NULL;
CREATE INDEX clients_nom_idx ON clients (lower(nom));
CREATE TRIGGER clients_modifie_le BEFORE UPDATE ON clients FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

CREATE TABLE utilisateurs (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email               text NOT NULL,
    mot_de_passe_hash   text NOT NULL,                     -- Argon2, jamais le mot de passe en clair
    nom_complet         text NOT NULL,
    role_id             bigint NOT NULL REFERENCES roles (id),
    client_id           bigint UNIQUE REFERENCES clients (id),  -- rempli pour les comptes clients
    actif               boolean NOT NULL DEFAULT true,
    derniere_connexion  timestamptz,
    cree_le             timestamptz NOT NULL DEFAULT now(),
    modifie_le          timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX utilisateurs_email_unique ON utilisateurs (lower(email));
CREATE TRIGGER utilisateurs_modifie_le BEFORE UPDATE ON utilisateurs FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

-- Journal d'audit des actions sensibles (6.3, IA-03)
CREATE TABLE journal_audit (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    utilisateur_id  bigint REFERENCES utilisateurs (id),   -- NULL = action du système ou d'un agent IA
    acteur          text NOT NULL DEFAULT 'humain' CHECK (acteur IN ('humain', 'systeme', 'agent_ia')),
    action          text NOT NULL,                         -- ex. 'produit.prix_modifie'
    entite          text NOT NULL,                         -- ex. 'produits'
    entite_id       bigint,
    avant           jsonb,
    apres           jsonb,
    adresse_ip      inet,
    cree_le         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX journal_audit_entite_idx ON journal_audit (entite, entite_id);
CREATE INDEX journal_audit_date_idx ON journal_audit (cree_le);
CREATE TRIGGER journal_audit_ajout_seul BEFORE UPDATE OR DELETE ON journal_audit FOR EACH ROW EXECUTE FUNCTION interdire_modification();

-- Formulaire de contact du site (COR-04). V1 : simple boîte de réception.
-- V2 : chaque demande sera convertie en lead (colonne lead_id ajoutée avec le CRM).
CREATE TABLE demandes_contact (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom                 text NOT NULL,
    email               text,
    telephone           text,
    sujet               text NOT NULL CHECK (sujet IN ('produit', 'commande', 'entreprise', 'autre')),
    message             text NOT NULL CHECK (length(message) BETWEEN 10 AND 5000),
    consentement        boolean NOT NULL,                  -- accepte d'être recontacté (6.4)
    statut              text NOT NULL DEFAULT 'nouvelle' CHECK (statut IN ('nouvelle', 'traitee', 'archivee')),
    traitee_par_id      bigint REFERENCES utilisateurs (id),
    traitee_le          timestamptz,
    cree_le             timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT demandes_contact_moyen CHECK (email IS NOT NULL OR telephone IS NOT NULL),
    CONSTRAINT demandes_contact_consentement CHECK (consentement)
);
CREATE INDEX demandes_contact_nouvelles_idx ON demandes_contact (cree_le) WHERE statut = 'nouvelle';

-- Étapes configurables du pipeline commercial (CRM-02)
CREATE TABLE etapes_pipeline (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code        text NOT NULL UNIQUE,
    libelle     text NOT NULL,
    ordre       smallint NOT NULL UNIQUE,
    est_finale  boolean NOT NULL DEFAULT false,
    est_gagnee  boolean NOT NULL DEFAULT false,
    CONSTRAINT etapes_gagnee_est_finale CHECK (NOT est_gagnee OR est_finale)
);

CREATE TABLE leads (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom             text NOT NULL,
    entreprise      text,
    email           text,
    telephone       text,
    source          text NOT NULL CHECK (source IN ('site', 'recommandation', 'reseaux_sociaux', 'salon', 'telephone', 'autre')),
    message         text,
    etape_id        bigint NOT NULL REFERENCES etapes_pipeline (id),
    commercial_id   bigint REFERENCES utilisateurs (id),
    valeur_estimee  numeric(14, 2) CHECK (valeur_estimee >= 0),
    client_id       bigint REFERENCES clients (id),        -- rempli quand le lead devient client
    converti_le     timestamptz,
    cree_le         timestamptz NOT NULL DEFAULT now(),
    modifie_le      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT leads_contact_obligatoire CHECK (email IS NOT NULL OR telephone IS NOT NULL),
    CONSTRAINT leads_conversion_coherente CHECK ((client_id IS NULL) = (converti_le IS NULL))
);
CREATE INDEX leads_etape_idx ON leads (etape_id);
CREATE INDEX leads_commercial_idx ON leads (commercial_id);
CREATE TRIGGER leads_modifie_le BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

-- Historique des échanges (CRM-04) : rattaché à un client OU à un lead
CREATE TABLE interactions (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    type         text NOT NULL CHECK (type IN ('appel', 'email', 'whatsapp', 'sms', 'rendez_vous', 'note')),
    client_id    bigint REFERENCES clients (id),
    lead_id      bigint REFERENCES leads (id),
    auteur_id    bigint REFERENCES utilisateurs (id),
    contenu      text NOT NULL,
    survenue_le  timestamptz NOT NULL DEFAULT now(),
    cree_le      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT interactions_une_cible CHECK (num_nonnulls(client_id, lead_id) = 1)
);
CREATE INDEX interactions_client_idx ON interactions (client_id, survenue_le DESC);
CREATE INDEX interactions_lead_idx ON interactions (lead_id, survenue_le DESC);

-- Relances planifiées (CRM-05)
CREATE TABLE relances (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    client_id       bigint REFERENCES clients (id),
    lead_id         bigint REFERENCES leads (id),
    assignee_id     bigint NOT NULL REFERENCES utilisateurs (id),
    objet           text NOT NULL,
    echeance        timestamptz NOT NULL,
    statut          text NOT NULL DEFAULT 'a_faire' CHECK (statut IN ('a_faire', 'faite', 'annulee')),
    faite_le        timestamptz,
    interaction_id  bigint REFERENCES interactions (id),   -- l'échange qui a réalisé la relance
    cree_le         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT relances_une_cible CHECK (num_nonnulls(client_id, lead_id) = 1),
    CONSTRAINT relances_faite_coherente CHECK ((statut = 'faite') = (faite_le IS NOT NULL))
);
CREATE INDEX relances_a_faire_idx ON relances (assignee_id, echeance) WHERE statut = 'a_faire';

-- =============================================================================
-- 3. Catalogue et fournisseurs
-- =============================================================================

-- Recherche en français sans tenir compte des accents (« cable » trouve « Câble ») : D-017
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE TEXT SEARCH CONFIGURATION francais_sans_accents (COPY = french);
ALTER TEXT SEARCH CONFIGURATION francais_sans_accents
    ALTER MAPPING FOR hword, hword_part, word WITH unaccent, french_stem;

CREATE TABLE categories (
    id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom        text NOT NULL,
    slug       text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),  -- pour l'URL : /boutique/reseaux/routeurs
    parent_id  bigint REFERENCES categories (id),
    ordre      smallint NOT NULL DEFAULT 0,
    actif      boolean NOT NULL DEFAULT true,
    CONSTRAINT categories_pas_son_propre_parent CHECK (parent_id <> id)
);

CREATE TABLE produits (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    reference       text NOT NULL UNIQUE CHECK (reference ~ '^[A-Z]{3}-[0-9]{4,}$'),  -- ex. INF-0001
    nom             text NOT NULL,
    slug            text NOT NULL UNIQUE,
    description     text,
    categorie_id    bigint NOT NULL REFERENCES categories (id),
    marque          text,
    prix_achat_ref  numeric(14, 2) NOT NULL DEFAULT 0 CHECK (prix_achat_ref >= 0),  -- dernier prix d'achat, pour la marge
    prix_vente_ht   numeric(14, 2) NOT NULL CHECK (prix_vente_ht >= 0),
    taux_tva        numeric(5, 2) NOT NULL DEFAULT 0 CHECK (taux_tva BETWEEN 0 AND 100),  -- pas de TVA pour le moment (D-015)
    stock_actuel    integer NOT NULL DEFAULT 0 CHECK (stock_actuel >= 0),  -- jamais négatif
    seuil_alerte    integer NOT NULL DEFAULT 5 CHECK (seuil_alerte >= 0),
    suivi_numero_serie boolean NOT NULL DEFAULT false,     -- [À VALIDER] question 14.1-4
    publie          boolean NOT NULL DEFAULT false,        -- visible sur la boutique
    actif           boolean NOT NULL DEFAULT true,         -- false = archivé (jamais supprimé)
    cree_le         timestamptz NOT NULL DEFAULT now(),
    modifie_le      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX produits_categorie_idx ON produits (categorie_id) WHERE actif;
CREATE INDEX produits_recherche_idx ON produits USING gin (to_tsvector('francais_sans_accents', nom || ' ' || coalesce(marque, '') || ' ' || coalesce(description, '')));
CREATE TRIGGER produits_modifie_le BEFORE UPDATE ON produits FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

CREATE TABLE images_produits (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id        bigint NOT NULL REFERENCES produits (id) ON DELETE CASCADE,
    chemin            text NOT NULL,                       -- fichier stocké, pas l'image elle-même
    texte_alternatif  text NOT NULL,                       -- accessibilité (6.8)
    ordre             smallint NOT NULL DEFAULT 0
);
CREATE INDEX images_produits_produit_idx ON images_produits (produit_id, ordre);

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
CREATE TRIGGER fournisseurs_modifie_le BEFORE UPDATE ON fournisseurs FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

-- Quel fournisseur fournit quel produit, à quel prix (ERP-02). Relation plusieurs-à-plusieurs.
CREATE TABLE produits_fournisseurs (
    produit_id             bigint NOT NULL REFERENCES produits (id),
    fournisseur_id         bigint NOT NULL REFERENCES fournisseurs (id),
    reference_fournisseur  text,
    prix_achat             numeric(14, 2) NOT NULL CHECK (prix_achat >= 0),
    delai_jours            smallint CHECK (delai_jours >= 0),
    fournisseur_principal  boolean NOT NULL DEFAULT false,
    PRIMARY KEY (produit_id, fournisseur_id)
);
-- Au plus un fournisseur principal par produit
CREATE UNIQUE INDEX produits_fournisseurs_principal_unique ON produits_fournisseurs (produit_id) WHERE fournisseur_principal;

-- Services facturables, distincts des produits (ERP-12)
CREATE TABLE services (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code         text NOT NULL UNIQUE CHECK (code ~ '^SRV-[0-9]{4,}$'),
    nom          text NOT NULL,
    description  text,
    domaine      text NOT NULL CHECK (domaine IN ('conseil', 'maintenance', 'reseau', 'agriculture', 'ia')),
    unite        text NOT NULL CHECK (unite IN ('heure', 'jour', 'forfait', 'mois')),
    tarif_ht     numeric(14, 2) NOT NULL CHECK (tarif_ht >= 0),
    taux_tva     numeric(5, 2) NOT NULL DEFAULT 0 CHECK (taux_tva BETWEEN 0 AND 100),
    actif        boolean NOT NULL DEFAULT true
);

-- =============================================================================
-- 4. Achats et stock
-- =============================================================================

CREATE TABLE bons_commande_fournisseur (
    id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero                 text NOT NULL UNIQUE,           -- BC-2026-000001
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
CREATE TRIGGER bons_commande_modifie_le BEFORE UPDATE ON bons_commande_fournisseur FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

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

-- =============================================================================
-- 5. Ventes : devis, commandes, paiements, livraisons, factures
-- =============================================================================

-- Zones et frais de livraison (ECO-06)
CREATE TABLE zones_livraison (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom               text NOT NULL UNIQUE,                -- ex. 'Dakar', 'Thiès', 'Autres régions'
    frais             numeric(14, 2) NOT NULL CHECK (frais >= 0),
    seuil_gratuite    numeric(14, 2) CHECK (seuil_gratuite >= 0),  -- livraison offerte au-delà, ou NULL
    delai_jours       smallint NOT NULL CHECK (delai_jours >= 0),
    actif             boolean NOT NULL DEFAULT true
);

-- Devis (ECO-09, ERP-11, CRM-03)
CREATE TABLE devis (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero           text NOT NULL UNIQUE,                 -- DEV-2026-000001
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
CREATE INDEX devis_statut_idx ON devis (statut, valide_jusqu_au);  -- étape 5 : liste par état
-- « expire » n'est jamais écrit par l'application (étape 5, D-025) : il se CALCULE
-- (brouillon ou envoyé dont la date est passée). La valeur reste permise pour un
-- éventuel archivage par lot.
CREATE TRIGGER devis_modifie_le BEFORE UPDATE ON devis FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

CREATE TABLE lignes_devis (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    devis_id          bigint NOT NULL REFERENCES devis (id) ON DELETE CASCADE,
    -- Étape 5 (D-025) : produit OBLIGATOIRE en V1 (un devis accepté devient une
    -- commande, qui vend toujours un produit) ; service_id et lignes libres en V2.
    produit_id        bigint NOT NULL REFERENCES produits (id),
    service_id        bigint REFERENCES services (id),
    libelle           text NOT NULL,
    quantite          numeric(10, 2) NOT NULL CHECK (quantite > 0),
    prix_unitaire_ht  numeric(14, 2) NOT NULL CHECK (prix_unitaire_ht >= 0),
    remise_pct        numeric(5, 2) NOT NULL DEFAULT 0 CHECK (remise_pct BETWEEN 0 AND 100),
    taux_tva          numeric(5, 2) NOT NULL CHECK (taux_tva BETWEEN 0 AND 100),
    total_ht          numeric(14, 2) NOT NULL CHECK (total_ht >= 0),
    CONSTRAINT lignes_devis_un_article CHECK (num_nonnulls(produit_id, service_id) <= 1),  -- 0 = ligne libre
    CONSTRAINT lignes_devis_quantite_entiere CHECK (quantite = trunc(quantite)),  -- étape 5
    UNIQUE (devis_id, produit_id)                                                  -- étape 5 : une ligne par produit
);

CREATE TABLE commandes (
    id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero              text NOT NULL UNIQUE,              -- CMD-2026-000001
    jeton_suivi         uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),  -- lien de suivi secret (D-018)
    client_id           bigint NOT NULL REFERENCES clients (id),
    passee_par_id       bigint REFERENCES utilisateurs (id),  -- compte qui a passé la commande (D-018)
    canal               text NOT NULL CHECK (canal IN ('site', 'interne')),  -- ERP-04
    statut              text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'confirmee', 'preparee', 'expediee', 'livree', 'annulee')),
    statut_paiement     text NOT NULL DEFAULT 'non_paye' CHECK (statut_paiement IN ('non_paye', 'partiel', 'paye', 'rembourse')),
    sous_total_ht       numeric(14, 2) NOT NULL DEFAULT 0 CHECK (sous_total_ht >= 0),
    total_tva           numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_tva >= 0),
    frais_livraison     numeric(14, 2) NOT NULL DEFAULT 0 CHECK (frais_livraison >= 0),
    total_ttc           numeric(14, 2) NOT NULL DEFAULT 0 CHECK (total_ttc >= 0),
    zone_livraison_id   bigint REFERENCES zones_livraison (id),
    nom_livraison       text NOT NULL,                     -- contact de livraison copié (D-018)
    telephone_livraison text NOT NULL CHECK (telephone_livraison ~ '^\+[0-9]{8,15}$'),
    adresse_livraison   text,
    commercial_id       bigint REFERENCES utilisateurs (id),
    devis_id            bigint UNIQUE REFERENCES devis (id),   -- commande issue d'un devis accepté
    notes               text,
    confirmee_le        timestamptz,                       -- moment où le stock est réservé (ECO-10)
    livree_le           timestamptz,                       -- étape 5 : départ de l'âge d'une créance
    cree_le             timestamptz NOT NULL DEFAULT now(),
    modifie_le          timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT commandes_livree_datee CHECK (statut <> 'livree' OR livree_le IS NOT NULL),  -- étape 5
    CONSTRAINT commandes_total_coherent CHECK (total_ttc = sous_total_ht + total_tva + frais_livraison),
    CONSTRAINT commandes_livraison_site CHECK (canal = 'interne' OR zone_livraison_id IS NOT NULL)
);
CREATE INDEX commandes_client_idx ON commandes (client_id, cree_le DESC);
CREATE INDEX commandes_statut_idx ON commandes (statut);
CREATE INDEX commandes_date_idx ON commandes (confirmee_le);
CREATE TRIGGER commandes_modifie_le BEFORE UPDATE ON commandes FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

-- Une ligne de commande COPIE le libellé et le prix au moment de la vente :
-- si le prix du produit change demain, l'historique ne change pas.
CREATE TABLE lignes_commande (
    id                bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    commande_id       bigint NOT NULL REFERENCES commandes (id) ON DELETE CASCADE,
    produit_id        bigint REFERENCES produits (id),
    service_id        bigint REFERENCES services (id),
    libelle           text NOT NULL,
    quantite          numeric(10, 2) NOT NULL CHECK (quantite > 0),   -- décimal : 1,5 h de service
    prix_unitaire_ht  numeric(14, 2) NOT NULL CHECK (prix_unitaire_ht >= 0),
    cout_unitaire     numeric(14, 2),                      -- prix d'achat au moment de la vente : marge exacte (ERP-08)
    remise_pct        numeric(5, 2) NOT NULL DEFAULT 0 CHECK (remise_pct BETWEEN 0 AND 100),
    taux_tva          numeric(5, 2) NOT NULL CHECK (taux_tva BETWEEN 0 AND 100),
    total_ht          numeric(14, 2) NOT NULL CHECK (total_ht >= 0),
    CONSTRAINT lignes_commande_un_article CHECK (num_nonnulls(produit_id, service_id) = 1),
    CONSTRAINT lignes_commande_produit_quantite_entiere CHECK (produit_id IS NULL OR quantite = trunc(quantite))
);
CREATE INDEX lignes_commande_commande_idx ON lignes_commande (commande_id);
CREATE INDEX lignes_commande_produit_idx ON lignes_commande (produit_id);

CREATE TABLE paiements (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    commande_id        bigint NOT NULL REFERENCES commandes (id),
    moyen              text NOT NULL CHECK (moyen IN ('especes_livraison', 'wave', 'orange_money', 'carte', 'virement', 'cheque')),  -- [À VALIDER] ECO-05
    montant            numeric(14, 2) NOT NULL CHECK (montant > 0),
    statut             text NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'reussi', 'echoue', 'rembourse')),
    reference_externe  text UNIQUE,                        -- identifiant de transaction Wave / Orange Money
    recu_le            timestamptz,
    enregistre_par_id  bigint REFERENCES utilisateurs (id), -- étape 3 : qui a saisi l'encaissement (D-021)
    note               text CHECK (length(note) <= 500),
    cree_le            timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT paiements_reussi_date CHECK (statut <> 'reussi' OR recu_le IS NOT NULL)
);
CREATE INDEX paiements_commande_idx ON paiements (commande_id);
CREATE INDEX paiements_date_idx ON paiements (recu_le) WHERE statut = 'reussi';

CREATE TABLE livraisons (
    id                 bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    commande_id        bigint NOT NULL UNIQUE REFERENCES commandes (id),
    zone_livraison_id  bigint NOT NULL REFERENCES zones_livraison (id),
    statut             text NOT NULL DEFAULT 'a_preparer' CHECK (statut IN ('a_preparer', 'preparee', 'expediee', 'livree', 'echec')),
    livreur            text,
    numero_suivi       text,
    preparee_le        timestamptz,
    expediee_le        timestamptz,
    livree_le          timestamptz,
    commentaire        text
);

CREATE TABLE factures (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero          text NOT NULL UNIQUE,                  -- FAC-2026-000001, sans trou (ERP-11)
    type_facture    text NOT NULL DEFAULT 'facture' CHECK (type_facture IN ('facture', 'avoir')),
    commande_id     bigint NOT NULL REFERENCES commandes (id),
    facture_origine_id bigint REFERENCES factures (id),    -- pour un avoir : la facture annulée
    client_id       bigint NOT NULL REFERENCES clients (id),
    date_emission   date NOT NULL DEFAULT current_date,
    date_echeance   date,
    sous_total_ht   numeric(14, 2) NOT NULL,
    total_tva       numeric(14, 2) NOT NULL,
    frais_livraison numeric(14, 2) NOT NULL DEFAULT 0 CHECK (frais_livraison >= 0),
    total_ttc       numeric(14, 2) NOT NULL,
    -- Copie des informations au moment de l'émission : une facture ne change plus jamais.
    client_snapshot jsonb NOT NULL,
    vendeur_snapshot jsonb NOT NULL,                       -- étape 3 : NINEA, RCCM, adresse du vendeur ce jour-là (D-021)
    motif           text CHECK (length(motif) <= 500),     -- obligatoire pour un avoir
    emise_par_id    bigint REFERENCES utilisateurs (id),
    cree_le         timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT factures_total_coherent CHECK (total_ttc = sous_total_ht + total_tva + frais_livraison),
    CONSTRAINT factures_avoir_origine CHECK ((type_facture = 'avoir') = (facture_origine_id IS NOT NULL)),
    CONSTRAINT factures_avoir_motif CHECK (type_facture = 'facture' OR motif IS NOT NULL)
);
CREATE UNIQUE INDEX factures_une_par_commande ON factures (commande_id) WHERE type_facture = 'facture';
CREATE UNIQUE INDEX factures_un_avoir_par_facture ON factures (facture_origine_id) WHERE type_facture = 'avoir';
CREATE INDEX factures_client_idx ON factures (client_id);
CREATE TRIGGER factures_ajout_seul BEFORE UPDATE OR DELETE ON factures FOR EACH ROW EXECUTE FUNCTION interdire_modification();

-- Étape 3 : la facture imprime les lignes de la commande ; elles se figent à l'émission.
CREATE FUNCTION figer_lignes_facturees() RETURNS trigger AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM factures WHERE commande_id = OLD.commande_id) THEN
        RAISE EXCEPTION 'La commande % est facturée : ses lignes ne se modifient plus (émettre un avoir)', OLD.commande_id;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER lignes_commande_figees BEFORE UPDATE OR DELETE ON lignes_commande FOR EACH ROW EXECUTE FUNCTION figer_lignes_facturees();

-- Interventions de service (phase 2 : maintenance ; phase 3 : réseaux)
CREATE TABLE interventions (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    numero          text NOT NULL UNIQUE,                  -- INT-2026-000001
    client_id       bigint NOT NULL REFERENCES clients (id),
    service_id      bigint NOT NULL REFERENCES services (id),
    technicien_id   bigint REFERENCES utilisateurs (id),
    statut          text NOT NULL DEFAULT 'planifiee' CHECK (statut IN ('planifiee', 'en_cours', 'terminee', 'annulee')),
    planifiee_le    timestamptz NOT NULL,
    debut           timestamptz,
    fin             timestamptz,
    adresse         text,
    compte_rendu    text,
    commande_id     bigint REFERENCES commandes (id),      -- la commande interne qui la facture
    cree_le         timestamptz NOT NULL DEFAULT now(),
    modifie_le      timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT interventions_dates CHECK (fin IS NULL OR debut IS NULL OR fin >= debut)
);
CREATE INDEX interventions_planning_idx ON interventions (technicien_id, planifiee_le);
CREATE TRIGGER interventions_modifie_le BEFORE UPDATE ON interventions FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

-- =============================================================================
-- 6. Mouvements de stock (historique, ajout seul)
-- =============================================================================

-- Chaque variation de stock est une ligne. Le stock d'un produit à une date est
-- la somme de ses mouvements jusqu'à cette date. produits.stock_actuel est une
-- copie de ce total, tenue à jour par le service ERP dans la même transaction.
CREATE TABLE mouvements_stock (
    id                     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    produit_id             bigint NOT NULL REFERENCES produits (id),
    -- annulation_vente (étape 4, D-022) : commande confirmée puis annulée, la marchandise n'est jamais partie
    type                   text NOT NULL CHECK (type IN ('entree_achat', 'sortie_vente', 'annulation_vente', 'retour_client', 'retour_fournisseur', 'ajustement', 'stock_initial')),
    quantite               integer NOT NULL CHECK (quantite <> 0),   -- positive = entrée, négative = sortie
    stock_apres            integer NOT NULL CHECK (stock_apres >= 0),
    cout_unitaire          numeric(14, 2) CHECK (cout_unitaire >= 0),
    motif                  text NOT NULL CHECK (length(trim(motif)) >= 3),  -- obligatoire et parlant (ERP-05)
    auteur_id              bigint REFERENCES utilisateurs (id),       -- NULL = automatique (commande en ligne)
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
-- Annulation d'une commande : retrouver ce qui était sorti pour chaque ligne
CREATE INDEX mouvements_ligne_commande_idx ON mouvements_stock (ligne_commande_id) WHERE ligne_commande_id IS NOT NULL;
CREATE TRIGGER mouvements_ajout_seul BEFORE UPDATE OR DELETE ON mouvements_stock FOR EACH ROW EXECUTE FUNCTION interdire_modification();

-- =============================================================================
-- 7. Dépenses et revenus
-- =============================================================================

CREATE TABLE categories_depenses (
    id   bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nom     text NOT NULL UNIQUE,                          -- loyer, transport, électricité, salaires...
    -- Étape 5 (D-025) : false = sortie de trésorerie qui n'est PAS une charge du
    -- résultat (achats de marchandises : leur coût entre par le coût des ventes)
    charge  boolean NOT NULL DEFAULT true
);

CREATE TABLE depenses (
    id                      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    categorie_id            bigint NOT NULL REFERENCES categories_depenses (id),
    libelle                 text NOT NULL CHECK (length(trim(libelle)) >= 3),  -- étape 5
    montant                 numeric(14, 2) NOT NULL CHECK (montant > 0),
    date_depense            date NOT NULL,
    fournisseur_id          bigint REFERENCES fournisseurs (id),
    bon_commande_id         bigint REFERENCES bons_commande_fournisseur (id),  -- règlement d'un achat
    moyen_paiement          text CHECK (moyen_paiement IN ('especes', 'wave', 'orange_money', 'carte', 'virement', 'cheque')),
    piece_justificative     text,                          -- nom du fichier privé (ERP-06), jamais servi en direct
    auteur_id               bigint NOT NULL REFERENCES utilisateurs (id),
    cree_le                 timestamptz NOT NULL DEFAULT now(),
    modifie_le              timestamptz NOT NULL DEFAULT now()  -- étape 5 : corrigée, tracée au journal
);
CREATE INDEX depenses_date_idx ON depenses (date_depense);
CREATE TRIGGER depenses_modifie_le BEFORE UPDATE ON depenses FOR EACH ROW EXECUTE FUNCTION maj_modifie_le();

-- Revenus hors ventes (subvention, apport, revenu exceptionnel). Les ventes et
-- services sont déjà dans paiements : pas de double saisie.
CREATE TABLE revenus_divers (
    id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    libelle       text NOT NULL CHECK (length(trim(libelle)) >= 3),  -- étape 5
    nature        text NOT NULL CHECK (nature IN ('subvention', 'apport', 'exceptionnel', 'autre')),
    montant       numeric(14, 2) NOT NULL CHECK (montant > 0),
    date_revenu   date NOT NULL,
    auteur_id     bigint NOT NULL REFERENCES utilisateurs (id),
    cree_le       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX revenus_divers_date_idx ON revenus_divers (date_revenu);  -- étape 5

-- =============================================================================
-- 8. Vues pour l'ERP et l'analytics
-- =============================================================================

-- ERP-07 : tous les revenus consolidés
CREATE VIEW v_revenus AS
    -- Étape 5 : la date est prise à l'heure de Dakar (un paiement reçu à 23 h 30
    -- UTC appartient au lendemain… ou pas, selon le fuseau du serveur)
    SELECT (p.recu_le AT TIME ZONE 'Africa/Dakar')::date AS date_revenu, 'vente' AS origine, c.numero AS reference, p.montant
    FROM paiements p JOIN commandes c ON c.id = p.commande_id
    WHERE p.statut = 'reussi'
    UNION ALL
    SELECT r.date_revenu, r.nature, r.libelle, r.montant
    FROM revenus_divers r;

-- ERP-10 : produits à réapprovisionner
CREATE VIEW v_alertes_stock AS
    SELECT p.id, p.reference, p.nom, p.stock_actuel, p.seuil_alerte,
           CASE WHEN p.stock_actuel = 0 THEN 'rupture' ELSE 'stock_bas' END AS niveau
    FROM produits p
    WHERE p.actif AND p.stock_actuel <= p.seuil_alerte;

-- ANA-01 / ERP-08 : chiffre d'affaires et marge par mois (commandes confirmées, non annulées)
CREATE VIEW v_ventes_mensuelles AS
    SELECT date_trunc('month', c.confirmee_le AT TIME ZONE 'Africa/Dakar')::date AS mois,  -- étape 5
           count(DISTINCT c.id)                         AS nb_commandes,
           sum(l.total_ht)                              AS ca_ht,
           sum(l.total_ht - l.quantite * coalesce(l.cout_unitaire, 0)) AS marge_brute
    FROM commandes c JOIN lignes_commande l ON l.commande_id = c.id
    WHERE c.confirmee_le IS NOT NULL AND c.statut <> 'annulee'
    GROUP BY 1;

-- ERP-08 (étape 5) : créances = commandes livrées pas entièrement payées
CREATE VIEW v_creances AS
    SELECT c.id AS commande_id, c.numero, c.client_id, c.total_ttc,
           coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) AS paye,
           c.total_ttc - coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) AS reste,
           c.livree_le
    FROM commandes c LEFT JOIN paiements p ON p.commande_id = c.id
    WHERE c.statut = 'livree'
    GROUP BY c.id
    HAVING c.total_ttc - coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) > 0;

-- Contrôle d'intégrité : doit toujours renvoyer zéro ligne
CREATE VIEW v_controle_stock AS
    SELECT p.id, p.reference, p.stock_actuel, coalesce(sum(m.quantite), 0) AS stock_calcule
    FROM produits p LEFT JOIN mouvements_stock m ON m.produit_id = p.id
    GROUP BY p.id
    HAVING p.stock_actuel <> coalesce(sum(m.quantite), 0);

-- ANA (D-029, étape « audience ») : mesure d'audience sans cookie ni donnée personnelle.
-- visiteur = sha256(sel du jour | IP | navigateur) tronqué ; l'IP n'est jamais stockée.
-- Purge à 13 mois (sauvegarde/scripts/purger.sh).
CREATE TABLE visites (
    id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cree_le     timestamptz NOT NULL DEFAULT now(),
    evenement   text NOT NULL DEFAULT 'vue' CHECK (evenement IN ('vue', 'ajout_panier', 'commande')),
    visiteur    char(16) NOT NULL,
    chemin      text NOT NULL,
    type_page   text NOT NULL CHECK (type_page IN ('accueil', 'liste', 'produit', 'panier',
                    'commande', 'confirmation', 'compte', 'autre')),
    produit_id  bigint REFERENCES produits (id) ON DELETE SET NULL,
    categorie   text,
    recherche   text CHECK (char_length(recherche) <= 100),
    resultats   integer CHECK (resultats >= 0),
    source      text NOT NULL CHECK (source IN ('direct', 'moteur', 'reseau_social', 'site',
                    'campagne', 'interne')),
    referent    text,
    campagne    text,
    appareil    text NOT NULL CHECK (appareil IN ('mobile', 'tablette', 'ordinateur'))
);
CREATE INDEX visites_cree_le_brin ON visites USING brin (cree_le);
CREATE INDEX visites_produit_idx ON visites (produit_id) WHERE produit_id IS NOT NULL;

-- D-030 : recherche tolérante (écriture et fautes de frappe) avec pg_trgm
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE FUNCTION normaliser(t text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    RETURN replace(lower(public.unaccent('public.unaccent'::regdictionary, t)), '-', '');
CREATE FUNCTION compacter(t text) RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    RETURN regexp_replace(normaliser(t), '[^a-z0-9]+', '', 'g');
CREATE INDEX produits_compact_idx ON produits
    USING gin (compacter(nom || ' ' || coalesce(marque, '') || ' ' || reference) gin_trgm_ops);
CREATE INDEX produits_mots_idx ON produits
    USING gin (normaliser(nom || ' ' || coalesce(marque, '') || ' ' || coalesce(description, '')) gin_trgm_ops);

COMMIT;
