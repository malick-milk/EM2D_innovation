# EM2D Academy

Le journal d'apprentissage du projet (cahier, section 9). Chaque étape livrée ajoute une leçon qui explique **ce qui a été construit, pourquoi, et comment ça marche**, avec des exercices sur le vrai code.

- Les bases du langage Python sont dans [ROADMAP_PYTHON.md](ROADMAP_PYTHON.md).
- Ici, on apprend **le projet** : Docker, l'architecture, les frameworks tels qu'ils sont utilisés dans EM2D.

| Leçon | Étape | Sujet |
|---|---|---|
| [0](#leçon-0--le-socle-technique) | 0 | Docker, configuration, trajet d'une requête, injection de dépendances, Server Components |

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
# backend/tests/test_systeme.py
def test_version(client):
    reponse = client.get("/api/version")
    assert reponse.status_code == 200
    assert reponse.json()["version"] == "0.1.0"
```

Lancer les tests : `docker compose exec backend pytest`.
</details>
