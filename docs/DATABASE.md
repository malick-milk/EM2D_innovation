# Modèle de données — EM2D Innovation

Ce document décrit **toutes les tables de la base PostgreSQL** : ce qu'elles contiennent, comment elles sont reliées et quelles règles la base fait respecter elle-même. Il détaille la section 7.3 bis du cahier des charges.

Le modèle est **vérifié, pas seulement dessiné**. Il décrit la plateforme complète ; **la V1 (boutique + ERP, décision D-013) en utilise 25 tables sur 31** : voir [§12](#12-périmètre-de-la-v1--boutique--erp).

| Fichier | Rôle |
|---|---|
| [database/schema_reference.sql](database/schema_reference.sql) | Le modèle complet en SQL exécutable : 31 tables, 4 vues |
| [database/verification.sql](database/verification.sql) | Un scénario réel (achat → vente → paiement → facture) + 26 opérations interdites qui doivent être refusées |

```bash
docker compose exec -T db psql -U em2d -c "CREATE DATABASE em2d_reference"
```

```bash
docker compose exec -T db psql -U em2d -d em2d_reference -v ON_ERROR_STOP=1 < docs/database/schema_reference.sql
```

```bash
docker compose exec -T db psql -U em2d -d em2d_reference -v ON_ERROR_STOP=1 < docs/database/verification.sql
```

Résultat attendu : 8 lignes « OK vérifié », 26 lignes « OK refusé », puis « Vérification terminée ».

> **Important.** `schema_reference.sql` sert de plan et de test. La base de l'application, elle, sera créée **par les migrations Alembic**, module par module, au fil des étapes de la V1 puis de la V2 (règle de l'ARCHITECTURE §4). Chaque migration doit être fidèle à ce document. Si un besoin change, on modifie d'abord ce document et le script de référence, puis on écrit la migration.

---

## 1. Conventions

| Règle | Exemple | Pourquoi |
|---|---|---|
| Tables en français, au pluriel, `snake_case` | `lignes_commande` | Cohérent avec l'API (`/api/commandes`) |
| Clé primaire `id bigint GENERATED ALWAYS AS IDENTITY` | — | Standard SQL moderne ; `bigint` ne sera jamais à court de numéros |
| Clé étrangère `<entite>_id` | `client_id` | Lisible : on sait tout de suite vers quelle table elle pointe |
| Montants en `numeric(14, 2)` | `prix_vente_ht` | Calcul exact (décision D-005) ; jusqu'à 999 milliards FCFA |
| Taux en `numeric(5, 2)` | `taux_tva = 18.00` | Pourcentage avec 2 décimales |
| Dates d'événements en `timestamptz` | `cree_le` | Stockées en UTC, sans ambiguïté |
| Dates « calendrier » en `date` | `date_depense` | Pas d'heure utile |
| Listes fermées en `text` + `CHECK` | `statut IN ('en_attente', ...)` | Plus simple à faire évoluer avec Alembic qu'un type `ENUM` PostgreSQL (décision D-009) |
| `cree_le` / `modifie_le` sur les tables modifiables | — | `modifie_le` est mis à jour par un déclencheur, impossible de l'oublier |
| Référentiels archivés, jamais supprimés | `produits.actif = false` | Un produit vendu l'an dernier doit rester dans l'historique |
| Montants HT dans les lignes, TTC calculé | `total_ttc = sous_total_ht + total_tva + frais_livraison` | Vérifié par un `CHECK` |
| Numéros de documents lisibles et continus | `FAC-2026-000001` | Obligation de facturation (ERP-11) |

---

## 2. Vue d'ensemble

Le modèle compte **31 tables** réparties en 7 domaines. Le schéma ci-dessous montre les relations principales (une flèche `||--o{` se lit « un … pour zéro ou plusieurs … »).

```mermaid
erDiagram
    CLIENTS ||--o{ COMMANDES : passe
    CLIENTS ||--o{ DEVIS : recoit
    CLIENTS ||--o| UTILISATEURS : "compte en ligne"
    CLIENTS ||--o{ INTERACTIONS : historique
    LEADS }o--o| CLIENTS : "devient"
    COMMANDES ||--|{ LIGNES_COMMANDE : contient
    COMMANDES ||--o{ PAIEMENTS : "est réglée par"
    COMMANDES ||--o| LIVRAISONS : "est livrée par"
    COMMANDES ||--o{ FACTURES : "donne lieu à"
    DEVIS ||--o| COMMANDES : "devient"
    LIGNES_COMMANDE }o--o| PRODUITS : "vend"
    LIGNES_COMMANDE }o--o| SERVICES : "vend"
    PRODUITS }o--|| CATEGORIES : "appartient à"
    PRODUITS ||--o{ MOUVEMENTS_STOCK : "historique du stock"
    PRODUITS ||--o{ PRODUITS_FOURNISSEURS : "acheté chez"
    FOURNISSEURS ||--o{ PRODUITS_FOURNISSEURS : fournit
    FOURNISSEURS ||--o{ BONS_COMMANDE_FOURNISSEUR : recoit
    BONS_COMMANDE_FOURNISSEUR ||--|{ LIGNES_BON_COMMANDE : contient
    LIGNES_BON_COMMANDE ||--o{ MOUVEMENTS_STOCK : "entrée en stock"
    LIGNES_COMMANDE ||--o{ MOUVEMENTS_STOCK : "sortie de stock"
```

| Domaine | Tables | Module backend | Étape |
|---|---|---|---|
| Sécurité | `roles`, `utilisateurs`, `journal_audit` | `auth` | V1 |
| Catalogue | `categories`, `produits`, `images_produits`, `services` | `catalogue` | V1 (sauf `services`) |
| Fournisseurs et stock | `fournisseurs`, `produits_fournisseurs`, `bons_commande_fournisseur`, `lignes_bon_commande`, `mouvements_stock` | `erp` | V1 |
| Ventes | `zones_livraison`, `devis`, `lignes_devis`, `commandes`, `lignes_commande`, `paiements`, `livraisons`, `factures` | `commandes`, `erp` (devis, factures) | V1 |
| Clients et CRM | `clients`, `demandes_contact`, `etapes_pipeline`, `leads`, `interactions`, `relances` | `clients` (V1), `crm` (V2) | V1 : clients, demandes de contact |
| Finances | `categories_depenses`, `depenses`, `revenus_divers` | `erp` | V1 |
| Services | `interventions` | `services` | V2 |
| Outils | `sequences_documents` | `core` | V1 (numéros de commande) |

Les entités `Revenu` et `Rôle` du cahier sont traitées ainsi : les revenus sont une **vue** (`v_revenus`, section 9) plutôt qu'une table, pour ne jamais saisir deux fois une vente ; `Rôle` est la table `roles`. `Devis` et `ZoneLivraison` ont été ajoutés : ils sont exigés par ECO-06, ECO-09 et ERP-11 mais absents de la liste 7.3 bis.

---

## 3. Sécurité

### `roles`
Les cinq rôles de la section 6.7 du cahier : `administrateur`, `gestionnaire`, `commercial`, `comptable`, `client`.

### `utilisateurs`
Toute personne qui se connecte : équipe interne et clients ayant un compte.

| Colonne | Type | Règle |
|---|---|---|
| `email` | text | Unique, sans tenir compte des majuscules |
| `mot_de_passe_hash` | text | Hachage Argon2, **jamais** le mot de passe |
| `role_id` | → `roles` | Un rôle par utilisateur en V1 |
| `client_id` | → `clients` | Rempli seulement pour un compte client ; unique. **Ajoutée à l'étape 2**, avec la table `clients` |
| `actif` | boolean | Désactiver plutôt que supprimer |
| `totp_secret`, `totp_active_le`, `totp_dernier_pas` | text, timestamptz, bigint | Double authentification, **ajoutées par D-034** (§ 22) |

**Choix V1 :** un seul rôle par utilisateur. Si le fondateur a besoin d'être à la fois commercial et comptable, il garde le rôle `administrateur`. Une table `utilisateurs_roles` pourra remplacer la colonne plus tard si une même personne doit cumuler deux rôles limités.

### `journal_audit` — ajout seul
Qui a fait quoi, quand, avec l'état avant/après (en JSON). `acteur` distingue un humain, le système et un agent IA (exigence IA-03). **Un déclencheur interdit toute modification ou suppression.**

Actions de sécurité (D-032, D-033), lues par la page Sécurité du back-office : `connexion.echec` (`apres.motif` : `compte_inconnu`, `mot_de_passe`, `compte_desactive` ; `entite_id` vide pour un compte inconnu, l'e-mail tapé n'est jamais gardé), `connexion.blocage`, `connexion.reussie` (équipe seulement), `session.reutilisation`, `session.deconnexion_partout` ; et pour D-034 : `double_auth.activee`, `double_auth.desactivee`, `double_auth.codes_regeneres`, `double_auth.code_secours_utilise`, `double_auth.reinitialisee` (auteur vide si la commande du serveur l'a faite), avec le motif d'échec `code_double_auth`. Aucune migration : ce sont de nouvelles valeurs de `action`.

### `sessions_connexion` — sessions révocables (D-032)
Une ligne par connexion ouverte (un navigateur). Détails au § 21.

### `codes_secours` — double authentification (D-034)
Les 10 codes à usage unique d'un compte, en empreinte. Détails au § 22.

---

## 4. Clients et CRM

### `clients` — l'identité unique (CRM-06)
Un client existe **une seule fois**, qu'il commande en ligne, soit saisi par un commercial ou vienne d'un lead converti.

| Colonne | Règle |
|---|---|
| `type_client` | `particulier` ou `entreprise` |
| `raison_sociale`, `ninea` | Obligatoire (raison sociale) pour une entreprise ; NINEA = identifiant fiscal sénégalais |
| `email` | **Unique**, sans tenir compte des majuscules |
| `telephone` | **Unique**, format international obligatoire (`+221771234567`) |
| `consentement_marketing`, `consentement_le` | Protection des données (6.4) : on ne relance pas un client qui n'a pas accepté |
| `anonymise_le` | Droit à l'effacement : on remplace les données personnelles, on garde les commandes pour la comptabilité |

**Comment éviter les doublons à la commande en ligne :** le service cherche d'abord un client avec le même e-mail ou le même téléphone. S'il existe, la commande lui est rattachée ; sinon, il est créé. L'index unique est le **filet de sécurité** si le code oublie de chercher.

> **Pourquoi un format de téléphone imposé ?** « 77 123 45 67 », « 771234567 » et « +221 77 123 45 67 » sont le même numéro. Sans normalisation, l'unicité ne sert à rien. Le backend convertit toute saisie au format `+221…` avant d'enregistrer.

### `demandes_contact` (COR-04)
Le formulaire de contact du site. En V1, sans CRM, c'est une simple boîte de réception traitée depuis le back-office : statut `nouvelle` → `traitee` → `archivee`. Un e-mail ou un téléphone est obligatoire, ainsi que le consentement à être recontacté (6.4). En V2, chaque demande sera convertie en lead.

### `etapes_pipeline` — configurables (CRM-02)
Les étapes du pipeline commercial sont des **données**, pas du code : on peut en ajouter sans développeur. Exemple de départ : Nouveau → Qualifié → Devis envoyé → Négociation → Gagné / Perdu. `est_gagnee` implique `est_finale`.

### `leads`
Un contact qui n'a pas encore acheté. `source` (CRM-01) : site, recommandation, réseaux sociaux, salon, téléphone, autre. Quand il devient client : `client_id` et `converti_le` sont remplis **ensemble** (contrainte `leads_conversion_coherente`). Le délai de conversion (ANA-03) est `converti_le - cree_le`.

### `interactions` (CRM-04) et `relances` (CRM-05)
Rattachées à **un client OU un lead, jamais aucun, jamais les deux** (`num_nonnulls(client_id, lead_id) = 1`). Une relance marquée `faite` a obligatoirement une date `faite_le`, et peut pointer vers l'interaction qui l'a réalisée.

---

## 5. Catalogue

### `categories` — arborescence
`parent_id` permet des sous-catégories : Réseaux → Routeurs. `slug` sert dans l'URL (`/boutique/reseaux/routeurs`) et n'accepte que minuscules, chiffres et tirets.

Catégories de départ (ECO-02) : Informatique, Réseaux, Bureautique, Agriculture.

### `produits`

| Colonne | Type | Règle |
|---|---|---|
| `reference` | text | Unique, format `ABC-0000` (`INF-0001`, `RES-0042`) |
| `prix_achat_ref` | numeric | Dernier prix d'achat connu ; sert à estimer la marge |
| `prix_vente_ht` | numeric | Prix public hors taxes |
| `taux_tva` | numeric | **0 par défaut** : pas de TVA pour le moment (D-015). Modifiable par produit si un expert conclut à une TVA |
| `stock_actuel` | integer | **Jamais négatif** (`CHECK`). Copie du total des mouvements (section 7) |
| `seuil_alerte` | integer | Alerte quand le stock passe sous ce seuil (ERP-10) |
| `suivi_numero_serie` | boolean | Prévu pour le matériel informatique **[À VALIDER, question 14.1-4]** |
| `publie` | boolean | Visible sur la boutique |
| `actif` | boolean | `false` = archivé |

Un index de **recherche plein texte en français** couvre nom, marque et description (ECO-03) : « routeurs » trouve « routeur ». La configuration `francais_sans_accents` (D-017) ajoute le filtre `unaccent` : « cable » trouve « Câble ».

Tri de la boutique (D-028) : par prix **TTC** calculé dans la requête (`prix_vente_ht * (1 + taux_tva / 100)`), puis par `id` pour départager les égalités. Le filtre « en stock » lit `stock_actuel > 0`. Pas de nouvelle colonne ni d'index : l'expression de prix n'est pas indexée, ce qui est négligeable à la taille actuelle du catalogue.

### `images_produits`
Le chemin du fichier, pas l'image elle-même (les images vivront sur le disque ou un stockage objet). `texte_alternatif` est obligatoire (accessibilité, 6.8).
Le fichier sur le disque **suit la transaction** de sa ligne (D-035, §23) : effacé si l'ajout est annulé, effacé seulement après le commit d'une suppression.

### `services` (ERP-12)
Conseil, maintenance, réseau, agriculture, IA. Code `SRV-0001`, unité (heure, jour, forfait, mois), tarif HT. Un service n'a **pas de stock**.

> **Agriculture : deux métiers séparés** (cahier 14.2). Une *semence* ou une *pompe* est un **produit** de la catégorie Agriculture. Une *installation de capteurs avec suivi* est un **service** du domaine `agriculture`. Les données des capteurs (V2) auront leurs propres tables.

---

## 6. Fournisseurs et achats

### `fournisseurs` et `produits_fournisseurs` (ERP-02)
Un produit peut être acheté chez plusieurs fournisseurs, à des prix et délais différents : c'est une relation **plusieurs-à-plusieurs**, d'où la table de liaison `produits_fournisseurs` (clé primaire composée `produit_id + fournisseur_id`). Un index garantit **au plus un fournisseur principal** par produit.

### `bons_commande_fournisseur` et `lignes_bon_commande` (ERP-03)
Statuts : brouillon → envoyé → partiellement reçu → reçu (ou annulé). Chaque ligne suit `quantite_commandee` et `quantite_recue`, avec la règle `quantite_recue <= quantite_commandee`. Chaque réception crée un mouvement de stock `entree_achat` lié à la ligne.

---

## 7. Stock : les mouvements font foi

C'est la partie la plus importante du modèle.

**Principe :** on n'écrit jamais « le stock vaut 8 ». On écrit **ce qui s'est passé** : « +10 reçus le 2 décembre », « −2 vendus le 14 décembre ». Le stock est la **somme des mouvements**.

### `mouvements_stock` — ajout seul (ERP-05, ANA-06)

| Colonne | Règle |
|---|---|
| `type` | `stock_initial`, `entree_achat`, `sortie_vente`, `annulation_vente` (étape 4, D-022), `retour_client`, `retour_fournisseur`, `ajustement` |
| `quantite` | Positive = entrée, négative = sortie, jamais 0. Le signe doit correspondre au type |
| `stock_apres` | Stock du produit juste après ce mouvement (lecture rapide de l'historique) |
| `motif` | **Obligatoire**, 3 caractères au moins |
| `auteur_id` | Qui ; `NULL` = automatique (commande en ligne) |
| `ligne_commande_id` | **Obligatoire** pour une `sortie_vente` et une `annulation_vente` |
| `ligne_bon_commande_id` | **Obligatoire** pour une `entree_achat` |

**Un déclencheur interdit UPDATE et DELETE.** Une erreur de saisie se corrige par un mouvement `ajustement` avec un motif. Résultat : on peut toujours expliquer d'où vient chaque unité.

### Et `produits.stock_actuel` ?
Recalculer la somme de tous les mouvements à chaque affichage du catalogue serait lent. On garde donc une **copie** du total dans `produits.stock_actuel`, mise à jour par le service ERP **dans la même transaction** que l'ajout du mouvement.

La vue `v_controle_stock` vérifie que la copie et la somme sont égales : elle doit **toujours être vide**. Elle sera lancée par un test automatique et par une tâche planifiée.

### Vendre le dernier article deux fois ?
Deux clients valident en même temps une commande pour le dernier routeur. Le service ERP verrouille la ligne du produit (`SELECT ... FOR UPDATE`) avant de décrémenter : le second attend, voit le stock à 0 et reçoit « Stock insuffisant ». Et si le code oubliait le verrou, le `CHECK (stock_actuel >= 0)` refuserait quand même la seconde vente.

---

## 8. Ventes

### `zones_livraison` (ECO-06)
Nom, frais, seuil de gratuité éventuel, délai. Exemple : Dakar 1 500 FCFA, offerte dès 100 000 FCFA.

### `devis` et `lignes_devis` (ECO-09, ERP-11)
Statuts : brouillon → envoyé → accepté / refusé / expiré. Un devis accepté devient une commande (`commandes.devis_id`, unique). Une ligne de devis peut être un produit, un service ou une ligne libre.

### `commandes`

| Colonne | Règle |
|---|---|
| `canal` | `site` (boutique) ou `interne` (saisie par l'équipe, ERP-04) |
| `statut` | en_attente → confirmée → préparée → expédiée → livrée (ou annulée) |
| `statut_paiement` | non_payé, partiel, payé, remboursé |
| `sous_total_ht`, `total_tva`, `frais_livraison`, `total_ttc` | `total_ttc = sous_total_ht + total_tva + frais_livraison` (`CHECK`) |
| `zone_livraison_id` | Obligatoire pour une commande du site |
| `confirmee_le` | Moment où le stock est décrémenté (ECO-10) ; sert de date pour le chiffre d'affaires |

Les transitions de statut autorisées sont vérifiées par le service (voir ROADMAP_PYTHON §4.4), pas par la base.

### `lignes_commande` — une photo du moment de la vente
Une ligne **copie** le libellé, le prix de vente, le **coût d'achat** et le taux de TVA au moment de la vente. Si le prix du routeur change demain, la commande d'hier ne change pas, et la marge (ERP-08) reste exacte.

Une ligne vend un produit **ou** un service. La quantité est décimale (1,5 h de maintenance), mais **entière pour un produit** (`CHECK`).

### `paiements` (ECO-05)
Plusieurs paiements par commande possibles (acompte + solde). Moyens : espèces à la livraison, Wave, Orange Money, carte, virement, chèque (la carte attend le paiement en ligne, D-021). `reference_externe` (identifiant de transaction Wave / Orange Money) est **unique** : si l'opérateur notifie deux fois le même paiement, il n'est enregistré qu'une fois.

### `livraisons`
Une livraison par commande, avec ses dates (préparée, expédiée, livrée) pour le suivi client (ECO-07).

### `factures` — ajout seul (ERP-11)
- Numéro continu, sans trou, par année : `FAC-2026-000001`. Il est attribué par la table `sequences_documents`, verrouillée pendant l'attribution pour que deux factures simultanées n'obtiennent jamais le même numéro.
- **Une facture émise ne se modifie ni ne se supprime** (déclencheur). Pour l'annuler, on émet un **avoir** (`type_facture = 'avoir'`) qui référence la facture d'origine.
- `client_snapshot` copie le nom, l'adresse et le NINEA du client au moment de l'émission : si le client déménage, l'ancienne facture reste juste.
- Une seule facture par commande.

> **Erreur trouvée grâce au script de vérification.** La première version oubliait `frais_livraison` dans les factures : la règle `total_ttc = sous_total_ht + total_tva` refusait la facture de 84 100 FCFA (70 000 + 12 600 + 1 500 de livraison). C'est exactement pour ça qu'on teste un modèle avant de coder. **[À VALIDER]** : la livraison est-elle soumise à la TVA ? Le modèle la traite pour l'instant comme un montant sans TVA.

### `interventions` (phases 2 et 3 des services)
Planning des techniciens, compte rendu. Une intervention est facturée par une **commande interne** contenant une ligne de service : ventes, factures et KPI passent ainsi tous par le même chemin.

---

## 9. Finances et vues d'analyse

### `depenses` (ERP-06)
Catégorie, montant, date, moyen de paiement, **pièce justificative** (chemin du fichier). Peut être liée à un fournisseur ou au règlement d'un bon de commande.
La pièce remplacée ou la pièce d'une dépense supprimée n'est effacée du disque **qu'après** le commit (D-035, §23) : un commit qui échoue ne fait plus perdre de justificatif.

### `revenus_divers` et la vue `v_revenus` (ERP-07)
Les ventes sont déjà dans `paiements`. Pour ne rien saisir deux fois, `v_revenus` **assemble** les paiements réussis et les revenus hors ventes (`revenus_divers` : subvention, apport…).

### Les vues

| Vue | Exigence | Contenu |
|---|---|---|
| `v_revenus` | ERP-07 | Tous les encaissements |
| `v_alertes_stock` | ERP-10 | Produits actifs sous le seuil, niveau `rupture` ou `stock_bas` |
| `v_ventes_mensuelles` | ANA-01, ERP-08 | Nombre de commandes, CA HT et marge brute par mois |
| `v_controle_stock` | ANA-06 | Contrôle : doit rester vide |

Les tableaux de bord plus riches (par catégorie, par commercial, prévisions) seront calculés en Python avec pandas en V2, à partir des mêmes tables.

---

## 10. Ce que vérifie `verification.sql`

Scénario joué : réception de 10 routeurs achetés 26 000 FCFA, puis vente de 2 routeurs à 35 000 FCFA HT livrés à Dakar, payés par Wave, facturés ; enfin une correction d'inventaire : 5 routeurs retrouvés en réserve, saisis comme ajustement motivé.

| Vérifié (calcul manuel = résultat de la base) | Attendu |
|---|---|
| Stock du routeur | 10 − 2 = **8** |
| Cohérence stock / mouvements | `v_controle_stock` vide |
| CA HT du mois | **70 000** |
| Marge brute | 2 × (35 000 − 26 000) = **18 000** |
| Revenus encaissés | 70 000 + 12 600 TVA + 1 500 livraison = **84 100** |
| Alertes de stock | aucune (8 > seuil 3) |
| Correction d'inventaire par ajustement | 8 + 5 = **13**, toujours cohérent |

| Refusé par la base | Règle |
|---|---|
| Client avec un e-mail existant (même en majuscules), ou un téléphone existant | CRM-06 |
| Client sans aucun moyen de contact ; téléphone mal formaté ; entreprise sans raison sociale | Qualité des données |
| Stock négatif | Stock |
| Modifier ou supprimer un mouvement de stock | ANA-06 |
| Entrée d'achat négative ; sortie ou annulation de vente sans ligne de commande ; motif vide ou de moins de 3 caractères ; réception supérieure à la quantité commandée | ERP-03, ERP-05, D-022 |
| Modifier ou supprimer une facture ; deux factures pour une commande ; modifier les lignes d'une commande facturée ; avoir sans motif | ERP-11, D-021 |
| Total TTC incohérent | Facturation |
| Même transaction Wave enregistrée deux fois ; moyen de paiement inconnu | ECO-05 |
| Référence produit mal formée ; 1,5 routeur vendu | Catalogue |
| Interaction sans client ni lead ; modification du journal d'audit | CRM-04, sécurité |
| Demande de contact sans e-mail ni téléphone | COR-04 |

---

## 11. Questions ouvertes

Elles viennent du cahier (section 14.1) ou de la construction du modèle. Plusieurs ont reçu une réponse du fondateur (D-015). Le modèle est conçu pour que chaque réponse se traduise par une migration simple.

| Question | Choix actuel du modèle | Si la réponse change |
|---|---|---|
| Taux de TVA et exonérations (ECO-08) | **Réglé pour l'instant (D-015)** : 0 % par défaut, en attente de l'avis d'un expert | Changer le taux des produits ; rien à changer dans la structure |
| La livraison est-elle soumise à la TVA ? | Non, pas de TVA pour le moment (D-015) | Ajouter `tva_livraison` aux commandes et factures |
| Numéros de série pour le matériel (14.1-4) | Colonne `suivi_numero_serie`, pas encore de table | Ajouter `numeros_serie` (produit, numéro, mouvement d'entrée, ligne de vente) |
| Plusieurs lieux de stockage (14.1-4) | **Réglé (D-015) : un seul lieu** | Si cela change : ajouter `entrepots` et `entrepot_id` aux mouvements |
| Moyens de paiement réels (14.1-3) | Liste du `CHECK` | Modifier la liste |
| Un utilisateur avec plusieurs rôles limités | Un rôle par utilisateur | Table de liaison `utilisateurs_roles` |
| Mentions légales obligatoires sur facture au Sénégal (14.1-5) | NINEA client + `client_snapshot` ; NINEA et RCCM du vendeur en cours d'obtention (D-015), ils seront des paramètres de configuration | Ajouter les champs manquants au snapshot |
| Durée de conservation des données (6.4) | `anonymise_le` prévu | Tâche planifiée d'anonymisation |

Les tables des **agents IA** (journaux de conversation, actions proposées en attente de validation humaine, IA-02) seront conçues en V2 : `journal_audit.acteur = 'agent_ia'` est déjà prévu.

---

## 12. Périmètre de la V1 : boutique + ERP

Décision D-013 (qui remplace D-012) : la V1 contient la boutique **et l'ERP** (exigences ERP-01 à ERP-11), factures comprises. Elle utilise **25 des 31 tables**. Les 6 autres (services et CRM) sont conçues et vérifiées ; elles seront créées par les migrations de la V2 **sans modifier les données de la V1**.

| Table | V1 | Usage en V1 |
|---|---|---|
| `roles` | ✓ | Quatre rôles actifs : `administrateur`, `gestionnaire`, `comptable`, `client` |
| `utilisateurs` | ✓ | Équipe interne et comptes clients |
| `journal_audit` | ✓ | Prix, stock, statuts, factures, dépenses |
| `clients` | ✓ | Créé ou retrouvé à la commande, avec ou sans compte (ECO-04) |
| `demandes_contact` | ✓ | Formulaire de contact (boîte de réception) |
| `categories` | ✓ | Informatique, Réseaux, Bureautique, Agriculture |
| `produits` | ✓ | Catalogue et stock |
| `images_produits` | ✓ | Photos |
| `fournisseurs`, `produits_fournisseurs` | ✓ | ERP-02 |
| `bons_commande_fournisseur`, `lignes_bon_commande` | ✓ | ERP-03 : la réception alimente le stock |
| `mouvements_stock` | ✓ | Tous les types sauf ceux liés aux services |
| `zones_livraison` | ✓ | Frais et délais |
| `devis`, `lignes_devis` | ✓ | ECO-09, ERP-11 (produits et lignes libres) |
| `commandes`, `lignes_commande` | ✓ | Ventes en ligne et internes (ERP-04), produits uniquement |
| `paiements` | ✓ | À la livraison, Wave, Orange Money, virement |
| `livraisons` | ✓ | Suivi (ECO-07) |
| `factures` | ✓ | Factures et avoirs, numérotation continue (ERP-11) |
| `sequences_documents` | ✓ | `CMD-`, `FAC-`, `DEV-`, `BC-` |
| `categories_depenses`, `depenses`, `revenus_divers` | ✓ | ERP-06, ERP-07 |
| `services`, `interventions` | V2 | ERP-12 |
| `etapes_pipeline`, `leads`, `interactions`, `relances` | V2 | CRM ; les demandes de contact seront reprises en leads |

### Colonnes ajoutées seulement en V2

Une table de la V1 ne peut pas pointer vers une table qui n'existe pas encore. Ces colonnes du modèle complet seront donc **ajoutées par une migration V2** (simple `ADD COLUMN`, sans risque pour les données) :

| Colonne | Pointe vers | En V1 |
|---|---|---|
| `lignes_commande.service_id` | `services` | Absente ; `produit_id` est obligatoire. La contrainte `lignes_commande_un_article` sera ajoutée en V2 |
| `lignes_devis.service_id` | `services` | Absente ; une ligne de devis est un produit ou une ligne libre |
| `demandes_contact.lead_id` | `leads` | Absente |

### Quand la facture est-elle émise ? (réglé par D-015)

**À la livraison**, quel que soit le moyen de paiement.

| Situation | Émission |
|---|---|
| Commande livrée (payée en ligne ou à la livraison) | Automatique, quand la livraison est marquée « livrée » |
| Client entreprise (paiement à échéance) | À la livraison aussi, avec une date d'échéance |
| Annulation avant livraison | Pas de facture |
| Annulation ou retour après livraison | Émission d'un **avoir**, jamais de modification |

Le passage d'une commande à « livrée » publie l'événement `commande.livree`, auquel le module ERP s'abonne pour émettre la facture (ARCHITECTURE §3).

### Les vues en V1

Les quatre vues sont utiles dès la V1 : `v_alertes_stock` et `v_controle_stock` (back-office stock), `v_ventes_mensuelles` et `v_revenus` (KPI de l'ERP, ERP-07 et ERP-08).

---

## 13. Ce qui existe dans la base à l'étape 1

La migration `backend/migrations/versions/0001_etape_1_auth_catalogue_contact.py` crée les tables suivantes, avec les mêmes contraintes que le schéma de référence :

| Table | Données de départ |
|---|---|
| `roles` | Les quatre rôles de la V1 |
| `utilisateurs` | Aucune : le premier administrateur se crée en ligne de commande (README) |
| `journal_audit` | — (ajout seul, protégé par déclencheur) |
| `categories` | Informatique, Réseaux, Bureautique, Agriculture et dix sous-catégories |
| `produits`, `images_produits` | Aucune ; `donnees_demo` ajoute 10 produits d'exemple en développement |
| `demandes_contact` | — |

Plus les deux fonctions communes (`maj_modifie_le`, `interdire_modification`), l'extension `unaccent` et la configuration de recherche `francais_sans_accents`. La migration est **écrite à la main** : l'autogénération d'Alembic ne connaît ni les déclencheurs, ni les index sur expression, ni les données de départ.


## 14. Ce qui s'ajoute à l'étape 2

La migration `0002_etape_2_clients_commandes.py` crée :

| Table | Rôle | Données de départ |
|---|---|---|
| `sequences_documents` | Compteurs `CMD-`, puis `FAC-`, `DEV-`, `BC-` : un par type et par année | — |
| `clients` | Fiche client unique (§4), index uniques sur `lower(email)` et `telephone` | — |
| `zones_livraison` | Frais, seuil de gratuité, délai | Aucune ; `donnees_demo` ajoute 3 zones « (exemple) » |
| `commandes` | En-tête de commande, totaux, statut | — |
| `lignes_commande` | Produit, quantité, **prix et coût copiés** au moment de la commande | — |

Et la colonne `utilisateurs.client_id` (unique) qui relie un compte client à sa fiche.

**Écarts avec le schéma de référence** (reportés dans `schema_reference.sql`, décision D-018) :

| Colonne de `commandes` | Pourquoi |
|---|---|
| `jeton_suivi uuid` | Lien de suivi secret pour une commande sans compte |
| `nom_livraison`, `telephone_livraison` | La personne que le livreur appelle n'est pas forcément le titulaire de la fiche ; une commande sans compte ne modifie jamais une fiche existante |
| `passee_par_id` → `utilisateurs` | Le compte qui a passé la commande : « Mes commandes » ne montre que celles-là |

Reportés à plus tard, avec leurs tables : `commandes.devis_id` (étape 5), `commandes.commercial_id` et `lignes_commande.service_id` (V2). La quantité d'une ligne reste `numeric` (prévue pour les heures de service) mais doit être entière pour un produit.

**Numérotation sans trou.** `core/sequences.py` incrémente le compteur en un seul ordre SQL ; PostgreSQL verrouille la ligne jusqu'à la fin de la transaction. Vérifié avec deux transactions simultanées : la seconde attend la première ; si la première est annulée, la seconde reprend le même numéro. Une séquence PostgreSQL (`GENERATED … IDENTITY`) aurait laissé un trou.

## 15. Ce qui s'ajoute à l'étape 3

La migration `0003_etape_3_paiements_factures.py` crée :

| Objet | Rôle |
|---|---|
| `paiements` | Encaissements d'une commande (acompte, solde) ; `reference_externe` unique |
| `factures` | Factures et avoirs, **ajout seul** (déclencheur `interdire_modification`) |
| Déclencheur `lignes_commande_figees` | Refuse de modifier ou supprimer les lignes d'une commande facturée |

**Écarts avec le schéma de référence** (reportés dans `schema_reference.sql`, décision D-021) :

| Colonne ou règle | Pourquoi |
|---|---|
| `paiements.enregistre_par_id`, `paiements.note` | Qui a saisi l'encaissement (les paiements sont saisis par l'équipe à l'étape 3) |
| `factures.vendeur_snapshot` | NINEA, RCCM et adresse du vendeur au jour de l'émission : changer la configuration ne modifie pas une facture passée |
| `factures.motif` + `CHECK` | Un avoir dit pourquoi il annule la facture |
| `factures.emise_par_id` | Qui a émis le document (vide pour une émission automatique sans auteur) |
| Index unique `factures_un_avoir_par_facture` | Un seul avoir par facture (annulation totale) |

**Pourquoi la facture n'a pas de lignes à elle ?** Dupliquer les lignes de la commande donnerait deux sources de vérité. La commande copie déjà le prix, le coût et le libellé au moment de la vente (§8) ; il suffit d'interdire qu'elles changent après l'émission. Le déclencheur s'en charge, au niveau de la base : même une requête SQL tapée à la main est refusée.

**Le statut de paiement, un résumé.** `commandes.statut_paiement` est recalculé par le service après chaque paiement ou remboursement (`paiements.py`), à partir de la somme des paiements réussis. Il n'est jamais saisi : il ne peut pas contredire la liste.

**Vérifié :** `verification.sql` refuse maintenant aussi la modification des lignes d'une commande facturée et un avoir sans motif (23 refus) ; aller-retour de la migration (0003 → 0002 → 0003) sur la base de test.

## 16. Ce qui s'ajoute à l'étape 4

La migration `0004_etape_4_achats_stock.py` crée :

| Objet | Rôle |
|---|---|
| `fournisseurs`, `produits_fournisseurs` | Fournisseurs et prix d'achat de chaque produit chez chacun (un seul principal) |
| `bons_commande_fournisseur`, `lignes_bon_commande` | Bons de commande `BC-AAAA-NNNNNN` ; `quantite_recue` avance à chaque réception |
| `mouvements_stock` | Toute variation du stock, **ajout seul** |
| Vues `v_alertes_stock`, `v_controle_stock` | Produits à réapprovisionner ; écarts entre la copie et la somme (doit rester vide) |

**Écarts avec le schéma de référence** (reportés dans `schema_reference.sql`, décision D-022) :

| Colonne ou règle | Pourquoi |
|---|---|
| Type `annulation_vente` (positif, ligne de commande obligatoire) | Une commande confirmée puis annulée rend son stock ; ce n'est pas un retour client, la marchandise n'est jamais partie |
| `CHECK (length(trim(motif)) >= 3)` | « x » ou un espace ne sont pas des motifs : la base refuse un ajustement inexpliqué |
| Index `mouvements_ligne_commande_idx` | Retrouver vite ce qui est sorti pour chaque ligne d'une commande que l'on annule |

**Qui écrit dans `mouvements_stock` ?** Un seul module, `erp/stock.py`, et toujours de la même façon : verrouiller les produits (`SELECT … FOR UPDATE OF produits`, dans l'ordre des identifiants), calculer le nouveau stock, refuser s'il devient négatif, ajouter le mouvement, mettre à jour la copie `produits.stock_actuel`, le tout dans **une** transaction. La sortie de stock d'une vente est déclenchée par l'événement `commande.confirmee`, le retour par `commande.annulee`.

**Pourquoi « OF produits » ?** SQLAlchemy charge la catégorie avec le produit par une jointure externe (`LEFT JOIN categories`). PostgreSQL refuse de verrouiller le côté facultatif d'une jointure externe (une ligne qui n'existe peut-être pas). `FOR UPDATE OF produits` précise qu'on ne verrouille que les produits, ce qui est exactement le besoin.

**Coût moyen pondéré.** À chaque réception (ou stock initial) valorisée : `prix_achat_ref = (stock × coût moyen + quantité reçue × prix) / (stock + quantité reçue)`, arrondi au centime. Exemple : 8 routeurs à 26 000 et 4 reçus à 28 000 donnent 12 routeurs à 26 666,67.

**Vérifié :** `verification.sql` contrôle aussi une annulation de vente (stock cohérent) et refuse un motif trop court, une annulation sans ligne de commande et une réception supérieure à la commande (34 « OK » : 8 vérifiés, 26 refusés) ; aller-retour de la migration (0004 → 0003 → 0004) sur la base de test ; 17 tests automatiques dont deux ventes simultanées du dernier article sur deux connexions réelles.

## 17. Ce qui s'ajoute à l'étape 5

La migration `0005_etape_5_gestion.py` crée :

| Objet | Rôle |
|---|---|
| `devis`, `lignes_devis` | Devis `DEV-AAAA-NNNNNN` et leurs lignes (prix, remise, TVA copiés au moment du devis) |
| `commandes.devis_id` (unique) | La commande née d'un devis accepté : un devis, une commande au plus |
| `commandes.livree_le` | Date de livraison, point de départ de l'âge d'une créance |
| `categories_depenses` (11 catégories) | Loyer, électricité et eau, salaires… et **Achats de marchandises** (`charge = false`) |
| `depenses` | Dépenses (ERP-06), avec fournisseur ou bon de commande facultatif et nom du fichier justificatif |
| `revenus_divers` | Subvention, apport, produit exceptionnel (les ventes restent dans `paiements`) |
| Vues `v_revenus`, `v_ventes_mensuelles` | Revenus consolidés (ERP-07) ; CA et marge par mois, datés **à l'heure de Dakar** |
| Vue `v_creances` | Commandes livrées pas entièrement payées : total, payé, reste, date de livraison |

**Écarts avec le schéma de référence** (reportés dans `schema_reference.sql`, décision D-025) :

| Colonne ou règle | Pourquoi |
|---|---|
| `lignes_devis.produit_id NOT NULL`, `UNIQUE (devis_id, produit_id)`, quantité entière | Un devis accepté devient une commande, qui vend toujours des produits entiers ; une ligne par produit évite les doublons à la conversion. Services et lignes libres en V2 |
| `categories_depenses.charge` | Régler des marchandises sort de la caisse mais n'est pas une charge : leur coût entre déjà par le coût des ventes. Sans ce drapeau, le résultat compterait l'achat deux fois |
| `depenses.modifie_le` + déclencheur | Une dépense se corrige (pièce arrivée plus tard, faute de frappe) ; la correction est tracée au journal d'audit |
| `libelle` de 3 caractères au moins (dépenses, revenus) | « x » n'explique rien au contrôle fiscal |
| `commandes.livree_le` + `CHECK (statut <> 'livree' OR livree_le IS NOT NULL)` | L'âge d'une créance part de la livraison. Les commandes déjà livrées ont reçu la date du journal d'audit, à défaut leur dernière modification, **avant** que la contrainte ne soit validée (`NOT VALID` puis `VALIDATE`) |
| `AT TIME ZONE 'Africa/Dakar'` dans les vues | Un paiement horodaté en UTC est rangé au bon jour et au bon mois, quel que soit le fuseau du serveur |

**Le statut « expiré » n'est jamais écrit.** Un devis brouillon ou envoyé dont la date est passée est **affiché** « expiré » : l'application compare `valide_jusqu_au` à la date du jour (`Devis.statut_effectif`). Le filtre « Expiré » de la liste traduit cela en SQL (`statut IN ('brouillon','envoye') AND valide_jusqu_au < aujourd'hui`).

**Les KPI se lisent dans les tables de vérité** (`erp/indicateurs.py`), jamais dans une table de totaux :

| Indicateur | Calcul |
|---|---|
| CA HT | Somme des `lignes_commande.total_ht` des commandes **confirmées** dans la période, non annulées |
| Coût des ventes, marge brute | Σ quantité × `cout_unitaire` copié à la vente ; marge = CA − coût |
| Encaissements | Paiements `reussi` reçus dans la période (TTC) |
| Charges | Dépenses des catégories `charge = true` |
| Résultat | Marge brute + revenus divers − charges |
| Créances | `v_creances`, réparties en tranches d'âge (0-30, 31-60, 61-90, plus de 90 jours depuis `livree_le`) |
| Rotation du stock | Coût des ventes ramené à l'année ÷ valeur actuelle du stock |
| 12 derniers mois | `generate_series` sur 12 mois, puis jointure : un mois sans vente vaut 0 au lieu de disparaître |

**Pièces justificatives.** La colonne `piece_justificative` ne contient qu'un nom généré (`3f2a…c9.pdf`). Le fichier est sur le disque, dans `DOSSIER_PIECES`, jamais exposé directement (SECURITY_GUIDE §3).

**Vérifié :** `verification.sql` joue un devis accepté, transformé en commande livrée et payée en partie (créance de 44 340), deux dépenses dont une hors charges, un revenu divers, et refuse dix nouvelles opérations interdites (47 « OK » : 11 vérifiés, 36 refusés) ; aller-retour de la migration (0005 → 0004 → 0005) sur la base de test ; 19 tests automatiques de l'étape 5 (171 au total).

## 18. Étape 6 : sauvegarde et restauration

L'étape 6 ne change pas le schéma (toujours `0005`). Elle ajoute la protection des données (D-027, [DEPLOIEMENT.md](DEPLOIEMENT.md) §6 et §7) :

| Quoi | Comment |
|---|---|
| Sauvegarde | Chaque nuit, `pg_dump --format=custom --no-owner` (toute la base) + photos + pièces, chiffrés avec age ; 14 quotidiennes, 12 mensuelles, copie hors du serveur |
| Témoin | `manifeste.txt` : version du schéma (`alembic_version`), nombre de lignes de **chaque** table, nombre de fichiers |
| Test | `tester_restauration.sh` restaure dans une base temporaire `em2d_test_restauration` avec `pg_restore --exit-on-error`, compare au manifeste, puis la supprime |
| Restauration | `restaurer.sh` : refuse de démarrer si une connexion est ouverte sur la base, `dropdb --force` + `createdb` + `pg_restore`, puis l'API applique les migrations manquantes au démarrage |

Pourquoi le format « custom » plutôt qu'un fichier SQL : il est compressé, et `pg_restore` peut restaurer une seule table (par exemple `depenses` effacées par erreur) sans toucher au reste.

**Vérifié :** sauvegarde d'une base de production réelle (25 tables, 39 lignes, 2 fichiers), test de restauration identique au manifeste ; échec net avec une mauvaise clé et avec une archive modifiée d'un octet ; destruction complète des volumes puis restauration : produit, photo et pièce revenus.

## 19. Mesure d'audience (D-029)

La migration `0006_audience.py` crée une seule table, **`visites`**. Chaque ligne est un événement : une page vue (`vue`), un ajout au panier (`ajout_panier`) ou une commande passée (`commande`).

| Colonne | Contenu | Remarque |
|---|---|---|
| `cree_le` | Horodatage (UTC) | Rangé au jour de Dakar dans les requêtes |
| `visiteur` | Empreinte de 16 caractères | `sha256(sel du jour \| IP \| navigateur)`. Le sel change chaque jour : l'empreinte ne relie pas deux jours, et l'IP n'est jamais stockée |
| `chemin`, `type_page` | `/produits/routeur-wifi-6`, `produit` | `/suivi/<jeton>` est enregistré `/suivi` : le jeton est un secret |
| `produit_id`, `categorie` | Produit et rayon consultés | `ON DELETE SET NULL` : supprimer un produit garde son trafic |
| `recherche`, `resultats` | Texte cherché (minuscules, 100 caractères au plus), nombre de résultats | `resultats = 0` alimente « recherches sans résultat » |
| `source`, `referent`, `campagne` | `moteur`, `google.com`, `ramadan` | Le **domaine** d'origine seulement, jamais l'adresse complète |
| `appareil` | `mobile`, `tablette`, `ordinateur` | Déduit de la largeur d'écran, à défaut du navigateur |

**Une visite** = un couple (jour à Dakar, `visiteur`). Sa source est la première source non `interne` de la journée.

**Pourquoi un index BRIN sur `cree_le`.** La table ne reçoit que des ajouts, dans l'ordre du temps : les lignes d'un même jour sont voisines sur le disque. Un BRIN (*Block Range INdex*) retient, pour chaque groupe de 128 pages, la date minimale et maximale. Pour « du 1er au 30 novembre », PostgreSQL ne lit que les groupes concernés. Il pèse quelques kilo-octets, contre plusieurs mégaoctets pour un B-tree, et ne ralentit presque pas les insertions.

Pour qu'il serve, les requêtes bornent **la colonne elle-même** avec des horodatages : `cree_le >= '2026-11-01 00:00+00'`. Écrire `(cree_le AT TIME ZONE 'Africa/Dakar')::date >= …` empêcherait PostgreSQL d'utiliser l'index. La conversion au jour de Dakar se fait **après** le filtre.

**Indicateurs** (`audience/indicateurs.py`) : deux CTE servent de base à toutes les questions.
- `ev` : les événements de la période, avec leur jour à Dakar.
- `visites_jour` : une ligne par visite. `bool_or(type_page = 'produit')` indique si elle a vu une fiche, `count(*) FILTER (WHERE evenement = 'vue')` donne ses pages vues, et `(array_agg(source ORDER BY cree_le) FILTER (WHERE source <> 'interne'))[1]` sa source.
- L'entonnoir, le rebond (1 page vue) et la conversion se lisent dans `visites_jour`.
- La courbe et les heures passent par `generate_series`, pour que les jours et les heures sans visite valent 0.

**Conservation.** `sauvegarde/scripts/purger.sh` exécute chaque nuit, après la sauvegarde, `DELETE FROM visites WHERE cree_le < now() - interval '13 months'`. Les archives de sauvegarde gardent l'état antérieur jusqu'à leur propre rotation (12 mois pour les mensuelles).

**Vérifié :**
- aller-retour de la migration 0006 → 0005 → 0006 ;
- 16 tests automatiques (189 au total) ;
- `donnees_demo.py` : 60 jours simulés, environ 7 000 événements, tableau de bord sur 30 jours, avec la comparaison à la période précédente, calculé en 80 ms environ.

## 20. Recherche tolérante (D-030)

La migration `0007_recherche_tolerante.py` active l'extension **pg_trgm** et ajoute deux fonctions et deux index :

| Objet | Rôle | Exemple |
|---|---|---|
| `normaliser(t)` | Minuscules, sans accents, sans tirets | `Câble Wi-Fi` → `cable wifi` |
| `compacter(t)` | Normalisé, lettres et chiffres seuls | `TP-Link RES-0001` → `tplinkres0001` |
| `produits_compact_idx` | GIN trigrammes sur `compacter(nom ‖ marque ‖ reference)` | sert `LIKE '%tplink%'` |
| `produits_mots_idx` | GIN trigrammes sur `normaliser(nom ‖ marque ‖ description)` | sert `~ '\mwifi\M'` (mot entier) et `'imprimente' <% …` (mot ressemblant) |

**Un trigramme**, c'est une suite de 3 caractères. pg_trgm découpe chaque mot, entouré d'espaces : « sol » donne `"  s"`, `" so"`, `"sol"`, `"ol "`. Deux textes qui partagent beaucoup de trigrammes se ressemblent. `word_similarity('imprimente', 'imprimante laser')` vaut 0,57, et l'opérateur `<%` est vrai au-dessus du seuil `pg_trgm.word_similarity_threshold` (0,55, fixé par `SET LOCAL` pour la transaction).

**Pourquoi `IMMUTABLE`.** On ne peut indexer une expression que si elle donne toujours le même résultat pour la même entrée. `unaccent()` n'est déclarée que `STABLE`, parce que son dictionnaire pourrait changer. En l'appelant avec le dictionnaire nommé (`'public.unaccent'::regdictionary`) dans une fonction à nous, on prend cet engagement nous-mêmes. Si on modifiait un jour le dictionnaire, il faudrait reconstruire les index (`REINDEX`).

**Correspondance exacte de l'expression.** Comme pour le plein texte (§ étape 1), le service (`TEXTE_COMPACT`, `TEXTE_MOTS`) écrit la même expression que l'index, constantes comprises (`literal_column`). Sinon PostgreSQL ne reconnaît pas l'index.

**Vérifié :**
- `EXPLAIN` avec `enable_seqscan = off` : `Bitmap Index Scan` sur les deux index pour `LIKE`, `~` et `<%` ;
- aller-retour de la migration 0007 → 0006 → 0007 ;
- 6 nouveaux tests (195 au total).

---

## 21. Sessions révocables (D-032)

La migration `0008_sessions_connexion.py` crée la table `sessions_connexion`. Les jetons JWT portent l'identifiant de leur session (`sid`) ; l'API relit la ligne à chaque appel.

| Colonne | Type | Règle |
|---|---|---|
| `id` | uuid | Clé primaire, aléatoire : c'est le `sid` des jetons |
| `utilisateur_id` | → `utilisateurs` | `ON DELETE CASCADE` |
| `jeton_courant` | uuid | `jti` du **seul** jeton de renouvellement valable |
| `jeton_precedent` | uuid | Le `jti` d'avant, toléré 60 s (renouvellements simultanés) |
| `adresse_ip` | inet | Adresse à la connexion (enquête en cas de réutilisation) |
| `cree_le`, `renouvelee_le` | timestamptz | Connexion, dernier renouvellement (= `iat` du jeton courant) |
| `expire_le` | timestamptz | `min(renouvelee_le + 7 jours, cree_le + 30 jours)` ; `CHECK (expire_le > cree_le)` |
| `revoquee_le`, `motif` | timestamptz, text | `motif` ∈ `deconnexion`, `deconnexion_partout`, `reutilisation`, `desactivation` ; `CHECK` : les deux sont remplis ensemble ou pas du tout |

**Index.**
- `sessions_connexion_actives_idx (utilisateur_id) WHERE revoquee_le IS NULL` : un index **partiel**. « Déconnecter partout » et la désactivation cherchent seulement les sessions actives d'un compte ; les sessions fermées, de loin les plus nombreuses avec le temps, n'y entrent pas.
- `sessions_connexion_expire_idx (expire_le)` : sert la purge.

**Ni ajout seul ni journal d'audit pour chaque renouvellement.** La table change toutes les 15 minutes par visiteur connecté ; seuls les événements de sécurité (réutilisation, « partout ») vont au journal d'audit.

**Purge.** `sauvegarde/scripts/purger.sh` supprime les sessions terminées (expirées ou révoquées) depuis plus de 30 jours.

**Vérifié :**
- aller-retour de la migration 0008 → 0007 → 0008 ;
- les deux `CHECK` ont arrêté un test mal écrit (une session expirée avant d'avoir été créée) ;
- 13 nouveaux tests (209 au total).

---

## 22. Double authentification (D-034)

La migration `0009_double_authentification.py` ajoute trois colonnes à `utilisateurs`, crée `codes_secours` et ajoute le motif `double_auth` à `sessions_connexion`.

**Colonnes de `utilisateurs`.**

| Colonne | Type | Règle |
|---|---|---|
| `totp_secret` | text | Secret partagé avec le téléphone, **chiffré** (Fernet, clé dérivée de `JWT_CLE`). Rempli dès l'affichage du QR code |
| `totp_active_le` | timestamptz | `NULL` tant que le premier code n'est pas confirmé : c'est **elle** qui dit si la double authentification est active |
| `totp_dernier_pas` | bigint | Numéro de la tranche de 30 s du dernier code accepté : un code n'est accepté que si son pas est **plus grand** (anti-rejeu) |

`CHECK utilisateurs_totp_ck (totp_active_le IS NULL OR totp_secret IS NOT NULL)` : pas de double authentification active sans secret. L'inverse est permis : pendant l'activation, le secret existe déjà mais n'est pas confirmé.

**Table `codes_secours`.**

| Colonne | Type | Règle |
|---|---|---|
| `id` | bigint | Identité |
| `utilisateur_id` | → `utilisateurs` | `ON DELETE CASCADE` |
| `empreinte` | text | SHA-256 du code normalisé (sans tiret, en majuscules) ; `CHECK (empreinte ~ '^[0-9a-f]{64}$')` : un code en clair ne peut pas y entrer par erreur |
| `cree_le`, `utilise_le` | timestamptz | `utilise_le` rempli quand le code sert : il ne servira plus |

`UNIQUE (utilisateur_id, empreinte)`. On régénère en supprimant les 10 lignes du compte et en en créant 10 nouvelles.

**Pourquoi SHA-256 et pas Argon2 comme les mots de passe ?** Un code de secours est tiré au hasard dans 29¹⁰ ≈ 4 × 10¹⁴ possibilités. Une empreinte lente sert à protéger les secrets **devinables** (les mots de passe choisis par des humains) ; ici, essayer toutes les valeurs reste hors de portée même avec SHA-256. On peut alors retrouver le code par un simple `WHERE empreinte = …`.

**Motif `double_auth`** dans `sessions_connexion.motif` : sessions fermées par l'activation (les **autres** sessions du compte) ou par une réinitialisation. Le retour arrière de la migration les renomme `desactivation`.

**Vérifié :** aller-retour 0009 → 0008 → 0009 ; 26 nouveaux tests (263 au total).

## 23. Les fichiers suivent la transaction (D-035)

Aucune table ni migration : c'est une **règle d'écriture** pour toute colonne qui contient un chemin de fichier (`images_produits.url`, `depenses.piece_justificative`).

PostgreSQL annule tout en cas d'erreur ; le disque n'annule rien. Une opération qui touche **une ligne et un fichier** doit donc décider qui fait foi. Ici, **la base fait foi, le disque la suit** :

| Opération | Ordre | Si la transaction échoue |
|---|---|---|
| Ajouter un fichier | 1. écriture **atomique** (temporaire + `fsync` + `os.replace`) ; 2. `annuler_si_rollback(db, chemin)` ; 3. ligne + `commit` | le nouveau fichier est effacé : pas d'orphelin |
| Supprimer un fichier | 1. `effacer_apres_commit(db, chemin)` ; 2. ligne supprimée ou mise à jour + `commit` | l'ancien fichier **reste** : la ligne, toujours là, pointe vers un fichier qui existe |
| Remplacer | les deux à la fois | ni orphelin, ni pièce perdue |

Mécanisme (`core/fichiers.py`) :
- deux listes de chemins dans `session.info` (un dictionnaire libre que SQLAlchemy attache à chaque session) ;
- l'événement `after_commit` efface la liste « après commit » et oublie la liste « si annulé » ;
- l'événement `after_transaction_end` (transaction **racine** seulement : un point de sauvegarde `begin_nested` ne décide rien) efface la liste « si annulé » s'il reste quelque chose. Il couvre le `rollback()` **et** le simple `close()` sans commit, ce qui arrive quand `get_db` ferme la session après une exception.

Un fichier impossible à effacer **après** un commit réussi est signalé au journal technique sans faire échouer la requête : un fichier de trop sur le disque vaut mieux qu'une erreur pour une opération qui a réussi.

Ce n'est pas une vraie transaction à deux phases (une coupure de courant entre le commit et l'effacement laisse un fichier de trop) ; c'est le compromis courant quand la base et le disque sont deux systèmes séparés. Un nettoyage des fichiers que plus aucune ligne ne référence pourrait s'ajouter au script de purge si cela arrivait.

---

## 24. Fiches des ordinateurs portables (D-039)

La migration `0010_fiches_portables.py` ajoute une table liée **1-1** aux produits :

| Colonne | Type | Règle |
|---|---|---|
| `produit_id` | `bigint` | **clé primaire et clé étrangère** vers `produits(id)`, `ON DELETE CASCADE` : au plus une fiche par produit |
| `etat` | `text` | `CHECK (etat IN ('neuf', 'reconditionne'))` |
| `systeme` | `text` | `CHECK (systeme IN ('pc', 'mac'))` |
| `usages` | `text[]` | au moins un élément, et seulement `gaming`, `maison`, `bureau`, `creation`, `donnees` |
| `poids_kg` | `numeric(3,1)` | facultatif, > 0 |
| `autonomie_h` | `smallint` | facultatif, de 1 à 48 |

**Un tableau PostgreSQL** (`text[]`) range plusieurs usages dans une seule colonne. La contrainte s'écrit avec deux opérateurs de tableaux :

```sql
CHECK (
    cardinality(usages) >= 1                                              -- nombre d'éléments
    AND usages <@ ARRAY['gaming', 'maison', 'bureau', 'creation', 'donnees']  -- « est contenu dans »
)
```

**Pourquoi une table à part ?** Seuls les portables ont ces données. Cinq colonnes sur `produits` resteraient vides presque partout, et rien n'empêcherait de donner un « usage » à un routeur. La relation SQLAlchemy est `uselist=False` (un objet, pas une liste) avec `cascade="all, delete-orphan"` : `produit.fiche_portable = None` **supprime** la ligne.

**Où se lit la fiche ?** Le guide (`GET /api/guide-portable`) fait une **jointure interne** : seuls les produits qui ont une fiche, publiés, actifs et en stock. Le guide renvoie tous ceux qui remplissent les 4 critères (D-040). Le score est calculé en Python sur ces quelques lignes (voir D-039 pour la règle).

**Vérifié :**
- 30 tests, dont un `UPDATE` écrit à la main, refusé par la contrainte `CHECK` ;
- `python -m app.modules.catalogue.donnees_demo` ajoute 5 portables de démonstration et 6 fiches.
