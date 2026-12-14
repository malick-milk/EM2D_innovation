"""Tests du limiteur de requêtes, avec un faux Redis (un simple dictionnaire)."""

import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app.core.limiteur import Limiteur, adresse_client


def requete(ip_directe: str, xff: str | None = None) -> Request:
    entetes = [(b"x-forwarded-for", xff.encode())] if xff else []
    return Request({"type": "http", "client": (ip_directe, 1234), "headers": entetes})


class FauxRedis:
    def __init__(self):
        self.valeurs: dict[str, int] = {}
        self.expirations: dict[str, int] = {}

    def incr(self, cle):
        self.valeurs[cle] = self.valeurs.get(cle, 0) + 1
        return self.valeurs[cle]

    def expire(self, cle, secondes):
        self.expirations[cle] = secondes


class RedisEnPanne:
    def incr(self, cle):
        raise ConnectionError

    def expire(self, cle, secondes):
        raise ConnectionError


def test_bloque_au_dela_du_maximum():
    faux = FauxRedis()
    limiteur = Limiteur("contact", maximum=3, fenetre_secondes=3600, client=faux)
    for _ in range(3):
        limiteur.verifier("203.0.113.7")
    with pytest.raises(HTTPException) as erreur:
        limiteur.verifier("203.0.113.7")
    assert erreur.value.status_code == 429
    assert faux.expirations == {"limite:contact:203.0.113.7": 3600}


def test_chaque_adresse_a_son_compteur():
    limiteur = Limiteur("contact", maximum=1, fenetre_secondes=60, client=FauxRedis())
    limiteur.verifier("203.0.113.7")
    limiteur.verifier("198.51.100.4")  # une autre IP n'est pas bloquée


def test_redis_en_panne_ne_bloque_pas_le_site():
    Limiteur("contact", maximum=1, fenetre_secondes=60, client=RedisEnPanne()).verifier("1.2.3.4")


def test_adresse_directe_sans_intermediaire():
    assert adresse_client(requete("203.0.113.7")) == "203.0.113.7"


def test_en_tete_ignore_si_la_requete_ne_vient_pas_d_un_intermediaire():
    # Un visiteur qui appelle l'API directement ne peut pas choisir son adresse
    assert adresse_client(requete("203.0.113.7", "1.1.1.1")) == "203.0.113.7"


def test_adresse_transmise_par_next_js():
    assert adresse_client(requete("172.18.0.5", "203.0.113.7")) == "203.0.113.7"


def test_adresse_inventee_par_le_client_ignoree():
    # Le client a écrit « 1.1.1.1 » ; le proxy (10.0.0.2) a vu 203.0.113.7
    requete_falsifiee = requete("172.18.0.5", "1.1.1.1, 203.0.113.7, 10.0.0.2")
    assert adresse_client(requete_falsifiee) == "203.0.113.7"
