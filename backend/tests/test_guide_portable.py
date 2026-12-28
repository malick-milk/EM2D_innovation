"""Guide « Votre portable » (D-039) : fiches des portables, score, classement."""

import pytest
from sqlalchemy import select, text

from app.core.audit import JournalAudit
from app.modules.catalogue.schemas import FichePortable
from app.modules.catalogue.service import ReponsesGuide, evaluer
from tests.test_catalogue import categorie_id, creer_produit, gestionnaire  # noqa: F401

FICHE = {"etat": "neuf", "systeme": "pc", "usages": ["bureau", "maison"], "poids_kg": "1.4"}
REPONSES = {
    "etat": "neuf",
    "systeme": "pc",
    "usage": "bureau",
    "mobilite": "quotidien",
}


# --- La règle de score, sans base de données (fonction pure) -------------------


def _evaluer(fiche=None, **reponses) -> dict[str, bool]:
    fiche_lue = FichePortable.model_validate(fiche or FICHE)
    return evaluer(fiche_lue, ReponsesGuide(**(REPONSES | reponses)))


def test_tous_les_criteres_remplis():
    assert all(_evaluer().values())


@pytest.mark.parametrize(
    ("reponses", "critere"),
    [
        ({"etat": "reconditionne"}, "etat"),
        ({"systeme": "mac"}, "systeme"),
        ({"usage": "gaming"}, "usage"),
    ],
)
def test_un_critere_manque(reponses, critere):
    resultat = _evaluer(**reponses)
    assert resultat[critere] is False
    assert sum(resultat.values()) == 3


def test_peu_importe_et_je_ne_sais_pas_acceptent_tout():
    fiche = FICHE | {"etat": "reconditionne", "systeme": "mac"}
    resultat = _evaluer(fiche, etat="egal", systeme="nsp")
    assert resultat["etat"] and resultat["systeme"]


@pytest.mark.parametrize(
    ("poids", "mobilite", "attendu"),
    [
        ("1.5", "quotidien", True),
        ("1.6", "quotidien", False),
        ("2.2", "parfois", True),
        ("2.3", "parfois", False),
        ("3.0", "bureau", True),
        (None, "bureau", True),
        (None, "parfois", False),  # poids inconnu : on ne promet pas la légèreté
    ],
)
def test_mobilite_selon_le_poids(poids, mobilite, attendu):
    assert _evaluer(FICHE | {"poids_kg": poids}, mobilite=mobilite)["mobilite"] is attendu


# --- La fiche dans le back-office -----------------------------------------------


@pytest.fixture
def portable(creer_produit, db):  # noqa: F811
    """Fabrique un portable publié, avec sa fiche et du stock."""

    def fabriquer(nom, prix="395000", stock=5, **fiche):
        produit = creer_produit(
            nom,
            categorie="ordinateurs-portables",
            prix_vente_ht=prix,
            fiche_portable=FICHE | fiche,
        )
        db.execute(
            text("UPDATE produits SET stock_actuel = :s WHERE id = :id"),
            {"s": stock, "id": produit["id"]},
        )
        db.commit()
        return produit

    return fabriquer


def test_creation_avec_fiche(client, portable):
    produit = portable("Portable 14 pouces", usages=["donnees", "creation", "bureau", "creation"])
    fiche = client.get(f"/api/produits/{produit['slug']}").json()["fiche_portable"]
    # Le doublon disparaît (set) et l'ordre est celui du guide
    assert fiche == FICHE | {"usages": ["bureau", "creation", "donnees"], "autonomie_h": None}


def test_produit_sans_fiche(client, creer_produit):  # noqa: F811
    produit = creer_produit("Routeur")
    assert client.get(f"/api/produits/{produit['slug']}").json()["fiche_portable"] is None


@pytest.mark.parametrize(
    "fiche",
    [
        FICHE | {"etat": "occasion"},
        FICHE | {"systeme": "linux"},
        FICHE | {"usages": []},
        FICHE | {"usages": ["cuisine"]},
        FICHE | {"poids_kg": "0"},
        FICHE | {"autonomie_h": 72},
    ],
)
def test_fiche_invalide_refusee(client, db, gestionnaire, fiche):  # noqa: F811
    reponse = client.post(
        "/api/admin/produits",
        headers=gestionnaire,
        json={
            "reference": "TST-9999",
            "nom": "Portable",
            "categorie_id": categorie_id(db, "ordinateurs-portables"),
            "prix_vente_ht": "300000",
            "fiche_portable": fiche,
        },
    )
    assert reponse.status_code == 422


def test_la_base_refuse_aussi_une_fiche_invalide(db, portable):
    """Défense en profondeur : la contrainte CHECK tient même sans Pydantic."""
    produit = portable("Portable")
    with pytest.raises(Exception, match="check"):
        db.execute(
            text("UPDATE fiches_portables SET usages = '{cuisine}' WHERE produit_id = :id"),
            {"id": produit["id"]},
        )
    db.rollback()


def test_modifier_puis_supprimer_la_fiche(client, db, gestionnaire, portable):  # noqa: F811
    produit = portable("Portable")
    url = f"/api/admin/produits/{produit['id']}"

    # Champ absent : la fiche ne bouge pas
    reponse = client.patch(url, headers=gestionnaire, json={"nom": "Portable 2"})
    assert reponse.json()["fiche_portable"]["etat"] == "neuf"

    nouvelle = FICHE | {"etat": "reconditionne", "autonomie_h": 9}
    reponse = client.patch(url, headers=gestionnaire, json={"fiche_portable": nouvelle})
    assert reponse.json()["fiche_portable"]["etat"] == "reconditionne"
    assert reponse.json()["fiche_portable"]["autonomie_h"] == 9

    # null : la fiche est supprimée (la ligne disparaît de la table)
    reponse = client.patch(url, headers=gestionnaire, json={"fiche_portable": None})
    assert reponse.json()["fiche_portable"] is None
    assert db.scalar(text("SELECT count(*) FROM fiches_portables")) == 0

    actions = db.scalars(
        select(JournalAudit.action).where(JournalAudit.action == "produit.fiche_portable_modifiee")
    ).all()
    assert len(actions) == 2  # le changement d'état, puis la suppression


# --- Le guide public -------------------------------------------------------------


def _guide(client, **reponses):
    reponse = client.get("/api/guide-portable", params=REPONSES | reponses)
    assert reponse.status_code == 200, reponse.text
    return reponse.json()


def test_seuls_les_portables_adaptes_du_moins_cher_au_plus_cher(client, portable):
    portable("Lourd", poids_kg="2.5")  # 3 critères (mobilité manque) : écarté
    portable("Mac", systeme="mac")  # 3 critères : écarté
    portable("Idéal", prix="900000")  # 4 critères
    portable("Idéal moins cher", prix="350000")  # 4 critères, moins cher
    resultats = _guide(client)
    assert [r["produit"]["nom"] for r in resultats] == ["Idéal moins cher", "Idéal"]
    assert [r["score"] for r in resultats] == [4, 4]
    assert all(resultats[0]["criteres"].values())
    assert set(resultats[0]["criteres"]) == {"etat", "systeme", "usage", "mobilite"}


def test_le_prix_ne_compte_plus(client, portable):
    """Plus de question budget : un portable cher mais adapté est montré."""
    portable("Très cher", prix="3000000")
    assert [r["produit"]["nom"] for r in _guide(client)] == ["Très cher"]


def test_aucun_adapte_les_plus_proches(client, portable):
    portable("Lourd", poids_kg="2.5")  # 3 critères
    portable("Mac lourd", systeme="mac", poids_kg="2.5")  # 2 critères
    resultats = _guide(client)
    assert [(r["produit"]["nom"], r["score"]) for r in resultats] == [("Lourd", 3)]
    assert resultats[0]["criteres"]["mobilite"] is False


def test_seuls_les_portables_vendables(client, gestionnaire, portable, creer_produit):  # noqa: F811
    portable("En stock")
    portable("Rupture", stock=0)
    cache = portable("Caché")
    client.patch(f"/api/admin/produits/{cache['id']}", headers=gestionnaire, json={"publie": False})
    creer_produit("Routeur sans fiche")
    assert [r["produit"]["nom"] for r in _guide(client)] == ["En stock"]


def test_a_score_egal_l_usage_passe_avant(client, portable):
    portable("Léger mais trop faible", prix="300000", usages=["maison"])  # usage manque
    portable("Adapté mais lourd", prix="500000", poids_kg="2.6")  # mobilité manque
    resultats = _guide(client)
    assert [r["score"] for r in resultats] == [3, 3]
    assert resultats[0]["produit"]["nom"] == "Adapté mais lourd"


def test_tous_les_adaptes_sont_montres(client, portable):
    for i in range(8):
        portable(f"Portable {i}")
    assert len(_guide(client)) == 8  # plus de limite à 6


def test_garde_fou_sur_la_taille_de_la_reponse(client, portable, monkeypatch):
    from app.modules.catalogue import service

    monkeypatch.setattr(service, "PLAFOND_RESULTATS_GUIDE", 3)
    for i in range(5):
        portable(f"Portable {i}")
    assert len(_guide(client)) == 3


def test_reponse_hors_liste_refusee(client):
    hors_liste = REPONSES | {"usage": "cuisine"}
    assert client.get("/api/guide-portable", params=hors_liste).status_code == 422
    sans_usage = {k: v for k, v in REPONSES.items() if k != "usage"}
    assert client.get("/api/guide-portable", params=sans_usage).status_code == 422
    # Injection SQL dans un paramètre : refusée par la liste fermée avant toute requête
    injection = REPONSES | {"etat": "neuf' OR '1'='1"}
    assert client.get("/api/guide-portable", params=injection).status_code == 422


def test_un_ancien_lien_avec_budget_marche_encore(client, portable):
    """Les liens partagés avant la suppression de la question : budget est ignoré."""
    portable("Portable")
    reponse = client.get("/api/guide-portable", params=REPONSES | {"budget": "0-300"})
    assert reponse.status_code == 200 and len(reponse.json()) == 1


def test_le_guide_ne_divulgue_pas_le_prix_d_achat(client, portable):
    portable("Portable")
    assert "prix_achat_ref" not in _guide(client)[0]["produit"]
