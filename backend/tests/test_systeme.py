"""Tests de la route /api/sante, sans PostgreSQL ni Redis.

On remplace la dépendance get_verifications par de fausses vérifications :
c'est l'intérêt de l'injection de dépendances de FastAPI.
"""

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.modules.systeme.routes import get_verifications


def ok() -> None:
    pass


def en_panne() -> None:
    raise ConnectionError("mot_de_passe_secret@db")


@pytest.fixture
def client():
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_sante_tout_fonctionne(client):
    app.dependency_overrides[get_verifications] = lambda: {"base_de_donnees": ok, "cache": ok}
    reponse = client.get("/api/sante")
    assert reponse.status_code == 200
    assert reponse.json()["statut"] == "ok"
    assert reponse.json()["services"] == {"base_de_donnees": "ok", "cache": "ok"}


def test_sante_base_en_panne(client):
    app.dependency_overrides[get_verifications] = lambda: {"base_de_donnees": en_panne, "cache": ok}
    reponse = client.get("/api/sante")
    assert reponse.status_code == 503
    assert reponse.json()["statut"] == "degrade"
    assert reponse.json()["services"]["base_de_donnees"] == "indisponible"


def test_sante_ne_divulgue_pas_les_erreurs(client):
    app.dependency_overrides[get_verifications] = lambda: {"base_de_donnees": en_panne}
    assert "secret" not in client.get("/api/sante").text
