"""Mesure d'audience (D-029) : collecte sans donnée personnelle, puis indicateurs."""

from datetime import datetime

import pytest
from sqlalchemy import func, select

from app.core.sequences import DAKAR
from app.modules.audience import collecte
from app.modules.audience.models import Visite

CHROME_PC = "Mozilla/5.0 (Windows NT 10.0) Chrome/130.0 Safari/537.36"
ANDROID = "Mozilla/5.0 (Linux; Android 14) Chrome/130.0 Mobile Safari/537.36"


# --- Classement (fonctions pures) --------------------------------------------------


@pytest.mark.parametrize(
    ("referent", "utm", "attendu"),
    [
        (None, None, ("direct", None)),
        ("https://www.google.sn/", None, ("moteur", "google.sn")),
        ("https://l.facebook.com/l.php?u=xyz", None, ("reseau_social", "l.facebook.com")),
        ("https://t.co/abc", None, ("reseau_social", "t.co")),
        ("https://em2d.sn/boutique", None, ("interne", None)),
        ("https://blog-tech.sn/article", None, ("site", "blog-tech.sn")),
        ("https://www.google.com/", "WhatsApp", ("campagne", "whatsapp")),
    ],
)
def test_source(referent, utm, attendu):
    assert collecte.source(referent, "em2d.sn", utm) == attendu


def test_type_de_page():
    assert collecte.type_page("/") == "accueil"
    assert collecte.type_page("/produits/routeur") == "produit"
    assert collecte.type_page("/boutique") == "liste"
    assert collecte.type_page("/admin/finances") == "autre"


def test_robots_et_appareils():
    assert collecte.est_un_robot("Googlebot/2.1") and collecte.est_un_robot("")
    assert collecte.est_un_robot("WhatsApp/2.24")  # aperçu du lien, pas une visite
    assert not collecte.est_un_robot(ANDROID)
    assert collecte.appareil(390, "") == "mobile" and collecte.appareil(1280, "") == "ordinateur"
    assert collecte.appareil(None, ANDROID) == "mobile"


def test_empreinte_stable_le_jour_meme_differente_le_lendemain():
    lundi = datetime(2026, 12, 14, 9, tzinfo=DAKAR)
    soir = datetime(2026, 12, 14, 22, tzinfo=DAKAR)
    mardi = datetime(2026, 12, 15, 9, tzinfo=DAKAR)
    a = collecte.empreinte("203.0.113.7", ANDROID, lundi)
    assert a == collecte.empreinte("203.0.113.7", ANDROID, soir)
    assert a != collecte.empreinte("203.0.113.7", ANDROID, mardi)
    assert a != collecte.empreinte("203.0.113.8", ANDROID, lundi)
    assert len(a) == 16 and "203" not in a


# --- Collecte par l'API ------------------------------------------------------------


def mesurer(client, chemin, agent=CHROME_PC, **autres):
    reponse = client.post("/api/mesure", json={"chemin": chemin, "agent": agent, **autres})
    assert reponse.status_code == 204, reponse.text


def visites(db):
    return list(db.scalars(select(Visite).order_by(Visite.id)))


def test_robot_ignore_sans_le_dire(client, db):
    mesurer(client, "/", agent="Googlebot/2.1")
    assert visites(db) == []


def test_le_jeton_de_suivi_n_est_jamais_enregistre(client, db):
    mesurer(client, "/suivi/9e5d6fe5-be8f-4f6a-84e5-54807800a953?nouvelle=1")
    mesurer(client, "/suivi/9e5d6fe5-be8f-4f6a-84e5-54807800a953")
    a, b = visites(db)
    assert a.chemin == b.chemin == "/suivi"
    assert (a.type_page, b.type_page) == ("confirmation", "autre")


def test_page_produit_recherche_et_campagne(client, db, produit):
    p = produit()
    mesurer(client, f"/produits/{p.slug}", referent="https://www.google.com/search?q=secret")
    mesurer(client, "/boutique?q=Produit%20%20TEST", referent="https://em2d.sn/", hote="em2d.sn")
    mesurer(client, "/boutique?q=tracteur")
    mesurer(client, "/?utm_source=whatsapp&utm_campaign=promo-tabaski", largeur=390)
    fiche, recherche, introuvable, campagne = visites(db)
    assert fiche.produit_id == p.id and fiche.source == "moteur"
    assert fiche.referent == "google.com"  # le domaine seul : jamais « q=secret »
    assert recherche.recherche == "produit test"  # minuscules, espaces simples
    assert (recherche.resultats, recherche.source) == (1, "interne")
    assert introuvable.resultats == 0
    assert (campagne.source, campagne.referent) == ("campagne", "whatsapp")
    assert campagne.campagne == "promo-tabaski"
    assert campagne.appareil == "mobile"


def test_mesure_refuse_un_chemin_qui_n_est_pas_du_site(client, db):
    mesure = {"chemin": "https://ailleurs.com/", "agent": CHROME_PC}
    reponse = client.post("/api/mesure", json=mesure)
    assert reponse.status_code == 204
    assert db.scalar(select(func.count()).select_from(Visite)) == 0
    assert client.post("/api/mesure", json={"chemin": "/", "evenement": "clic"}).status_code == 422


# --- Tableau de bord ---------------------------------------------------------------


def test_tableau_de_bord(client, db, entete, produit):
    p = produit()
    # Visiteur A (ordinateur, vient de Google) : parcours complet jusqu'à la commande
    mesurer(client, "/", referent="https://www.google.sn/", largeur=1280)
    mesurer(client, f"/produits/{p.slug}", referent="http://testserver/", hote="testserver")
    mesurer(client, f"/produits/{p.slug}", evenement="ajout_panier", produit_id=p.id)
    mesurer(client, "/commande", referent="http://testserver/panier", hote="testserver")
    mesurer(client, "/commande", evenement="commande")
    # Visiteur B (téléphone, arrive directement) : une seule page puis s'en va
    mesurer(client, "/", agent=ANDROID, largeur=390)

    reponse = client.get("/api/admin/audience", headers=entete("gestionnaire"))
    assert reponse.status_code == 200, reponse.text
    a = reponse.json()
    assert a["visites"]["valeur"] == "2" and a["pages_vues"]["valeur"] == "4"
    assert [e["visites"] for e in a["entonnoir"]] == [2, 1, 1, 1, 1]
    assert a["taux_conversion"]["valeur"] == "50.0" and a["taux_rebond"] == "50.0"
    assert {s["source"]: (s["visites"], s["commandes"]) for s in a["sources"]} == {
        "moteur": (1, 1),
        "direct": (1, 0),
    }
    assert {x["appareil"] for x in a["appareils"]} == {"ordinateur", "mobile"}
    top = a["produits"][0]
    assert (top["produit_id"], top["vues"], top["visites"], top["ajouts"]) == (p.id, 1, 1, 1)
    assert len(a["heures"]) == 24 and sum(h["pages_vues"] for h in a["heures"]) == 4
    assert a["referents"] == [{"referent": "google.sn", "source": "moteur", "visites": 1}]


def test_tableau_de_bord_reserve_a_la_gestion(client, entete):
    assert client.get("/api/admin/audience").status_code == 401
    assert client.get("/api/admin/audience", headers=entete("comptable")).status_code == 403
    a_l_envers = {"debut": "2026-12-10", "fin": "2026-12-01"}
    erreur = client.get("/api/admin/audience", headers=entete("gestionnaire"), params=a_l_envers)
    assert erreur.status_code == 422
