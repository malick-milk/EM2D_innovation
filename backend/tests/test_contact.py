"""Tests du formulaire de contact."""

import pytest
from sqlalchemy import select

from app.core import events
from app.modules.contact.models import DemandeContact
from app.modules.contact.schemas import normaliser_telephone

VALIDE = {
    "nom": "Aminata Sow",
    "email": "aminata@exemple.sn",
    "sujet": "produit",
    "message": "Bonjour, avez-vous des routeurs Wi-Fi 6 ?",
    "consentement": True,
}


@pytest.mark.parametrize(
    "saisie", ["77 123 45 67", "771234567", "+221 77 123 45 67", "00221771234567", "77-123-45-67"]
)
def test_telephone_normalise(saisie):
    assert normaliser_telephone(saisie) == "+221771234567"


@pytest.mark.parametrize("saisie", ["123", "77 123 45", "abc"])
def test_telephone_invalide(saisie):
    with pytest.raises(ValueError):
        normaliser_telephone(saisie)


def test_envoyer_un_message(client, db):
    reponse = client.post("/api/contact", json={**VALIDE, "email": "", "telephone": "77 123 45 67"})
    assert reponse.status_code == 201
    demande = db.scalars(select(DemandeContact)).one()
    assert demande.telephone == "+221771234567"
    assert demande.email is None
    assert demande.statut == "nouvelle"


@pytest.mark.parametrize(
    "modification",
    [
        {"email": None},  # ni e-mail ni téléphone
        {"consentement": False},
        {"message": "court"},
        {"sujet": "spam"},
        {"email": "pas-un-email"},
    ],
)
def test_messages_invalides(client, modification):
    assert client.post("/api/contact", json={**VALIDE, **modification}).status_code == 422


def test_robot_pris_au_piege(client, db):
    reponse = client.post("/api/contact", json={**VALIDE, "site_web": "http://spam.example"})
    assert reponse.status_code == 201  # le robot croit avoir réussi...
    assert db.scalars(select(DemandeContact)).first() is None  # ... mais rien n'est enregistré


def test_evenement_publie(client):
    recus = []
    events.abonner("contact.recu")(recus.append)
    try:
        client.post("/api/contact", json=VALIDE)
    finally:
        events.reinitialiser()
    assert recus and recus[0]["sujet"] == "produit"


def test_traitement_dans_le_back_office(client, entete):
    client.post("/api/contact", json=VALIDE)
    gestionnaire = entete("gestionnaire")
    demandes = client.get("/api/admin/demandes-contact", headers=gestionnaire).json()
    assert len(demandes) == 1
    reponse = client.patch(
        f"/api/admin/demandes-contact/{demandes[0]['id']}",
        headers=gestionnaire,
        json={"statut": "traitee"},
    )
    assert reponse.json()["statut"] == "traitee" and reponse.json()["traitee_le"]
    filtre = client.get(
        "/api/admin/demandes-contact", headers=gestionnaire, params={"statut": "nouvelle"}
    )
    assert filtre.json() == []
    assert client.get("/api/admin/demandes-contact", headers=entete("comptable")).status_code == 403
