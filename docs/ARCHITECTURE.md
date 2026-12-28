# Architecture — EM2D Innovation

Ce document décrit **comment la plateforme est construite** : les services, l'organisation du code, la façon dont les modules communiquent et les conventions à respecter. Il répond à la section 7 du cahier des charges.

Les choix importants sont justifiés dans [DECISIONS.md](DECISIONS.md). Les notions nouvelles sont expliquées pas à pas dans [EM2D_ACADEMY.md](EM2D_ACADEMY.md).

---

## 1. Vue d'ensemble

```mermaid
flowchart LR
    U[Navigateur<br/>client ou équipe] -->|":3000"| F[frontend<br/>Next.js]
    U -->|":8000 (appels directs)"| B
    F -->|"http://backend:8000"| B[backend<br/>FastAPI]
    B --> DB[(db<br/>PostgreSQL 17)]
    B --> R[(redis<br/>Redis 7)]
    B -.->|V2| IA[agents IA]
```

| Service | Rôle | Port sur ton PC |
|---|---|---|
| `frontend` | Affiche le site public et le back-office. **Ne décide rien** : il présente ce que l'API renvoie. | 3000 |
| `backend` | Toute la logique métier : catalogue, stock, commandes, CRM, KPI. Expose une API REST. | 8000 |
| `db` | Base de données unique, source de vérité. | 5432 |
| `redis` | Cache (pages catalogue, sessions) puis files de tâches (e-mails, rapports). | non exposé |
| `agents` | Agents IA (V2), désactivés pour l'instant. | — |

Tout démarre avec une seule commande (critère d'acceptation n°1) :

```bash
docker compose up --build
```

Adresses utiles une fois démarré :

| Adresse | Contenu |
|---|---|
| <http://localhost:3000> | Le site |
| <http://localhost:8000/docs> | Documentation interactive de l'API (générée par FastAPI) |
| <http://localhost:8000/api/sante> | État de santé : API, base, cache |

---

## 2. Monolithe modulaire

La V1 est **un seul backend** découpé en **modules internes indépendants** (décision D-001).

- *Monolithe* : une seule application à déployer, une seule base, un seul processus à surveiller. C'est ce qu'un développeur seul peut maintenir.
- *Modulaire* : chaque domaine métier vit dans son propre dossier, avec ses tables, ses règles et ses routes. On pourra plus tard en extraire un en service séparé sans tout réécrire (objectif stratégique n°2).

### 2.1 Organisation du dépôt

```
em2d_innovation/
├── docker-compose.yml          # développement : assemble les 4 services
├── docker-compose.prod.yml     # production : + caddy et sauvegarde (étape 6, D-027)
├── .env.example                # modèle de configuration (copier en .env)
├── .env.sauvegarde.example     # réglages rclone de la copie hors du serveur
├── .github/workflows/ci.yml    # intégration continue (tests, lint, images)
├── caddy/Caddyfile             # HTTPS, en-têtes de sécurité, photos (production)
├── sauvegarde/                 # image et scripts : sauvegarder, tester, restaurer
├── backend/
│   ├── Dockerfile              # deux cibles : dev et prod
│   ├── requirements.txt        # dépendances de production
│   ├── requirements-dev.txt    # + outils de test et de qualité
│   ├── pyproject.toml          # configuration pytest et ruff
│   ├── alembic.ini
│   ├── migrations/             # historique des évolutions de la base
│   │   ├── env.py
│   │   └── versions/
│   ├── app/
│   │   ├── main.py             # crée l'application, branche les modules ; cycle de vie (ferme PostgreSQL et Redis)
│   │   ├── core/               # socle partagé, sans logique métier
│   │   │   ├── config.py       # configuration (variables d'environnement)
│   │   │   ├── database.py     # connexion PostgreSQL, Base des modèles, get_db (rollback + close)
│   │   │   ├── cache.py        # connexion Redis
│   │   │   ├── events.py       # bus d'événements entre modules
│   │   │   ├── audit.py        # journal d'audit (utilisé par tous les modules)
│   │   │   ├── limiteur.py     # anti-abus : nombre de requêtes par adresse IP (Redis)
│   │   │   ├── sequences.py    # numéros continus CMD-2026-000001, FAC-… (étape 2)
│   │   │   ├── erreurs.py      # filet global : 500 + référence d'incident, 503, 409 (D-035)
│   │   │   ├── journalisation.py # journal technique (logging), avertissements espacés (D-035)
│   │   │   ├── fichiers.py     # écriture atomique, fichiers qui suivent la transaction (D-035)
│   │   │   └── telephone.py    # format unique des numéros : +221…
│   │   └── modules/
│   │       ├── systeme/        # santé de la plateforme (étape 0)
│   │       ├── auth/           # connexion, rôles, journal d'audit (étape 1) ; sessions.py : sessions révocables (D-032) ; mots_de_passe.py, securite.py : connexion renforcée (D-033) ; totp.py (RFC 6238, chiffrement du secret), double_auth.py, reinitialiser_double_auth.py : double authentification (D-034)
│   │       ├── catalogue/      # catégories, produits, photos, stock (étape 1)
│   │       ├── contact/        # formulaire de contact (étape 1)
│   │       ├── clients/        # fiche client unique (étape 2)
│   │       ├── commandes/      # panier, commande, paiement, livraison (étapes 2-3)
│   │       ├── erp/            # factures et avoirs, PDF (3) ; fournisseurs, achats, stock (4) ; devis, dépenses, KPI (5)
│   │       ├── audience/       # mesure d'audience sans cookie : collecte, indicateurs (D-029)
│   │       │   --- V2 ---
│   │       ├── crm/            # leads, interactions, relances
│   │       ├── services/       # interventions
│   │       └── analytics/      # KPI, tableaux de bord
│   └── tests/
├── frontend/
│   ├── Dockerfile
│   └── src/
│       ├── proxy.ts            # avant /admin, /compte, /commande : renouvelle la session
│       ├── app/                # pages (App Router de Next.js)
│       │   ├── globals.css     # jetons du design system
│       │   ├── layout.tsx      # gabarit racine (police, langue)
│       │   ├── global-error.tsx # dernier filet : erreur du gabarit racine, avec référence (D-035)
│       │   ├── (boutique)/     # site public : accueil, boutique, fiche produit, contact, aide, services, promos (D-036)
│       │   ├── mesure/         # Route Handler : reçoit la balise d'audience, relaie à l'API (D-029)
│       │   ├── csp-rapport/    # Route Handler : journalise les violations de la CSP (D-031)
│       │   └── admin/          # back-office : connexion (+ connexion/code, D-034), produits, messages, comptes, compte (Mon compte)
│       ├── components/         # carte produit, commande, pagination, ui/ (composants shadcn)
│       │   └── navigation/     # menu « Tous nos produits » (ordinateur) et tiroir ☰ (téléphone), D-036
│       └── lib/
│           ├── api.ts          # appels à l'API publique (mis en cache) ; avecDelai, libererCorps (D-035)
│           ├── session.ts      # cookies de session, appels authentifiés ; apiAdminSiAutorise, apiAdminAction
│           ├── panier.ts       # panier dans un cookie (ids et quantités, jamais de prix)
│           ├── mesure.ts       # envoi des mesures d'audience côté serveur (ajout panier, commande)
│           ├── navigation.ts   # types du menu et liens rapides (serveur et client, D-036)
│           ├── menu.ts         # arbre rayons → sous-catégories → produits, serveur seulement (D-036)
│           ├── types.ts        # types des réponses de l'API
│           └── format.ts       # prix « 65 000 FCFA », dates
└── docs/
```

À l'étape 2 existent `systeme/`, `auth/`, `catalogue/`, `contact/`, `clients/` et `commandes/`. Les autres dossiers sont créés quand leur étape commence : pas de dossier vide « pour plus tard ».

### 2.2 Anatomie d'un module backend

Chaque module suit le même découpage en quatre fichiers :

| Fichier | Contient | Exemple (module catalogue) |
|---|---|---|
| `models.py` | Les **tables** (classes SQLAlchemy) | `class Produit(Base)` |
| `schemas.py` | Les **formats d'entrée/sortie** de l'API (classes Pydantic) | `ProduitCreation`, `ProduitLecture` |
| `service.py` | Les **règles métier** (fonctions Python testables) | `creer_produit()`, `calculer_marge()` |
| `routes.py` | Les **URL** de l'API, qui appellent le service | `POST /api/produits` |

Le trajet d'une requête suit toujours le même sens :

```
routes.py  ->  service.py  ->  models.py  ->  PostgreSQL
(HTTP)         (règles)        (tables)
```

**Règle :** une route ne contient pas de logique métier. Elle reçoit, appelle le service, renvoie. Les tests visent `service.py`.

### 2.3 Règles entre modules

1. Un module **peut appeler les fonctions de `service.py` d'un autre module** (lecture : « quel est le prix de ce produit ? »).
2. Un module **ne modifie jamais directement les tables d'un autre module**. Il passe par son service ou publie un événement.
3. Quand une action doit déclencher des réactions ailleurs, le module **publie un événement** (section 3).
4. `core/` ne dépend d'aucun module. Les modules dépendent de `core/`.

---

## 3. Communication par événements

Principe 7.3-4 du cahier : « commande validée → mouvement de stock → écriture de revenu ».

```mermaid
sequenceDiagram
    participant C as Client (site)
    participant CMD as module commandes
    participant BUS as core/events
    participant ERP as module erp
    participant CRM as module crm
    C->>CMD: POST /api/commandes/42/valider
    CMD->>CMD: vérifie la commande
    CMD->>BUS: publier("commande.validee", {commande_id: 42})
    BUS->>ERP: décrémenter le stock (ECO-10)
    BUS->>ERP: enregistrer le revenu (ERP-07)
    BUS->>CRM: créer ou mettre à jour la fiche client (CRM-06)
    CMD-->>C: 200 OK (tout est enregistré, ou rien)
```

Le module `commandes` ne connaît ni l'ERP ni le CRM : il annonce un fait. Pour ajouter une réaction (envoyer un SMS, par exemple), on ajoute un abonné sans toucher au module commandes.

**V1 : bus synchrone** (décision D-004). Les abonnés s'exécutent dans la même requête et la même transaction. Si le stock est insuffisant, l'exception annule tout : jamais de commande validée sans mouvement de stock.

Pour écrire dans cette transaction, un abonné reçoit la session dans les données de l'événement : `publier("commande.livree", {"commande_id": 42, "auteur_id": 7, "db": db})`. Les abonnés d'un module sont dans `<module>/abonnements.py`, importé une fois par `app/main.py` (D-021).

Événements prévus (liste à compléter au fil des étapes) :

| Événement | Publié par | Écouté par | Version |
|---|---|---|---|
| `commande.creee` | commandes | — (notification à l'équipe, plus tard) | V1 ✓ publié (étape 2) |
| `commande.confirmee` | commandes | erp (sortie de stock, ECO-10 ; refus 409 si stock insuffisant) | V1 ✓ abonné erp (étape 4) |
| `paiement.recu` | commandes | — (les KPI lisent directement les paiements : pas d'abonné, D-025) | V1 ✓ publié (étape 3) |
| `commande.annulee` | commandes | erp (retour en stock, type `annulation_vente`) | V1 ✓ abonné erp (étape 4) |
| `achat.receptionne` | erp | — (l'entrée de stock est faite par la réception elle-même) | V1 ✓ publié (étape 4) |
| `commande.livree` | commandes | erp (**émission de la facture**, ERP-11, D-015) ; crm (historique client) | V1 ✓ abonné erp (étape 3) ; V2 crm (nouvel abonné, sans toucher au module commandes) |
| `facture.emise` | erp | — (envoi de la facture par e-mail, plus tard) | V1 ✓ publié (étape 3) |
| `facture.avoir_emis` | erp | — (pas de retour en stock automatique : retour client saisi à la main, D-022) | V1 ✓ publié (étape 3) |
| `contact.recu` | contact | crm (création de lead, COR-04) | Publié depuis l'étape 1 ; abonné en V2 |

Les abonnés V2 s'ajoutent au même événement : c'est tout l'intérêt du bus.

---

## 4. Données

- **Une seule base PostgreSQL**, un schéma cohérent (principe 7.3-2).
- **Identité client unique** entre boutique, ERP et CRM (CRM-06) : une seule table `clients`, référencée par les commandes et par le CRM. Un client est reconnu par son e-mail ou son téléphone normalisé.
- **Argent :** type `NUMERIC(14, 2)` en base, `Decimal` en Python, jamais de `float` (décision D-005).
- **Dates :** stockées en UTC (`timestamptz`). Le Sénégal est en UTC+0 toute l'année, mais la règle évite les surprises si un jour des utilisateurs sont ailleurs.
- **Pas de suppression physique des mouvements** (ANA-06) : un mouvement de stock erroné est corrigé par un mouvement d'ajustement, pas effacé.
- **Agriculture :** deux notions à ne pas mélanger (cahier, section 14.2) : les *produits agricoles vendus* (une catégorie du catalogue) et les *solutions d'agriculture intelligente* (services, données capteurs, V2).
- **Évolution du schéma :** uniquement par migrations Alembic, appliquées automatiquement au démarrage du backend.
- **Indicateurs calculés, pas stockés** (étape 5, D-025) : chaque KPI est **une requête SQL** sur les tables de vérité (lignes de commande, paiements, dépenses, mouvements de stock), dans `erp/indicateurs.py`. Pas de table de totaux à tenir à jour, donc pas de total faux. Les rapports Excel (pandas + openpyxl) et PDF (fpdf2) réutilisent exactement le même calcul.
- **Fichiers privés** (étape 5) : les pièces justificatives des dépenses sont dans `DOSSIER_PIECES` (hors du dossier `media` public), servies par l'API après contrôle du rôle, relayées par un Route Handler de Next.js (`src/lib/pdf.ts`, `relayerFichier`).

Entités principales (cahier, section 7.3 bis) : Utilisateur, Rôle, Client, Lead, Interaction, Relance, Produit, Catégorie, Fournisseur, MouvementStock, BonDeCommandeFournisseur, Commande, LigneDeCommande, Paiement, Livraison, Facture, Dépense, Service, Intervention. Le modèle détaillé (colonnes, relations, contraintes) est dans [DATABASE.md](DATABASE.md), avec un script SQL de référence vérifié.

---

## 5. API REST

Conventions (principe 7.3-3) :

| Règle | Exemple |
|---|---|
| Toutes les routes commencent par `/api` | `/api/produits` |
| Noms de ressources en français, au pluriel | `/api/produits`, `/api/commandes` |
| Méthodes HTTP standard | `GET` lire, `POST` créer, `PATCH` modifier, `DELETE` supprimer |
| Une action métier = un sous-chemin en verbe | `POST /api/commandes/42/valider` |
| Listes paginées | `GET /api/produits?page=2&taille=20` |
| Une route qui ne doit jamais gêner le client répond 204, quoi qu'il arrive | `POST /api/mesure` (D-029 : une mesure ratée est ignorée) |
| Tri et filtres en paramètres, valeurs fermées | `GET /api/produits?tri=prix_asc&disponible=true` (D-028 ; valeur inconnue → 422). Sans `tri` : `pertinence` s'il y a une recherche `q`, sinon `recents` ; la réponse dit `approchee: true` si ce sont des résultats ressemblants (D-030) |
| Réponses d'un questionnaire en paramètres, toutes obligatoires | `GET /api/guide-portable?etat=neuf&systeme=pc&usage=bureau&mobilite=quotidien` (D-039, D-040) |
| Montants en texte décimal dans le JSON | `"prix_vente": "65000.00"` (évite les erreurs d'arrondi JavaScript) |
| Erreurs au format FastAPI | `{"detail": "Stock insuffisant"}` |

Codes de réponse utilisés :

| Code | Sens |
|---|---|
| 200 / 201 | Succès / ressource créée |
| 400 | Règle métier refusée (stock insuffisant…) |
| 401 | Non connecté |
| 403 | Connecté mais pas autorisé (rôle) |
| 404 | Introuvable |
| 409 | Conflit (référence déjà utilisée ; contrainte de la base violée dans un cas non prévu) |
| 422 | Données invalides (refusées par Pydantic) |
| 500 | Bug : message générique + `reference` d'incident (D-035) |
| 503 | Un service dont dépend l'API est indisponible (`Retry-After: 5`) |

La documentation complète est générée automatiquement sur `/docs` (format OpenAPI).

---

## 6. Sécurité (mise en place progressivement)

Le détail (parcours de connexion, matrice des rôles, protections) est dans [SECURITY_GUIDE.md](SECURITY_GUIDE.md).

| Exigence (cahier 6.3) | Mise en œuvre | Étape |
|---|---|---|
| Secrets hors du dépôt | Variables d'environnement, `.env` ignoré par Git, `.env.example` sans vrai secret | 0 ✓ |
| Utilisateur non-root dans les conteneurs | `USER em2d` (backend), `USER node` (frontend de production) ; en production le code de l'API appartient à root, l'API n'écrit que dans `media/` et `pieces/` | 0 ✓ / 6 ✓ |
| Erreurs sans fuite d'informations | `/api/sante` ne renvoie jamais le détail technique d'une panne ; toute exception imprévue répond 500 générique avec une référence, le détail va au journal seulement (D-035) | 0 ✓, D-035 ✓ |
| Validation des entrées | Schémas Pydantic sur chaque route | 1 ✓ |
| Protection contre les injections SQL | Requêtes SQLAlchemy paramétrées, jamais de SQL construit avec des f-strings | 1 ✓ |
| Mots de passe hachés | Argon2id ; mots de passe courants refusés (D-033) | 1 ✓, sécurité ✓ |
| Double authentification | TOTP (application d'authentification) pour l'équipe, codes de secours, réinitialisation par l'administrateur (D-034) | sécurité ✓ |
| Authentification JWT avec expiration et renouvellement | Jeton d'accès court (15 min) + jeton de renouvellement (7 jours) en cookies `httpOnly` posés par Next.js (D-016) ; chaque jeton porte sa session, révocable ; rotation du jeton de renouvellement avec détection de réutilisation, faite par `src/proxy.ts` seulement (D-032) | 1 ✓, sécurité ✓ |
| Contrôle d'accès par rôle | Dépendance FastAPI `exiger_role("gestionnaire")` sur chaque route du back-office (l'administrateur passe toujours). Matrice rôle × action : [SECURITY_GUIDE.md](SECURITY_GUIDE.md) | 1 ✓ |
| Journal d'audit | Table `journal_audit` (qui, quoi, quand, avant/après), en ajout seul | 1 ✓ |
| Fichiers privés | Pièces justificatives hors du dossier public, type vérifié par les premiers octets, servies au seul rôle comptable avec `nosniff` et `no-store` | 5 ✓ |
| Protection anti-abus | Limitation par adresse IP (Redis) : contact et connexion ✓ (étape 1), commande et création de compte ✓ (étape 2). Piège à robots sur le formulaire de contact | 1 ✓ / 2 ✓ |
| HTTPS en production | Caddy, certificat Let's Encrypt automatique, HSTS et en-têtes de sécurité ; seul service exposé (D-027) | 6 ✓ |
| Sauvegardes quotidiennes et restauration testée | Service `sauvegarde` : base + fichiers chiffrés avec age chaque nuit, copie hors du serveur, test de restauration trimestriel ([DEPLOIEMENT.md](DEPLOIEMENT.md)) | 6 ✓ |

---

## 7. Environnements

| | Développement | Production (D-027) |
|---|---|---|
| Lancement | `docker compose up` | `docker compose -f docker-compose.prod.yml up -d --build` ([DEPLOIEMENT.md](DEPLOIEMENT.md)) |
| Images | cible `dev` des Dockerfiles, code monté depuis ton PC | cible `prod` : code copié dans l'image, dépendances de production seules |
| Frontend | `next dev` (rechargement à chaud) | `next build` puis serveur `standalone` (`node server.js`), utilisateur `node` |
| API | `uvicorn --reload` | `uvicorn --workers 2`, non publiée (réseau interne) |
| Entrée | ports 3000 (site) et 8000 (API) | Caddy seul, ports 80 et 443 (HTTPS automatique) |
| Photos | servies par FastAPI (`/media`) | servies par Caddy depuis le volume, en lecture seule |
| Base et Redis | mot de passe par défaut, port 5432 ouvert | mot de passe obligatoire, aucun port, réseau sans accès Internet |
| Sauvegardes | — | chaque nuit, chiffrées (age), copie hors du serveur, test de restauration trimestriel |

```mermaid
flowchart LR
    V[Visiteur] -->|443| C[caddy]
    C -->|/media| M[(volume media<br/>lecture seule)]
    C --> F[frontend]
    subgraph interne [réseau interne, sans Internet]
      F --> B[backend]
      B --> DB[(db)]
      B --> R[(redis)]
      S[sauvegarde] --> DB
    end
    S -.->|rclone copy| X[(stockage distant)]
```

---

## 8. Tests et qualité

| Outil | Commande (dans le conteneur) | Rôle |
|---|---|---|
| pytest | `docker compose exec backend pytest` | Tests des règles métier et des routes |
| ruff | `docker compose exec backend ruff check .` | Erreurs et style Python |
| ESLint | `docker compose exec frontend npm run lint` | Erreurs JavaScript/TypeScript |
| TypeScript | `docker compose exec frontend npx tsc --noEmit` | Vérification des types |
| shellcheck | `shellcheck -s sh -x -P sauvegarde/scripts sauvegarde/scripts/*.sh` puis `shellcheck scripts/*.sh` | Erreurs des scripts de sauvegarde et du poste de développement |
| GitHub Actions | automatique à chaque envoi (`.github/workflows/ci.yml`) | Tout ce qui précède, plus la build du frontend et des images de production (D-027) |

Règle de livraison (cahier 9.2) : une fonctionnalité est terminée quand ses tests passent **et** que sa documentation est à jour.

## 9. Mesure d'audience (D-029)

```
navigateur ──sendBeacon──▶ Next /mesure ──POST + IP + navigateur──▶ API /api/mesure ──▶ table visites
  (chemin, domaine            (origine vérifiée,                    (robot ? empreinte du jour,
   d'origine, largeur)         2 000 octets max)                     jeton retiré, source, appareil)

server action ajouterAuPanier / passerCommande ──after()──▶ API /api/mesure (même chemin, côté serveur)

back-office /admin/audience ──GET /api/admin/audience?debut&fin──▶ audience/indicateurs.py (SQL)
```

- **Pourquoi passer par Next.js** plutôt qu'appeler l'API directement : en production, l'API n'est pas publiée (D-027). Le navigateur ne connaît que le site, et `/mesure` est sur la même origine, donc pas de CORS à ouvrir.
- **`sendBeacon`** : le navigateur envoie la mesure même si la page se ferme. C'est fait pour ça et ça ne retarde jamais la navigation. À défaut, on utilise `fetch(..., { keepalive: true })`.
- **`after()`** : dans une server action, la mesure part **après** la réponse au client. L'ajout au panier n'attend pas l'API d'audience.
- **Le module `audience`** lit `catalogue` (slug → produit, nombre de résultats d'une recherche) par ses fonctions publiques, jamais ses tables directement (règle 2.3). Aucun autre module ne dépend d'`audience` : on pourrait le retirer sans rien casser.

## 10. Erreurs et ressources (D-035)

### 10.1 Trois catégories d'erreurs

| Catégorie | Exemple | Qui la traite | Réponse | Journal technique |
|---|---|---|---|---|
| Métier (attendue) | stock insuffisant, code faux | le module (`ErreurCatalogue`, `ErreurFinance`…), rattrapée par la route | 400 / 404 / 409 + message utile | rien (ce n'est pas une anomalie) ; le journal d'**audit** si c'est une action |
| Panne extérieure | PostgreSQL injoignable | `core/erreurs.py` (`OperationalError`) | 503 + `Retry-After: 5` + référence | WARNING, sans pile d'appels |
| Contrainte imprévue | doublon que le module n'explique pas | `core/erreurs.py` (`IntegrityError`) | 409 générique + référence | WARNING avec le nom de la contrainte |
| Bug | `KeyError`, `TypeError`… | middleware `capturer_incidents` | 500 générique + référence | ERROR **avec la pile d'appels** |

Ordre des middlewares : `capturer_incidents` est ajouté **avant** CORS, donc il s'exécute **à l'intérieur** de CORS. Une réponse 500 reçoit ainsi les en-têtes CORS, et le navigateur peut la lire (sinon il ne verrait qu'une « erreur réseau »).

```
requête ─▶ CORS ─▶ capturer_incidents (try/except Exception) ─▶ route ─▶ get_db (try/yield/except/finally)
                         │                                         │
                         └─ 500 + référence ◀── exception imprévue ┘
```

### 10.2 Règles du code

1. **Fermer par la construction du langage** : `with` ou `try … finally` en Python, `finally` ou `libererCorps` en TypeScript, `trap … EXIT` en shell. Jamais un `close()` posé en fin de fonction (une exception le sauterait).
2. **Attraper étroit** : la classe la plus précise (`RedisError`, `OSError`, `ErreurCatalogue`). `except Exception` n'est permis qu'aux quatre endroits justifiés en commentaire (filet global, `get_db`, sonde de santé, `commandes/service.py`) et il **relance** (`raise`) ou **journalise**.
3. **Ne jamais avaler en silence** : un `except` qui ne relance pas écrit au journal technique (`journal.warning`, ou `avertir_au_plus_toutes` pour une panne qui se répète à chaque requête).
4. **La base fait foi, le disque la suit** : `ecrire_atomiquement` + `annuler_si_rollback` pour un nouveau fichier, `effacer_apres_commit` pour un fichier à supprimer (détail dans [DATABASE.md](DATABASE.md)).
5. **Côté Next.js** : chaque appel à l'API passe par `fetchApi(chemin, init)` (`lib/api.ts`, D-037) : délai `DELAI_API` par défaut, et une panne réseau devient une `ErreurApi` 503 qui dit **pourquoi** (« nom d'hôte introuvable », « connexion refusée », « pas de réponse dans le délai ») au lieu d'un `TypeError: fetch failed` muet ; une panne du catalogue est signalée **une fois** au début, puis à son retour. Corps lu ou annulé sur chaque chemin, `redirect()` hors des `try/catch`, `apiAdminAction` quand la réponse ne sert à rien d'autre qu'à savoir si c'est réussi.

### 10.3 Journal technique

- `logging.getLogger(__name__)` dans chaque module ; configuré une fois dans `main.py` (`journalisation.configurer`), niveau `JOURNAL_NIVEAU` (INFO par défaut).
- Sortie standard : `docker compose logs backend` la récupère, Docker la fait tourner.
- Format : `2026-12-21 09:12:03 ERROR    app.core.erreurs : Incident 7F3A9C21 : erreur inattendue sur GET /api/…`, suivi de la pile d'appels.
- À ne pas confondre avec le **journal d'audit** (table `journal_audit`) : l'audit dit **qui a fait quoi** (métier, en base, conservé) ; le journal technique dit **ce qui s'est mal passé** (exploitation, en texte, tournant).

## 11. Navigation de la boutique (D-036)

Le menu « Tous nos produits » est construit **sur le serveur** puis rendu par deux composants **clients**, chacun pour une taille d'écran.

```
layout.tsx (serveur)
 ├─ <Suspense fallback={<MenuProduits rayons={[]} />}>     ← lien simple vers /boutique pendant le chargement
 │    └─ MenuOrdinateur  → lireMenu() → <MenuProduits rayons={…} />   (client, ≥ 1024 px)
 └─ <Suspense fallback={<TiroirProduits rayons={[]} />}>
      └─ MenuTelephone   → lireMenu() → <TiroirProduits rayons={…} />  (client, < 1024 px)

lib/menu.ts (import "server-only")
 lireMenu() = Promise.all([catégories, 100 produits récents])  ← 2 appels en cache (« use cache », D-019)
            → rayons (parent_id = null) → sous-catégories → 3 produits chacune
```

- **`lib/navigation.ts`** n'a que des types et des constantes : le serveur et le client l'importent. **`lib/menu.ts`** appelle l'API : `import "server-only"` fait échouer la build si un composant client l'importait par erreur.
- Les deux appels à l'API sont les mêmes que ceux du reste du site (`lireCategoriesSiPossible`, `rechercherProduitsSiPossible`) : en cache, ils ne coûtent rien de plus. `lireMenu()` est appelé deux fois par page (ordinateur, téléphone) mais le cache rend le second appel gratuit.
- **API indisponible** : `lireMenu()` renvoie `null`, les composants reçoivent `[]` et deviennent un simple lien vers `/boutique` (comme pendant le chargement). L'en-tête ne casse jamais la page.
- Les données passées du serveur au client sont **sérialisées** dans la page : on n'envoie que le nécessaire (nom, slug), pas les produits entiers.
- Le menu se ferme en retirant ses écouteurs (`keydown`, `pointerdown`) dans le nettoyage de `useEffect`, l'équivalent React du `finally` (D-035).
- Le tiroir est un `<dialog>` natif ouvert par `showModal()` : focus piégé, Échap, page inerte et retour du focus sont faits par le navigateur.

---

## 12. Le guide « Votre portable » (D-039)

```
/votre-portable?etat=neuf&systeme=pc&usage=…            (page.tsx, serveur)
 ├─ Hero                                   ← statique : prérendu une fois pour toutes
 └─ <Suspense>
      └─ Guide → lireReponses(params)      ← lib/guide-portable.ts : valeurs inconnues ignorées
               ├─ <Question> × n : questions 1 à la première sans réponse, empilées
               │    └─ <FormulaireQuestion> (client) : <Form> de next/form, GET sans
               │         rechargement ; un clic sur une réponse envoie (requestSubmit)
               ├─ <DefilementAuto key={cible}> (client) : défile vers la question apparue
               └─ <Resultats> : lireGuidePortable(réponses)   ← « use cache », TAG_CATALOGUE
                                → GET /api/guide-portable
                                     catalogue/service.py : evaluer() (fonction pure)
                                                          + guide_portable() (tri)
```

- **L'état vit dans l'adresse**, pas dans React. Un clic sur une réponse envoie le formulaire de la question avec `<Form>` de `next/form` : navigation **côté client** (pas de rechargement), le serveur renvoie la page avec la question suivante ajoutée dessous. Les seuls composants client sont `FormulaireQuestion` (envoi au clic) et `DefilementAuto` (défilement doux et focus), dans `formulaire-question.tsx`.
- **Une seule source des libellés** : `lib/guide-portable.ts` (questions, réponses, couleurs) et `ICONES_GUIDE` dans `lib/icones.ts`, typé par les réponses (une réponse sans icône ne compile pas). La fiche produit (`components/fiche-portable.tsx`) et le back-office (`formulaire-produit.tsx`) lisent les mêmes listes.
- **Cache** : `lireGuidePortable` est en cache quelques minutes avec l'étiquette du catalogue. Enregistrer un produit (`updateTag(TAG_CATALOGUE)`) vide aussi les résultats du guide. 135 combinaisons de réponses au plus (D-040), et seules les combinaisons **valides** arrivent au cache.
- **Résultats (D-040)** : l'API renvoie **tous** les portables qui remplissent les 4 critères, du moins cher au plus cher ; s'il n'y en a aucun, ceux qui ont le meilleur score. Garde-fou : 60 au plus (`PLAFOND_RESULTATS_GUIDE`).
- **API en panne** : `siPossible` renvoie `null`, et la page l'annonce (« catalogue momentanément indisponible ») au lieu de planter.
- **Sans JavaScript**, tout ce qui est sous `<Suspense>` reste caché (streaming de Next.js) : voir la limite notée dans D-039.
