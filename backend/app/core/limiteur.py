"""Limitation du nombre de requêtes par adresse IP (anti-abus), avec Redis.

Principe de la « fenêtre fixe » : une clé Redis par (action, IP) compte les
requêtes ; elle expire automatiquement à la fin de la fenêtre.

    limite:contact:203.0.113.7 -> 3   (expire dans 2 840 s)

Utilisé par le formulaire de contact et la connexion (force brute).
"""

import ipaddress
from typing import Protocol

from fastapi import HTTPException, Request, status

from app.core.cache import client_redis
from app.core.config import get_settings


class ClientCompteur(Protocol):
    """Ce dont le limiteur a besoin : Redis, ou un faux client dans les tests."""

    def incr(self, cle: str) -> int: ...
    def expire(self, cle: str, secondes: int) -> object: ...


class Limiteur:
    def __init__(self, action: str, maximum: int, fenetre_secondes: int, client=None):
        self.action = action
        self.maximum = maximum
        self.fenetre_secondes = fenetre_secondes
        self.client: ClientCompteur = client or client_redis

    def verifier(self, adresse_ip: str) -> None:
        cle = f"limite:{self.action}:{adresse_ip}"
        try:
            nombre = self.client.incr(cle)
            if nombre == 1:  # première requête de la fenêtre : on fixe l'expiration
                self.client.expire(cle, self.fenetre_secondes)
        except Exception:
            # Redis en panne : on laisse passer plutôt que de bloquer tous les clients.
            return
        if nombre > self.maximum:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Trop de tentatives. Réessayez plus tard.",
            )

    # Utilisable directement comme dépendance FastAPI : Depends(limiteur_contact)
    def __call__(self, request: Request) -> None:
        self.verifier(adresse_client(request))


def _de_confiance(adresse: str, reseaux: list[str]) -> bool:
    try:
        ip = ipaddress.ip_address(adresse.strip())
    except ValueError:
        return False
    return any(ip in ipaddress.ip_network(reseau) for reseau in reseaux)


def adresse_client(request: Request) -> str:
    """La vraie adresse IP du visiteur.

    Le navigateur ne parle pas toujours directement à l'API : la connexion et le
    contact passent par le serveur Next.js, et en production par un reverse proxy.
    Chaque intermédiaire ajoute l'adresse qu'il a vue à la fin de X-Forwarded-For :

        X-Forwarded-For: <ce que le client prétend>, <vu par le proxy>, <vu par Next.js>

    Le début de la liste peut être inventé par le client ; on lit donc la liste
    depuis la FIN et on garde la première adresse qui n'est pas un intermédiaire
    de confiance. On ne croit l'en-tête que si la requête vient elle-même d'un
    intermédiaire de confiance.
    """
    directe = request.client.host if request.client else "inconnue"
    reseaux = get_settings().proxies_de_confiance
    entete = request.headers.get("x-forwarded-for")
    if not entete or not _de_confiance(directe, reseaux):
        return directe
    for adresse in reversed(entete.split(",")):
        if not _de_confiance(adresse, reseaux):
            return adresse.strip()
    return directe
