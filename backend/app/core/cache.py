"""Connexion à Redis (cache et, plus tard, files de tâches)."""

import redis

from app.core.config import get_settings

client_redis = redis.Redis.from_url(
    get_settings().redis_url,
    socket_connect_timeout=2,  # ne pas bloquer une requête si Redis est arrêté
    decode_responses=True,  # renvoie des str plutôt que des bytes
)


def verifier_cache() -> None:
    """Lève une exception si Redis ne répond pas."""
    client_redis.ping()
