# EM2D Innovation

Plateforme numérique sénégalaise réunissant la boutique en ligne (informatique, réseaux, bureautique, agriculture), un ERP, un CRM, l'analyse de données et, à terme, des agents IA.

> **État : étape 0 (préparation).** Le dépôt contient pour l'instant la documentation de démarrage. Le code arrive à l'étape 1 (site corporate + catalogue).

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

## Organisation du dépôt

```
em2d-innovation/
├── docs/
│   ├── PREREQUIS_INSTALLATION.md   # ce qu'il faut installer, pas à pas
│   └── ROADMAP_PYTHON.md           # apprentissage Python : concepts, exemples, exercices
├── scripts/
│   ├── verifier_prerequis.sh       # vérification automatique (macOS / Linux / WSL)
│   └── verifier_prerequis.ps1      # vérification automatique (Windows)
├── backend/                        # (étape 1) API FastAPI
└── frontend/                       # (étape 1) site Next.js
```

## Planification

| Étape | Contenu | Résultat utilisable |
|---|---|---|
| 0 | Cahier des charges, palette, architecture, modèle de données, squelette Docker | Dépôt prêt, décisions tracées |
| 1 | Site corporate + catalogue produits | Vitrine en ligne |
| 2 | ERP minimal : produits, fournisseurs, stock, ventes | Gestion quotidienne possible |
| 3 | Commandes en ligne, paiements, livraisons | Boutique opérationnelle |
| 4 | CRM, liaison avec ERP et boutique | Suivi client complet |
| 5 | Analytics et reporting | Pilotage par la donnée |
| 6 | Agents IA | Automatisation assistée |
| 7 | Services avancés : réseau, agriculture intelligente | Offres sectorielles |
