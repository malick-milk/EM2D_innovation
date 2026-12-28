# EM2D Innovation

Plateforme numérique sénégalaise réunissant la boutique en ligne (informatique, réseaux, bureautique, agriculture), un ERP, un CRM, l'analyse de données et, à terme, des agents IA.

> **État : étape 6 terminée, V1 prête à mettre en ligne.** Les clients commandent avec ou sans compte et voient la disponibilité de chaque produit (un produit à zéro ne se commande pas). L'équipe gère fournisseurs, bons de commande, réceptions et stock (D-022), saisit les ventes du magasin, encaisse les paiements et émet les factures PDF à la livraison (D-021). Elle fait aussi des **devis** (PDF, remises, transformés en commande quand le client accepte), et le comptable saisit les **dépenses** avec leur pièce justificative et les **revenus divers**. Le tableau de bord **Finances** donne le chiffre d'affaires, la marge, le résultat, les créances par ancienneté et la rotation du stock, comparés à la période précédente, avec export **Excel** et **PDF** (D-025). La **mise en production** est prête (D-027) : HTTPS automatique avec Caddy, seul service exposé, sauvegardes quotidiennes chiffrées avec restauration testée, intégration continue. Il reste à louer le serveur et le nom de domaine, puis à suivre [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md). **La V1 réunit la boutique et l'ERP, factures comprises** (D-013, D-015) ; CRM, services et IA viendront en V2.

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

Tests : `docker compose exec backend pytest` (288 tests, sur une base PostgreSQL de test créée automatiquement). Ils tournent aussi sur GitHub à chaque envoi (onglet « Actions »).

**Mise en production** : [docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md) (serveur, nom de domaine, HTTPS, sauvegardes, restauration).

## Stack technique

| Couche | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Shadcn/UI |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic |
| Base de données | PostgreSQL |
| Cache / files | Redis |
| Infrastructure | Docker, Docker Compose, Caddy (HTTPS), age + rclone (sauvegardes), GitHub Actions |

## Par où commencer

1. **Installer l'environnement** : [docs/PREREQUIS_INSTALLATION.md](docs/PREREQUIS_INSTALLATION.md)
2. **Vérifier l'installation** : `bash scripts/verifier_prerequis.sh` (ou `scripts\verifier_prerequis.ps1` sous Windows)
3. **Apprendre Python avec les exemples du projet** : [docs/ROADMAP_PYTHON.md](docs/ROADMAP_PYTHON.md)
4. **Comprendre le projet** : [docs/EM2D_ACADEMY.md](docs/EM2D_ACADEMY.md) (une leçon par étape)
5. **Mettre à jour son poste** après de nouvelles modifications : `bash scripts/mettre_a_jour.sh` (ou `powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1` sous Windows). Le script fait le `git pull` puis lance **seulement** ce qu'il faut : rien pour du code (rechargement à chaud), redémarrage du backend pour une migration, reconstruction d'image pour une nouvelle dépendance. Il reconstruit aussi une image qui ne correspond plus aux dépendances actuelles (la première fois : les deux). Option `--essai` (`-Essai`) pour voir sans rien changer, `--tout` (`-Tout`) pour tout reconstruire (D-038).

## Documentation

| Document | Contenu |
|---|---|
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Services, organisation du code, modules, événements, conventions d'API |
| [DATABASE.md](docs/DATABASE.md) | Modèle de données : 31 tables, règles protégées par la base, script de vérification |
| [SECURITY_GUIDE.md](docs/SECURITY_GUIDE.md) | Connexion (sessions révocables, double authentification), rôles, protections en place (production comprise), liste de contrôle de mise en ligne |
| [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) | Analyse des palettes, couleurs, typographie, composants shadcn/ui adaptés |
| [DECISIONS.md](docs/DECISIONS.md) | Les choix importants et leurs raisons |
| [EM2D_ACADEMY.md](docs/EM2D_ACADEMY.md) | Leçons pédagogiques, étape par étape |
| [ROADMAP_PYTHON.md](docs/ROADMAP_PYTHON.md) | Apprentissage du langage Python |
| [PREREQUIS_INSTALLATION.md](docs/PREREQUIS_INSTALLATION.md) | Installation du poste de travail |
| [DEPLOIEMENT.md](docs/DEPLOIEMENT.md) | Mise en production pas à pas : serveur, DNS, HTTPS, sauvegardes, restauration, mises à jour |

## Organisation du dépôt

```
em2d_innovation/
├── docker-compose.yml       # développement : frontend, backend, db, redis
├── docker-compose.prod.yml  # production : + caddy, sauvegarde (D-027)
├── .env.example             # modèle de configuration (développement et production)
├── caddy/                   # Caddyfile : HTTPS, en-têtes de sécurité, photos
├── sauvegarde/              # image et scripts de sauvegarde / restauration
├── .github/workflows/       # intégration continue
├── backend/             # API FastAPI (monolithe modulaire)
├── frontend/            # site Next.js
├── docs/                # documentation et leçons
└── scripts/             # vérification des prérequis, mise à jour du poste (D-038)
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
| 6 ✓ | Mise en production : HTTPS (Caddy), images de production, réseau interne, sauvegardes chiffrées et restauration testée, intégration continue, guide de déploiement (D-027) | **V1 prête à mettre en ligne** (serveur et domaine à louer) |
| 6 bis ✓ | Parcours d'achat : en-tête mobile compact, 2 produits par ligne sur téléphone, tri et filtre « en stock », barre d'achat mobile, produits similaires, quantités « − n + », étapes de commande (D-028) | Boutique plus simple au téléphone |
| 6 ter ✓ | Audience du site, sans cookie ni donnée personnelle : visites, sources, appareils, heures, entonnoir d'achat, produits vus et ajoutés, recherches sans résultat ; purge à 13 mois (D-029) | Savoir d'où viennent les clients et où ils s'arrêtent |
| 6 quater ✓ | Recherche tolérante : « wifi » trouve « Wi-Fi », fautes de frappe pardonnées, références avec ou sans tiret, tri par pertinence (pg_trgm, D-030) | Moins de recherches sans résultat |
| 6 quinquies ✓ | Sécurité avant la mise en ligne : politique de sécurité du contenu (D-031), sessions révocables avec rotation des jetons (D-032), échecs comptés par compte, mots de passe courants refusés, page Sécurité (D-033), double authentification TOTP pour l'équipe avec codes de secours (D-034) | Un mot de passe deviné, volé ou une session copiée ne suffit plus |
| 6 sexies ✓ | Robustesse : ressources toujours fermées (`with`, `finally`), erreurs en trois catégories, 500 avec **référence d'incident** et journal technique, fichiers liés aux transactions, délais et corps de réponse libérés côté Next.js, arrêt propre des conteneurs (D-035) | Plus de pièce justificative perdue ; une erreur signalée se retrouve en une commande |
| 6 septies ✓ | En-tête de la boutique : recherche épurée, icônes nommées, menu « Tous nos produits » (rayons, sous-catégories, produits), liens rapides Votre portable, Nouveautés, Services, Promos, Aide ; tiroir sur téléphone ; pages Aide, Services et Promos (D-036) | Tout le catalogue à un clic, sur ordinateur comme au téléphone |
| 6 octies ✓ | « Votre portable » : hero « Garantie 2 ans sur tous les PC et Mac neufs », guide en 4 étapes (état, système, usage, mobilité) qui montre **tous** les portables en stock adaptés, du moins cher au plus cher (D-040), fiche portable dans le back-office et sur la fiche produit (D-039) | Le client trouve le bon portable sans connaître les fiches techniques |

### V2 et suite

| Contenu | Résultat |
|---|---|
| CRM : leads, interactions, relances, pipeline | Suivi commercial |
| Services : maintenance, réseaux, interventions (ERP-12) | Offres de services |
| Analytics avancés : prévisions, performance commerciale | Pilotage par la donnée |
| Agents IA | Automatisation assistée |
| Agriculture intelligente | Offres sectorielles |
