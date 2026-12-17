# EM2D Innovation

Plateforme numérique sénégalaise réunissant la boutique en ligne (informatique, réseaux, bureautique, agriculture), un ERP, un CRM, l'analyse de données et, à terme, des agents IA.

> **État : étape 5 terminée.** Les clients commandent avec ou sans compte et voient la disponibilité de chaque produit (un produit à zéro ne se commande pas). L'équipe gère fournisseurs, bons de commande, réceptions et stock (D-022), saisit les ventes du magasin, encaisse les paiements et émet les factures PDF à la livraison (D-021). Elle fait aussi des **devis** (PDF, remises, transformés en commande quand le client accepte), et le comptable saisit les **dépenses** avec leur pièce justificative et les **revenus divers**. Le tableau de bord **Finances** donne le chiffre d'affaires, la marge, le résultat, les créances par ancienneté et la rotation du stock, comparés à la période précédente, avec export **Excel** et **PDF** (D-025). Prochaine étape : mise en production (étape 6). **La V1 réunit la boutique et l'ERP, factures comprises** (D-013, D-015) ; CRM, services et IA viendront en V2.

## Démarrage rapide

Prérequis installés ([docs/PREREQUIS_INSTALLATION.md](docs/PREREQUIS_INSTALLATION.md)), puis :

```bash
docker compose up --build
```

La première fois, dans un second terminal :

```bash
docker compose exec backend python -m app.modules.auth.creer_admin
```

```bash
docker compose exec backend python -m app.modules.catalogue.donnees_demo
```

La première commande crée ton compte administrateur (le mot de passe ne s'affiche pas pendant la saisie). La seconde ajoute 10 produits, 3 zones de livraison, un fournisseur et un stock initial d'exemple (dont un produit en rupture et deux « Plus que N »), en développement uniquement (les vraies zones se créent dans le back-office, menu Livraison).

Factures : en développement, `docker-compose.yml` fournit un NINEA et un RCCM « EXEMPLE ». Les vraies valeurs (et l'adresse, le téléphone de l'entreprise) se mettent dans `.env` : voir `.env.example` et D-021.

| Adresse | Contenu |
|---|---|
| <http://localhost:3000> | La boutique |
| <http://localhost:3000/admin> | Le back-office |
| <http://localhost:8000/docs> | Documentation interactive de l'API |
| <http://localhost:8000/api/sante> | État de santé (API, base, cache) |

Tests : `docker compose exec backend pytest` (152 tests, sur une base PostgreSQL de test créée automatiquement).

## Stack technique

| Couche | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Shadcn/UI |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Base de données | PostgreSQL |
| Cache / files | Redis |
| Infrastructure | Docker, Docker Compose |

## Par où commencer

1. **Installer l'environnement** : [docs/PREREQUIS_INSTALLATION.md](docs/PREREQUIS_INSTALLATION.md)
2. **Vérifier l'installation** : `bash scripts/verifier_prerequis.sh` (ou `scripts\verifier_prerequis.ps1` sous Windows)
3. **Apprendre Python avec les exemples du projet** : [docs/ROADMAP_PYTHON.md](docs/ROADMAP_PYTHON.md)
4. **Comprendre le projet** : [docs/EM2D_ACADEMY.md](docs/EM2D_ACADEMY.md) (une leçon par étape)

## Documentation

| Document | Contenu |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Services, organisation du code, modules, événements, conventions d'API |
| [DATABASE.md](docs/DATABASE.md) | Modèle de données : 31 tables, règles protégées par la base, script de vérification |
| [SECURITY_GUIDE.md](docs/SECURITY_GUIDE.md) | Connexion, rôles, protections en place (commande et panier compris), liste avant la mise en production |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Analyse des palettes, couleurs, typographie, composants shadcn/ui adaptés |
| [DECISIONS.md](docs/DECISIONS.md) | Les choix importants et leurs raisons |
| [EM2D_ACADEMY.md](docs/EM2D_ACADEMY.md) | Leçons pédagogiques, étape par étape |
| [ROADMAP_PYTHON.md](docs/ROADMAP_PYTHON.md) | Apprentissage du langage Python |
| [PREREQUIS_INSTALLATION.md](docs/PREREQUIS_INSTALLATION.md) | Installation du poste de travail |

## Organisation du dépôt

```
em2d_innovation/
├── docker-compose.yml   # les 4 services : frontend, backend, db, redis
├── .env.example         # modèle de configuration
├── backend/             # API FastAPI (monolithe modulaire)
├── frontend/            # site Next.js
├── docs/                # documentation et leçons
└── scripts/             # vérification des prérequis
```

Détail : [ARCHITECTURE.md §2.1](docs/ARCHITECTURE.md#21-organisation-du-dépôt).

## Planification

### V1 : boutique + ERP (décision D-013)

La boutique passe en premier, pour avoir des ventes réelles le plus tôt possible ; l'ERP vient ensuite.

| Étape | Contenu | Résultat utilisable |
|---|---|---|
| 0 ✓ | Palette, architecture, modèle de données, squelette Docker | Dépôt prêt, décisions tracées |
| 1 ✓ | Connexion et rôles, catalogue (catégories, produits, photos), recherche et filtres, pages vitrine, formulaire de contact | Vitrine en ligne, catalogue géré depuis le back-office |
| 2 ✓ | Panier, commande avec ou sans compte, fiche client unique, zones et frais de livraison | Les clients peuvent commander |
| 3 ✓ | Paiements saisis (espèces, Wave, Orange Money, virement, chèque), **factures PDF émises à la livraison**, avoirs (D-015, D-021). Paiement en ligne Wave / Orange Money : dès l'ouverture des comptes marchands | Boutique opérationnelle, factures conformes (dès l'obtention du NINEA et du RCCM) |
| 4 ✓ | ERP achats et stock : fournisseurs et prix d'achat, bons de commande, réception partielle ou totale, mouvements, alertes, inventaire initial, ventes saisies en interne, stock bloquant en boutique (D-022) | Gestion quotidienne du stock |
| 5 ✓ | ERP gestion : devis transformables en commande, dépenses avec pièce justificative, revenus divers, KPI (CA, marge, résultat, rotation, créances), rapports PDF et Excel (D-025) | Pilotage de l'activité |
| 6 | Mise en production : nom de domaine, HTTPS, sauvegardes testées | **V1 en ligne** |

### V2 et suite

| Contenu | Résultat |
|---|---|
| CRM : leads, interactions, relances, pipeline | Suivi commercial |
| Services : maintenance, réseaux, interventions (ERP-12) | Offres de services |
| Analytics avancés : prévisions, performance commerciale | Pilotage par la donnée |
| Agents IA | Automatisation assistée |
| Agriculture intelligente | Offres sectorielles |
