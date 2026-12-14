# EM2D Innovation

Plateforme numérique sénégalaise réunissant la boutique en ligne (informatique, réseaux, bureautique, agriculture), un ERP, un CRM, l'analyse de données et, à terme, des agents IA.

> **État : étape 0 (socle technique).** Les quatre services démarrent ensemble et la page d'accueil affiche leur état. Prochaine étape : catalogue produits. **La V1 réunit la boutique et l'ERP, factures comprises** (décision D-013) ; CRM, services et IA viendront en V2.

## Démarrage rapide

Prérequis installés ([docs/PREREQUIS_INSTALLATION.md](docs/PREREQUIS_INSTALLATION.md)), puis :

```bash
docker compose up --build
```

| Adresse | Contenu |
|---|---|
| <http://localhost:3000> | Le site |
| <http://localhost:8000/docs> | Documentation interactive de l'API |
| <http://localhost:8000/api/sante> | État de santé (API, base, cache) |

Tests : `docker compose exec backend pytest`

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
| [DATABASE.md](docs/DATABASE.md) | Modèle de données : 30 tables, règles protégées par la base, script de vérification |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Analyse des palettes, couleurs, typographie, composants |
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
| 1 | Connexion et rôles, catalogue (catégories, produits, photos, stock), recherche et filtres, pages vitrine, formulaire de contact | Vitrine en ligne, catalogue géré depuis le back-office |
| 2 | Panier, commande avec ou sans compte, fiche client unique, zones et frais de livraison | Les clients peuvent commander |
| 3 | Paiement à la livraison puis Wave / Orange Money, suivi de commande, **factures et avoirs** | Boutique opérationnelle, factures conformes |
| 4 | ERP achats et stock : fournisseurs, bons de commande, réception, mouvements, alertes, ventes saisies en interne | Gestion quotidienne du stock |
| 5 | ERP gestion : devis, dépenses, revenus, KPI (CA, marge, rotation, créances), rapports PDF et Excel | Pilotage de l'activité |
| 6 | Mise en production : nom de domaine, HTTPS, sauvegardes testées | **V1 en ligne** |

### V2 et suite

| Contenu | Résultat |
|---|---|
| CRM : leads, interactions, relances, pipeline | Suivi commercial |
| Services : maintenance, réseaux, interventions (ERP-12) | Offres de services |
| Analytics avancés : prévisions, performance commerciale | Pilotage par la donnée |
| Agents IA | Automatisation assistée |
| Agriculture intelligente | Offres sectorielles |
