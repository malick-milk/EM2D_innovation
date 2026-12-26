# Prérequis d'installation — EM2D Innovation

Ce guide liste **tout ce qu'il faut installer sur ton ordinateur** avant d'écrire la première ligne de code du projet.
Il suit la stack imposée par le cahier des charges (section 7.1) :

| Couche | Technologies | Ce qu'il faut installer |
|---|---|---|
| Frontend | Next.js, React, TypeScript, Tailwind CSS, Shadcn/UI | **Node.js** (avec npm) |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic | **Python** |
| Base de données | PostgreSQL | Rien en local : tourne dans **Docker** |
| Cache / files | Redis | Rien en local : tourne dans **Docker** |
| Infrastructure | Docker, Docker Compose | **Docker Desktop** (ou Docker Engine sous Linux) |
| Code source | — | **Git** + un compte GitHub |
| Éditeur | — | **VS Code** + extensions |

> **Pourquoi PostgreSQL et Redis dans Docker plutôt qu'installés directement ?**
> Le critère d'acceptation n°1 du cahier dit : « `docker compose up` démarre tous les services actifs sans intervention manuelle ».
> Si la base tourne dans un conteneur, elle a exactement la même version chez toi, sur un futur serveur et chez un futur collaborateur.
> Tu n'as rien à configurer à la main, et tu peux la supprimer/recréer en une commande.

---

## 0. Configuration minimale de l'ordinateur

| Élément | Minimum | Conseillé |
|---|---|---|
| Mémoire vive (RAM) | 8 Go | 16 Go (Docker + navigateur + VS Code consomment beaucoup) |
| Espace disque libre | 20 Go | 40 Go |
| Système | Windows 10/11 64 bits, macOS 13+, Ubuntu 22.04+ | Windows 11 avec **WSL 2**, ou macOS, ou Ubuntu |
| Virtualisation | Activée dans le BIOS (pour Docker) | — |

> **Connexion lente ?** Le cahier note une connectivité variable (section 13). Les installations ci-dessous téléchargent environ 3 à 4 Go au total (Docker Desktop et les images PostgreSQL/Redis sont les plus lourds). Lance-les quand la connexion est bonne.

---

## 1. Git — gérer les versions du code

**À quoi ça sert :** enregistrer l'historique de chaque modification et l'envoyer sur GitHub (le cahier exige un « dépôt versionné », section 12).

| Système | Installation |
|---|---|
| Windows | Télécharger sur <https://git-scm.com/download/win> puis installer avec les options par défaut |
| macOS | `xcode-select --install` (ou `brew install git`) |
| Ubuntu | `sudo apt update && sudo apt install git` |

Configuration (une seule fois, avec **ton** nom et **ton** e-mail GitHub) :

```bash
git config --global user.name "Ton Nom"
```

```bash
git config --global user.email "ton-email@exemple.com"
```

```bash
git config --global init.defaultBranch main
```

Vérification :

```bash
git --version
```

---

## 2. Python — le langage du backend

**À quoi ça sert :** FastAPI, Pydantic, SQLAlchemy, Alembic, pandas et plus tard les agents IA sont tous en Python.

**Version : Python 3.12 minimum, 3.13 conseillé.**

| Système | Installation |
|---|---|
| Windows | <https://www.python.org/downloads/> → **cocher « Add python.exe to PATH »** sur le premier écran de l'installateur |
| macOS | `brew install python@3.13` (ou l'installateur de python.org) |
| Ubuntu | `sudo apt install python3 python3-venv python3-pip` |

Vérification :

```bash
python --version
```

> Sous macOS/Linux, la commande s'appelle souvent `python3` au lieu de `python`. C'est la même chose.

### 2.1 Environnement virtuel (indispensable)

Un **environnement virtuel** (`venv`) est un dossier qui contient les bibliothèques d'*un seul* projet. Sans lui, toutes tes bibliothèques se mélangent dans le Python du système et les versions finissent par entrer en conflit.

```bash
cd backend
```

```bash
python -m venv .venv
```

Activer l'environnement :

| Système | Commande |
|---|---|
| Windows (PowerShell) | `.venv\Scripts\Activate.ps1` |
| Windows (cmd) | `.venv\Scripts\activate.bat` |
| macOS / Linux | `source .venv/bin/activate` |

Quand il est actif, ton invite de commande commence par `(.venv)`. Tu installes alors les bibliothèques du projet :

```bash
pip install fastapi "uvicorn[standard]" pydantic sqlalchemy alembic "psycopg[binary]" redis pytest httpx pandas
```

> Sous Windows, si PowerShell refuse d'exécuter `Activate.ps1`, lance une fois :
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

---

## 3. Node.js — le moteur du frontend

**À quoi ça sert :** Next.js, React et TypeScript tournent sur Node.js. `npm` (livré avec Node) installe les bibliothèques JavaScript.

**Version : la version LTS (« Long Term Support ») proposée sur le site, 22 ou plus.**

| Système | Installation |
|---|---|
| Windows / macOS | <https://nodejs.org/> → bouton **LTS** |
| Ubuntu | Suivre <https://nodejs.org/en/download> (méthode `nvm` conseillée) |

Vérification :

```bash
node --version
```

```bash
npm --version
```

> Plus tard, le frontend sera créé avec `npx create-next-app@latest frontend --typescript --tailwind --app`. Rien à installer à l'avance pour Next.js, Tailwind ou Shadcn/UI : ce sont des dépendances du projet, pas des logiciels.

---

## 4. Docker — faire tourner PostgreSQL, Redis et toute l'application

**À quoi ça sert :** lancer chaque service (frontend, backend, PostgreSQL, Redis) dans un conteneur isolé, avec une seule commande.

| Système | Installation |
|---|---|
| Windows | 1. Installer WSL 2 : ouvrir PowerShell **en administrateur** et lancer `wsl --install`, puis redémarrer. 2. Installer Docker Desktop : <https://www.docker.com/products/docker-desktop/> |
| macOS | Docker Desktop (choisir la version Apple Silicon ou Intel selon ton Mac) |
| Ubuntu | Docker Engine : <https://docs.docker.com/engine/install/ubuntu/> puis `sudo usermod -aG docker $USER` et se reconnecter |

Vérification :

```bash
docker --version
```

```bash
docker compose version
```

```bash
docker run --rm hello-world
```

La dernière commande doit afficher « Hello from Docker! ». Si c'est le cas, Docker fonctionne.

### 4.1 Test de PostgreSQL et Redis

Ces deux commandes téléchargent les images (une seule fois) et démarrent les services en arrière-plan :

```bash
docker run -d --name em2d-test-postgres -e POSTGRES_PASSWORD=test -p 5432:5432 postgres:17
```

```bash
docker run -d --name em2d-test-redis -p 6379:6379 redis:7
```

Vérifier qu'ils répondent :

```bash
docker exec em2d-test-postgres psql -U postgres -c "SELECT version();"
```

```bash
docker exec em2d-test-redis redis-cli ping
```

Redis doit répondre `PONG`. Ensuite, on supprime ces conteneurs de test (le vrai projet aura son propre `docker-compose.yml`) :

```bash
docker rm -f em2d-test-postgres em2d-test-redis
```

---

## 5. VS Code — l'éditeur

Télécharger : <https://code.visualstudio.com/>

Extensions à installer (onglet Extensions, `Ctrl+Shift+X`) :

| Extension | Pour quoi |
|---|---|
| **Python** (Microsoft) | Exécution, débogage, choix du `venv` |
| **Pylance** (Microsoft) | Autocomplétion et vérification des types Python |
| **Ruff** (Astral) | Détecte les erreurs et formate le code Python |
| **ESLint** | Détecte les erreurs JavaScript/TypeScript |
| **Prettier** | Formate le code du frontend |
| **Tailwind CSS IntelliSense** | Autocomplétion des classes Tailwind |
| **Docker** (Microsoft) | Voir et gérer les conteneurs |
| **Container Tools** / **Dev Containers** | Optionnel : coder directement dans un conteneur |
| **GitLens** | Optionnel : historique Git dans l'éditeur |
| **French Language Pack** | Optionnel : interface en français |

Sous Windows avec WSL : installer aussi l'extension **WSL** et ouvrir le projet depuis Ubuntu (`code .`) pour de meilleures performances avec Docker.

---

## 6. Outils complémentaires (conseillés)

| Outil | Pour quoi | Lien |
|---|---|---|
| **DBeaver** ou **pgAdmin** | Explorer la base PostgreSQL visuellement (tables, requêtes SQL) | <https://dbeaver.io/> |
| **Bruno** ou **Postman** | Tester l'API sans frontend (FastAPI fournit aussi `/docs`) | <https://www.usebruno.com/> |
| **GitHub Desktop** | Optionnel : Git en interface graphique pour débuter | <https://desktop.github.com/> |
| **Jupyter** (`pip install jupyterlab`) | Analyse de données exploratoire (module Analytics) | — |

---

## 7. Vérification automatique

Le dossier `scripts/` contient un script qui vérifie tout d'un coup :

| Système | Commande (depuis la racine du dépôt) |
|---|---|
| macOS / Linux / WSL / Git Bash | `bash scripts/verifier_prerequis.sh` |
| Windows (PowerShell) | `powershell -ExecutionPolicy Bypass -File scripts\verifier_prerequis.ps1` |

Chaque ligne affiche `[OK]`, `[MANQUANT]` ou `[A VERIFIER]` avec la version trouvée.

### Mettre à jour le poste (D-038)

Après de nouvelles modifications sur GitHub, **inutile d'arrêter les conteneurs** :

| Système | Commande (depuis la racine du dépôt) |
|---|---|
| macOS / Linux / WSL / Git Bash | `bash scripts/mettre_a_jour.sh` |
| Windows (PowerShell) | `powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1` |

Le script refuse de tourner si des fichiers sont modifiés (enregistrez-les d'abord), récupère les modifications, puis choisit :

| Modifié par la mise à jour | Action |
|---|---|
| seulement du code | rien : le rechargement à chaud s'en charge |
| `backend/migrations/versions/` | redémarrage du backend (les migrations s'appliquent au démarrage) |
| `backend/requirements*.txt`, `backend/Dockerfile` | reconstruction de l'image du backend |
| `frontend/package*.json`, `frontend/Dockerfile` | reconstruction de l'image du frontend, avec `-V` (sinon le volume `node_modules` garde les anciens modules) |
| `docker-compose.yml` | recréation des conteneurs concernés |

Il vérifie aussi que chaque image correspond aux fichiers de dépendances **actuels** (empreintes gardées dans `.git/em2d-images/`) : une image construite avant une ancienne mise à jour est reconstruite. La **première fois**, il reconstruit donc les deux images (quelques minutes).

Puis il attend que l'API réponde. `--essai` (`-Essai` sous PowerShell) montre ce qui arriverait, sans rien changer ; `--tout` (`-Tout`) reconstruit les deux images quoi qu'il arrive.

---

## 8. Récapitulatif — liste à cocher

- [ ] Git installé et configuré (`user.name`, `user.email`)
- [ ] Compte GitHub créé, dépôt `em2d-innovation` cloné
- [ ] Python ≥ 3.12 (`python --version`)
- [ ] Un `venv` créé et activé une fois
- [ ] Node.js LTS ≥ 22 (`node --version`)
- [ ] Docker Desktop démarré (`docker run --rm hello-world` fonctionne)
- [ ] PostgreSQL et Redis testés dans Docker (section 4.1)
- [ ] VS Code + extensions Python, Pylance, Ruff, ESLint, Prettier, Tailwind, Docker
- [ ] Script `verifier_prerequis` : tout en `[OK]`

## 9. Problèmes fréquents

| Symptôme | Cause probable | Solution |
|---|---|---|
| `python` n'est pas reconnu (Windows) | Case « Add to PATH » non cochée | Relancer l'installateur → *Modify* → cocher *Add Python to environment variables* |
| `python` ouvre le Microsoft Store | Alias Windows | Paramètres → Applications → Alias d'exécution → désactiver `python.exe` et `python3.exe` |
| Docker Desktop : « WSL 2 installation is incomplete » | WSL absent ou ancien | `wsl --install` puis `wsl --update` en administrateur, redémarrer |
| Docker : « virtualization is not enabled » | Virtualisation désactivée | Activer *Intel VT-x* / *AMD-V* (SVM) dans le BIOS |
| `port is already allocated` sur 5432 | Un PostgreSQL est déjà installé localement | L'arrêter, ou utiliser un autre port : `-p 5433:5432` |
| `permission denied ... docker.sock` (Linux) | Utilisateur hors du groupe `docker` | `sudo usermod -aG docker $USER` puis se déconnecter/reconnecter |
| `Permission denied` quand le backend écrit dans `backend/` (Linux) | Ton UID n'est pas 1000 (vérifier avec `id -u`) | Remplacer `--uid 1000` par ton UID dans `backend/Dockerfile` (voir DECISIONS.md, D-007) |
