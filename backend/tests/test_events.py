"""Tests du bus d'événements interne."""

import pytest

from app.core import events


@pytest.fixture(autouse=True)
def bus_vide():
    events.reinitialiser()
    yield
    events.reinitialiser()


def test_un_abonne_recoit_les_donnees():
    recu = []

    @events.abonner("commande.validee")
    def noter(donnees):
        recu.append(donnees["commande_id"])

    assert events.publier("commande.validee", {"commande_id": 42}) == 1
    assert recu == [42]


def test_plusieurs_abonnes_dans_l_ordre():
    ordre = []
    events.abonner("commande.validee")(lambda d: ordre.append("stock"))
    events.abonner("commande.validee")(lambda d: ordre.append("revenu"))
    events.publier("commande.validee", {})
    assert ordre == ["stock", "revenu"]


def test_evenement_sans_abonne():
    assert events.publier("evenement.inconnu", {}) == 0


def test_une_erreur_d_abonne_remonte():
    # Indispensable : l'appelant doit pouvoir annuler toute la transaction.
    @events.abonner("commande.validee")
    def stock_insuffisant(donnees):
        raise ValueError("Stock insuffisant")

    with pytest.raises(ValueError):
        events.publier("commande.validee", {})
