# EM2D Academy

Le journal d'apprentissage du projet (cahier, section 9). Chaque étape livrée ajoute une leçon qui explique **ce qui a été construit, pourquoi, et comment ça marche**, avec des exercices sur le vrai code.

- Les bases du langage Python sont dans [ROADMAP_PYTHON.md](ROADMAP_PYTHON.md).
- Ici, on apprend **le projet** : Docker, l'architecture, les frameworks tels qu'ils sont utilisés dans EM2D.

| Leçon | Étape | Sujet |
|---|---|---|
| [0](#leçon-0--le-socle-technique) | 0 | Docker, configuration, trajet d'une requête, injection de dépendances, Server Components |
| [1](#leçon-1--connexion-catalogue-et-vitrine) | 1 | Modèles SQLAlchemy, schémas Pydantic, mots de passe et JWT, migration écrite à la main, recherche plein texte, tests sur une vraie base, Server Actions, cache de Next.js |
| [2](#leçon-2--panier-et-commandes) | 2 | Ne jamais croire le navigateur, prix figés, fiche client unique, numérotation sans trou sous concurrence, machine à états, points de sauvegarde, panier en cookie, streaming, shadcn/ui |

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
