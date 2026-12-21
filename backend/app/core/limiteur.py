"""Limitation du nombre de requêtes par adresse IP (anti-abus), avec Redis.

Principe de la « fenêtre fixe » : une clé Redis par (action, IP) compte les
requêtes ; elle expire automatiquement à la fin de la fenêtre.

    limite:contact:203.0.113.7 -> 3   (expire dans 2 840 s)

Utilisé par le formulaire de contact et la connexion (force brute).
CompteurEchecs complète le limiteur pour la connexion : il compte les échecs par
COMPTE, quelle que soit l'adresse IP (D-033).
"""

import hashlib
import ipaddress
import logging
from typing import Protocol

from fastapi import HTTPException, Request, status
from redis.exceptions import RedisError

from app.core.cache import client_redis
from app.core.config import get_settings
from app.core.journalisation import avertir_au_plus_toutes

journal = logging.getLogger(__name__)

PANNE_REDIS = "Redis indisponible, limiteurs désactivés (%s) : %s"


def _panne(action: str, erreur: RedisError) -> None:
    """Redis en panne : on laisse passer, mais on le DIT (une ligne par minute au plus)."""
    avertir_au_plus_toutes(60, journal, PANNE_REDIS, action, type(erreur).__name__)


def _compter(client: "ClientCompteur", cle: str, fenetre_secondes: int) -> int:
    """+1 sur le compteur, avec une expiration garantie.

    INCR puis EXPIRE sont deux commandes : si le processus s'arrête entre les deux, la
    clé n'expirerait JAMAIS et l'adresse resterait bloquée pour toujours. On appelle
    donc EXPIRE à chaque fois avec NX (« seulement si la clé n'a pas encore
    d'expiration ») : la fenêtre en cours n'est pas prolongée, et une clé restée sans
    expiration est réparée par la requête suivante.
    """
    nombre = client.incr(cle)
    client.expire(cle, fenetre_secondes, nx=True)
    return nombre


class ClientCompteur(Protocol):
    """Ce dont le limiteur a besoin : Redis, ou un faux client dans les tests."""

    def incr(self, cle: str) -> int: ...
    def expire(self, cle: str, secondes: int, nx: bool = False) -> object: ...
    def get(self, cle: str) -> object: ...
    def delete(self, cle: str) -> object: ...


class Limiteur:
    def __init__(self, action: str, maximum: int, fenetre_secondes: int, client=None):
        self.action = action
        self.maximum = maximum
        self.fenetre_secondes = fenetre_secondes
        self.client: ClientCompteur = client or client_redis

    def verifier(self, adresse_ip: str) -> None:
        cle = f"limite:{self.action}:{adresse_ip}"
        try:
            nombre = _compter(self.client, cle, self.fenetre_secondes)
        except RedisError as erreur:
            # Redis en panne : on laisse passer plutôt que de bloquer tous les clients.
            # RedisError et pas Exception : une faute de programmation (TypeError...)
            # doit remonter et être corrigée, pas être confondue avec une panne.
            _panne(self.action, erreur)
            return
        if nombre > self.maximum:
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Trop de tentatives. Réessayez plus tard.",
            )

    # Utilisable directement comme dépendance FastAPI : Depends(limiteur_contact)
    def __call__(self, request: Request) -> None:
        self.verifier(adresse_client(request))


class CompteurEchecs:
    """Échecs de connexion par compte, toutes adresses IP confondues (D-033).

    Le limiteur par IP arrête un attaquant qui essaie depuis UNE machine. Un réseau
    de machines piratées (botnet) essaie depuis des milliers d'adresses : chacune
    reste sous la limite, mais toutes visent le même compte. On compte donc aussi
    les échecs par e-mail visé, qu'il existe ou non (sinon la réponse trahirait
    les comptes existants).

    Seuls les ÉCHECS comptent, et une connexion réussie remet le compteur à zéro :
    la personne qui se trompe deux fois puis réussit n'est pas pénalisée.

    La clé contient une empreinte de l'e-mail, pas l'e-mail : Redis n'a pas à
    garder la liste des adresses visées.
    """

    def __init__(self, maximum: int, fenetre_secondes: int, client=None):
        self.maximum = maximum
        self.fenetre_secondes = fenetre_secondes
        self.client: ClientCompteur = client or client_redis

    def _cle(self, email: str) -> str:
        empreinte = hashlib.sha256(email.strip().lower().encode()).hexdigest()[:32]
        return f"limite:echecs-compte:{empreinte}"

    def bloque(self, email: str) -> bool:
        try:
            valeur = self.client.get(self._cle(email))
        except RedisError as erreur:
            _panne("echecs-compte", erreur)
            return False  # le limiteur par IP reste la protection
        return valeur is not None and int(valeur) >= self.maximum

    def echec(self, email: str) -> int:
        """Compte un échec ; renvoie le nombre d'échecs de la fenêtre (0 si Redis en panne)."""
        try:
            return _compter(self.client, self._cle(email), self.fenetre_secondes)
        except RedisError as erreur:
            _panne("echecs-compte", erreur)
            return 0

    def effacer(self, email: str) -> None:
        try:
            self.client.delete(self._cle(email))
        except RedisError as erreur:
            _panne("echecs-compte", erreur)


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
