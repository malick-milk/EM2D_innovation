-- =============================================================================
-- Vérification du schéma de référence : un scénario réel + les règles qui
-- doivent être refusées. Tout est annulé à la fin (ROLLBACK).
--
--   docker compose exec -T db psql -U em2d -d em2d_reference -v ON_ERROR_STOP=1 < docs/database/verification.sql
--
-- Résultat attendu : une suite de « OK », aucune ligne « ÉCHEC ».
-- =============================================================================

\set QUIET on
\o /dev/null
BEGIN;

-- Outil : exécute une requête qui DOIT être refusée par la base.
CREATE FUNCTION pg_temp.doit_echouer(requete text, regle text) RETURNS void AS $$
DECLARE
    refusee boolean := false;
BEGIN
    BEGIN
        EXECUTE requete;
    EXCEPTION WHEN OTHERS THEN
        refusee := true;
    END;
    IF NOT refusee THEN
        RAISE EXCEPTION 'ÉCHEC : la base a accepté une opération interdite (%)', regle;
    END IF;
    RAISE NOTICE 'OK refusé  : %', regle;
END;
$$ LANGUAGE plpgsql;

CREATE FUNCTION pg_temp.verifier(condition boolean, description text) RETURNS void AS $$
BEGIN
    IF NOT condition THEN
        RAISE EXCEPTION 'ÉCHEC : %', description;
    END IF;
    RAISE NOTICE 'OK vérifié : %', description;
END;
$$ LANGUAGE plpgsql;

-- -----------------------------------------------------------------------------
-- 1. Données de base
-- -----------------------------------------------------------------------------
INSERT INTO roles (code, libelle) VALUES
    ('administrateur', 'Administrateur'), ('gestionnaire', 'Gestionnaire stock et achats'),
    ('commercial', 'Commercial'), ('comptable', 'Comptable'), ('client', 'Client');

INSERT INTO utilisateurs (email, mot_de_passe_hash, nom_complet, role_id)
SELECT 'admin@em2d.sn', '$argon2id$exemple', 'Fondateur', id FROM roles WHERE code = 'administrateur';

INSERT INTO journal_audit (utilisateur_id, action, entite, entite_id)
SELECT id, 'utilisateur.cree', 'utilisateurs', id FROM utilisateurs;

INSERT INTO categories (nom, slug) VALUES ('Réseaux', 'reseaux');
INSERT INTO categories (nom, slug, parent_id) SELECT 'Routeurs', 'routeurs', id FROM categories WHERE slug = 'reseaux';

INSERT INTO produits (reference, nom, slug, categorie_id, marque, prix_achat_ref, prix_vente_ht, seuil_alerte, publie)
SELECT 'RES-0001', 'Routeur Wi-Fi 6', 'routeur-wifi-6', id, 'TP-Link', 26000, 35000, 3, true
FROM categories WHERE slug = 'routeurs';

INSERT INTO fournisseurs (nom, delai_moyen_jours) VALUES ('Dakar Réseaux SARL', 5);
INSERT INTO zones_livraison (nom, frais, seuil_gratuite, delai_jours) VALUES ('Dakar', 1500, 100000, 1);
INSERT INTO etapes_pipeline (code, libelle, ordre) VALUES ('nouveau', 'Nouveau lead', 1);

-- -----------------------------------------------------------------------------
-- 2. Achat fournisseur : 10 routeurs reçus
-- -----------------------------------------------------------------------------
INSERT INTO bons_commande_fournisseur (numero, fournisseur_id, statut, total_ht, auteur_id)
SELECT 'BC-2026-000001', f.id, 'recu', 260000, u.id FROM fournisseurs f, utilisateurs u;

INSERT INTO lignes_bon_commande (bon_commande_id, produit_id, quantite_commandee, quantite_recue, prix_achat_unitaire)
SELECT b.id, p.id, 10, 10, 26000 FROM bons_commande_fournisseur b, produits p;

INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, cout_unitaire, motif, auteur_id, ligne_bon_commande_id)
SELECT p.id, 'entree_achat', 10, 10, 26000, 'Réception BC-2026-000001', u.id, l.id
FROM produits p, utilisateurs u, lignes_bon_commande l;
UPDATE produits SET stock_actuel = stock_actuel + 10 WHERE reference = 'RES-0001';

-- -----------------------------------------------------------------------------
-- 3. Commande en ligne : 2 routeurs, livraison Dakar, paiement Wave
-- -----------------------------------------------------------------------------
INSERT INTO clients (type_client, nom, email, telephone, ville)
VALUES ('particulier', 'Awa Diop', 'awa.diop@exemple.sn', '+221771234567', 'Dakar');

-- 2 x 35 000 = 70 000 HT ; TVA 18 % = 12 600 ; livraison 1 500 ; total 84 100
INSERT INTO commandes (numero, client_id, canal, statut, sous_total_ht, total_tva, frais_livraison, total_ttc, zone_livraison_id, nom_livraison, telephone_livraison, confirmee_le)
SELECT 'CMD-2026-000001', c.id, 'site', 'confirmee', 70000, 12600, 1500, 84100, z.id, 'Awa Diop', '+221771234567', now()
FROM clients c, zones_livraison z;

INSERT INTO lignes_commande (commande_id, produit_id, libelle, quantite, prix_unitaire_ht, cout_unitaire, taux_tva, total_ht)
SELECT c.id, p.id, p.nom, 2, p.prix_vente_ht, p.prix_achat_ref, p.taux_tva, 70000
FROM commandes c, produits p;

-- ECO-10 : la commande confirmée décrémente le stock
INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif, ligne_commande_id)
SELECT p.id, 'sortie_vente', -2, 8, 'Commande CMD-2026-000001', l.id FROM produits p, lignes_commande l;
UPDATE produits SET stock_actuel = stock_actuel - 2 WHERE reference = 'RES-0001';

INSERT INTO paiements (commande_id, moyen, montant, statut, reference_externe, recu_le)
SELECT id, 'wave', 84100, 'reussi', 'WAVE-TX-0001', now() FROM commandes;
UPDATE commandes SET statut_paiement = 'paye';

INSERT INTO factures (numero, commande_id, client_id, sous_total_ht, total_tva, frais_livraison, total_ttc, client_snapshot, vendeur_snapshot)
SELECT 'FAC-2026-000001', c.id, c.client_id, c.sous_total_ht, c.total_tva, c.frais_livraison, c.total_ttc,
       jsonb_build_object('nom', cl.nom, 'telephone', cl.telephone),
       jsonb_build_object('nom', 'EM2D Innovation', 'ninea', '001234567 2G3', 'rccm', 'SN-DKR-2026-B-12345')
FROM commandes c JOIN clients cl ON cl.id = c.client_id;

-- -----------------------------------------------------------------------------
-- 4. Les résultats doivent correspondre au calcul manuel (critère d'acceptation 3)
-- -----------------------------------------------------------------------------
SELECT pg_temp.verifier((SELECT stock_actuel FROM produits WHERE reference = 'RES-0001') = 8,
    'stock du routeur = 10 reçus - 2 vendus = 8');
SELECT pg_temp.verifier(NOT EXISTS (SELECT 1 FROM v_controle_stock),
    'stock_actuel égal à la somme des mouvements');
SELECT pg_temp.verifier((SELECT ca_ht FROM v_ventes_mensuelles) = 70000,
    'CA HT du mois = 70 000 FCFA');
SELECT pg_temp.verifier((SELECT marge_brute FROM v_ventes_mensuelles) = 18000,
    'marge brute = 2 x (35 000 - 26 000) = 18 000 FCFA');
SELECT pg_temp.verifier((SELECT sum(montant) FROM v_revenus) = 84100,
    'revenus encaissés = 84 100 FCFA');
SELECT pg_temp.verifier(NOT EXISTS (SELECT 1 FROM v_alertes_stock),
    'pas d''alerte : 8 en stock, seuil 3');

-- Correction d'inventaire : on ne modifie pas un mouvement, on ajoute un ajustement motivé
INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif, auteur_id)
SELECT p.id, 'ajustement', 5, 13, 'Inventaire : 5 routeurs retrouvés en réserve', u.id FROM produits p, utilisateurs u;
UPDATE produits SET stock_actuel = stock_actuel + 5 WHERE reference = 'RES-0001';
SELECT pg_temp.verifier((SELECT stock_actuel FROM produits) = 13 AND NOT EXISTS (SELECT 1 FROM v_controle_stock),
    'inventaire par ajustement : stock 8 + 5 = 13 et cohérent');

-- Étape 4 (D-022) : une commande annulée rend ce qui était sorti, avec un type à part
INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif, ligne_commande_id)
SELECT p.id, 'annulation_vente', 2, 15, 'Annulation CMD-2026-000001', l.id FROM produits p, lignes_commande l;
UPDATE produits SET stock_actuel = stock_actuel + 2 WHERE reference = 'RES-0001';
SELECT pg_temp.verifier((SELECT stock_actuel FROM produits) = 15 AND NOT EXISTS (SELECT 1 FROM v_controle_stock),
    'étape 4 : annulation de vente, stock 13 + 2 = 15 et cohérent');

-- -----------------------------------------------------------------------------
-- 5. Les règles métier protégées par la base
-- -----------------------------------------------------------------------------
SELECT pg_temp.doit_echouer(
    $$INSERT INTO clients (type_client, nom, email) VALUES ('particulier', 'Doublon', 'AWA.DIOP@exemple.sn')$$,
    'CRM-06 : même e-mail (majuscules comprises) = même client');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO clients (type_client, nom, telephone) VALUES ('particulier', 'Doublon', '+221771234567')$$,
    'CRM-06 : même téléphone = même client');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO clients (type_client, nom) VALUES ('particulier', 'Sans contact')$$,
    'un client a au moins un e-mail ou un téléphone');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO clients (type_client, nom, telephone) VALUES ('particulier', 'Mauvais format', '77 123 45 67')$$,
    'téléphone au format international');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO clients (type_client, nom, email) VALUES ('entreprise', 'Sans raison sociale', 'x@y.sn')$$,
    'une entreprise a une raison sociale');
SELECT pg_temp.doit_echouer(
    $$UPDATE produits SET stock_actuel = -1 WHERE reference = 'RES-0001'$$,
    'le stock ne peut pas être négatif');
SELECT pg_temp.doit_echouer(
    $$UPDATE mouvements_stock SET quantite = 5$$,
    'ANA-06 : un mouvement de stock ne se modifie pas');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif) SELECT id, 'ajustement', -1, 14, 'x' FROM produits$$,
    'étape 4 : un ajustement porte un motif parlant (3 caractères au moins)');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif) SELECT id, 'annulation_vente', 1, 16, 'Annulation' FROM produits$$,
    'étape 4 : une annulation de vente désigne la ligne de commande');
SELECT pg_temp.doit_echouer(
    $$UPDATE lignes_bon_commande SET quantite_recue = quantite_commandee + 1$$,
    'ERP-03 : on ne reçoit pas plus que commandé');
SELECT pg_temp.doit_echouer(
    $$DELETE FROM mouvements_stock$$,
    'ANA-06 : un mouvement de stock ne se supprime pas');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif) SELECT id, 'entree_achat', -3, 5, 'x' FROM produits$$,
    'une entrée d''achat a une quantité positive');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif) SELECT id, 'sortie_vente', -1, 7, 'x' FROM produits$$,
    'une sortie de vente est liée à une ligne de commande');
SELECT pg_temp.doit_echouer(
    $$UPDATE factures SET total_ttc = 0$$,
    'ERP-11 : une facture émise ne se modifie pas (on émet un avoir)');
SELECT pg_temp.doit_echouer(
    $$DELETE FROM factures$$,
    'ERP-11 : une facture émise ne se supprime pas');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO factures (numero, commande_id, client_id, sous_total_ht, total_tva, total_ttc, client_snapshot, vendeur_snapshot) SELECT 'FAC-2026-000002', id, client_id, 1, 0, 1, '{}', '{}' FROM commandes$$,
    'une seule facture par commande');
SELECT pg_temp.doit_echouer(
    $$UPDATE lignes_commande SET prix_unitaire_ht = 1$$,
    'étape 3 : les lignes d''une commande facturée sont figées');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO factures (numero, type_facture, commande_id, facture_origine_id, client_id, sous_total_ht, total_tva, total_ttc, client_snapshot, vendeur_snapshot) SELECT 'FAC-2026-000003', 'avoir', commande_id, id, client_id, 0, 0, 0, '{}', '{}' FROM factures$$,
    'étape 3 : un avoir indique son motif');
SELECT pg_temp.doit_echouer(
    $$UPDATE commandes SET total_ttc = 99999$$,
    'total TTC = HT + TVA + livraison');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO paiements (commande_id, moyen, montant, statut, reference_externe, recu_le) SELECT id, 'wave', 100, 'reussi', 'WAVE-TX-0001', now() FROM commandes$$,
    'une transaction Wave n''est enregistrée qu''une fois');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO paiements (commande_id, moyen, montant) SELECT id, 'bitcoin', 100 FROM commandes$$,
    'moyen de paiement inconnu');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO produits (reference, nom, slug, categorie_id, prix_vente_ht) SELECT 'routeur1', 'X', 'x', id, 1 FROM categories LIMIT 1$$,
    'référence produit au format ABC-0000');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO lignes_commande (commande_id, produit_id, libelle, quantite, prix_unitaire_ht, taux_tva, total_ht) SELECT c.id, p.id, 'x', 1.5, 1, 18, 1 FROM commandes c, produits p$$,
    'on ne vend pas 1,5 routeur');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO interactions (type, contenu) VALUES ('appel', 'Appel sans destinataire')$$,
    'une interaction concerne un client ou un lead');
SELECT pg_temp.doit_echouer(
    $$INSERT INTO demandes_contact (nom, sujet, message, consentement) VALUES ('Anonyme', 'produit', 'Bonjour, avez-vous des onduleurs ?', true)$$,
    'COR-04 : une demande de contact laisse un e-mail ou un téléphone');
SELECT pg_temp.doit_echouer(
    $$UPDATE journal_audit SET action = 'x'$$,
    'le journal d''audit ne se modifie pas');

ROLLBACK;
\echo 'Vérification terminée : toutes les règles sont respectées.'
