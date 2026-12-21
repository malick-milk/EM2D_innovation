# Image du backend EM2D Innovation (FastAPI), en deux cibles :
#   dev  : docker-compose.yml       (outils de test, rechargement à chaud, code monté)
#   prod : docker-compose.prod.yml  (dépendances de production seules, code copié, sans --reload)
FROM python:3.13-slim AS base

# Pas de fichiers .pyc, et les logs s'affichent immédiatement
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# Utilisateur non-root : un attaquant qui compromettrait l'API n'aurait pas les droits root.
# UID 1000 = celui du premier utilisateur sous Linux/WSL : en développement, le conteneur
# peut écrire dans le dossier backend/ partagé avec ton PC (migrations, caches de tests).
RUN useradd --create-home --uid 1000 em2d

# On copie d'abord les dépendances seules : tant qu'elles ne changent pas,
# Docker réutilise cette couche en cache et le build est beaucoup plus rapide.
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# --- Production ---------------------------------------------------------------
FROM base AS prod

COPY --chown=root:root . .
# Dossiers des photos (public, servi par Caddy) et des pièces (privé) : ils deviendront
# des volumes Docker, qui héritent de ces droits à leur création.
RUN mkdir -p media pieces && chown em2d:em2d media pieces
USER em2d

EXPOSE 8000
# Le code appartient à root et n'est pas modifiable par l'API : seuls media/ et pieces/ le sont.
# exec : uvicorn remplace le shell et reçoit directement le signal d'arrêt de Docker.
# 2 processus : une requête lente (rapport Excel) ne bloque pas les autres.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 2 --no-server-header"]

# --- Développement (cible par défaut, gardée en dernier) -------------------------
FROM base AS dev

COPY requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements-dev.txt
COPY . .
USER em2d

EXPOSE 8000
# Applique les migrations de base, puis démarre l'API.
# --reload redémarre le serveur à chaque modification du code (développement uniquement).
# exec : uvicorn REMPLACE le shell et devient le processus n° 1 du conteneur. Sans lui,
# `sh` reste le n° 1, ne transmet pas le signal d'arrêt (SIGTERM) de `docker compose stop`,
# et Docker finit par tout tuer (SIGKILL) au bout de 10 s : la fermeture propre des
# connexions (cycle_de_vie dans main.py) ne s'exécute jamais (D-035).
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"]
