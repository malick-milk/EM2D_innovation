# Image du backend EM2D Innovation (FastAPI)
FROM python:3.13-slim

# Pas de fichiers .pyc, et les logs s'affichent immédiatement
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# On copie d'abord les dépendances seules : tant qu'elles ne changent pas,
# Docker réutilise cette couche en cache et le build est beaucoup plus rapide.
COPY requirements.txt requirements-dev.txt ./
RUN pip install --no-cache-dir -r requirements-dev.txt

COPY . .

# Utilisateur non-root : un attaquant qui compromettrait l'API n'aurait pas les droits root.
# UID 1000 = celui du premier utilisateur sous Linux/WSL : le conteneur peut alors écrire
# dans le dossier backend/ partagé avec ton PC (migrations Alembic, caches de tests).
RUN useradd --create-home --uid 1000 em2d
USER em2d

EXPOSE 8000

# Applique les migrations de base, puis démarre l'API.
# --reload redémarre le serveur à chaque modification du code (développement uniquement).
CMD ["sh", "-c", "alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"]
