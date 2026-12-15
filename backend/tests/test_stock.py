"""Tests de l'étape 4 : stock, fournisseurs, bons de commande, ventes internes."""

import threading
import time
from decimal import Decimal

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError
from sqlalchemy.orm import Session

from app.core.database import engine
from app.modules.catalogue.models import Categorie, Produit
from app.modules.commandes.models import Commande
from app.modules.erp import stock
from app.modules.erp.models import Facture, MouvementStock
from tests.test_commandes import commander

# --- Préparation ---------------------------------------------------------------------


def mouvements(db, produit_id):
    return db.execute(
        select(MouvementStock.type, MouvementStock.quantite, MouvementStock.stock_apres)
        .where(MouvementStock.produit_id == produit_id)
        .order_by(MouvementStock.id)
    ).all()


def controle_vide(db):
    """D-010 : la copie stock_actuel est toujours égale à la somme des mouvements."""
    return db.execute(text("SELECT count(*) FROM v_controle_stock")).scalar() == 0


def statut(client, entete, commande_id, nouveau, role="gestionnaire"):
    return client.post(
        f"/api/admin/commandes/{commande_id}/statut",
        json={"statut": nouveau},
        headers=entete(role),
    )


# --- Coût moyen pondéré --------------------------------------------------------------


def test_cmup():
    # 8 en stock à 26 000, 10 reçus à 28 000 -> (208 000 + 280 000) / 18
    assert stock.cmup(8, Decimal("26000"), 10, Decimal("28000")) == Decimal("27111.11")
    # Stock vide : le coût de l'entrée devient le coût moyen
    assert stock.cmup(0, Decimal("26000"), 5, Decimal("30000")) == Decimal("30000.00")


# --- Inventaire initial et mouvements manuels ----------------------------------------


def test_inventaire_initial_une_seule_fois(client, db, entete, produit):
    a, b = produit(stock=0, achat="0"), produit(stock=0)
    gestionnaire = entete("gestionnaire")
    reponse = client.post(
        "/api/admin/stock/inventaire-initial",
        json={
            "lignes": [
                {"produit_id": a.id, "quantite": 12, "cout_unitaire": "26000"},
                {"produit_id": b.id, "quantite": 3},
            ]
        },
        headers=gestionnaire,
    )
    assert reponse.status_code == 201, reponse.text
    db.refresh(a)
    assert (a.stock_actuel, a.prix_achat_ref) == (12, Decimal("26000"))

    # Une seconde saisie serait un ajustement déguisé : refusée, sans rien écrire
    deuxieme = client.post(
        "/api/admin/stock/inventaire-initial",
        json={"lignes": [{"produit_id": a.id, "quantite": 1}]},
        headers=gestionnaire,
    )
    assert deuxieme.status_code == 409
    manuel = client.post(
        f"/api/admin/produits/{b.id}/mouvements",
        json={"type": "stock_initial", "quantite": 5, "motif": "Recomptage"},
        headers=gestionnaire,
    )
    assert manuel.status_code == 409
    assert controle_vide(db)


def test_ajustement_motive_et_jamais_negatif(client, db, entete, produit):
    a = produit(stock=10)
    gestionnaire = entete("gestionnaire")
    url = f"/api/admin/produits/{a.id}/mouvements"
    sans_motif = client.post(
        url, json={"type": "ajustement", "quantite": -1, "motif": "x"}, headers=gestionnaire
    )
    assert sans_motif.status_code == 422
    trop = client.post(
        url, json={"type": "ajustement", "quantite": -11, "motif": "Casse"}, headers=gestionnaire
    )
    assert trop.status_code == 409
    casse = client.post(
        url,
        json={"type": "ajustement", "quantite": -2, "motif": "Casse au déballage"},
        headers=gestionnaire,
    )
    assert casse.status_code == 201
    assert casse.json()["stock_apres"] == 8
    # Le sens d'un retour fournisseur vient du type : saisir 3 enlève 3
    retour = client.post(
        url,
        json={"type": "retour_fournisseur", "quantite": 3, "motif": "Lot défectueux"},
        headers=gestionnaire,
    )
    assert retour.json()["quantite"] == -3
    historique = client.get(url, headers=gestionnaire).json()
    assert historique["total"] == 3
    assert historique["elements"][0]["type"] == "retour_fournisseur"  # le plus récent d'abord
    assert historique["elements"][0]["auteur_nom"] == "Test Gestionnaire"
    # Une vente ou un achat ne se saisit pas à la main
    vente = client.post(
        url, json={"type": "sortie_vente", "quantite": 1, "motif": "Vente"}, headers=gestionnaire
    )
    assert vente.status_code == 422
    assert controle_vide(db)


def test_mouvements_ajout_seul(db, produit):
    produit(stock=5)
    for ordre in ("UPDATE mouvements_stock SET quantite = 50", "DELETE FROM mouvements_stock"):
        with pytest.raises(DBAPIError), db.begin_nested():
            db.execute(text(ordre))
    # Et la copie du stock ne peut pas être négative (contrainte CHECK)
    with pytest.raises(DBAPIError), db.begin_nested():
        db.execute(text("UPDATE produits SET stock_actuel = -1"))


def test_ecart_detecte_par_le_controle(client, db, entete, produit):
    a = produit(stock=5)
    db.execute(text("UPDATE produits SET stock_actuel = 7 WHERE id = :id"), {"id": a.id})
    ecarts = client.get("/api/admin/stock/controle", headers=entete("administrateur")).json()
    assert ecarts == [{"id": a.id, "reference": a.reference, "stock_actuel": 7, "stock_calcule": 5}]


# --- Ventes : sortie à la confirmation, retour à l'annulation ------------------------


def test_confirmation_sort_du_stock_et_annulation_rend(client, db, entete, produit, zone):
    a = produit(stock=10)
    commander(client, [{"produit_id": a.id, "quantite": 3}], zone().id)
    commande = db.scalar(select(Commande))
    db.refresh(a)
    assert a.stock_actuel == 10  # une commande en attente ne réserve rien

    assert statut(client, entete, commande.id, "confirmee").status_code == 200
    db.refresh(a)
    assert a.stock_actuel == 7
    assert statut(client, entete, commande.id, "annulee").status_code == 200
    db.refresh(a)
    assert a.stock_actuel == 10
    assert [m.type for m in mouvements(db, a.id)] == [
        "stock_initial",
        "sortie_vente",
        "annulation_vente",
    ]
    assert controle_vide(db)


def test_commande_refusee_si_stock_insuffisant(client, db, produit, zone):
    a = produit(stock=1)
    calcul = client.post(
        "/api/panier/calcul", json={"lignes": [{"produit_id": a.id, "quantite": 2}]}
    ).json()
    assert calcul["lignes"][0]["quantite_max"] == 1
    assert calcul["stock_insuffisant"] == [a.id]

    reponse = commander(client, [{"produit_id": a.id, "quantite": 2}], zone().id)
    assert reponse.status_code == 409
    assert "Stock insuffisant" in reponse.json()["detail"]
    assert db.scalar(select(func.count()).select_from(Commande)) == 0


def test_deux_commandes_pour_le_dernier_article(client, db, entete, produit, zone):
    """Deux clients commandent le dernier article : la seconde confirmation est refusée
    et la commande reste en attente (rien n'est écrit à moitié)."""
    a = produit(stock=1)
    z = zone().id
    commander(client, [{"produit_id": a.id, "quantite": 1}], z)
    commander(client, [{"produit_id": a.id, "quantite": 1}], z, email="binta@exemple.sn")
    premiere, seconde = db.scalars(select(Commande).order_by(Commande.id)).all()

    assert statut(client, entete, premiere.id, "confirmee").status_code == 200
    refus = statut(client, entete, seconde.id, "confirmee")
    assert refus.status_code == 409
    assert "Stock insuffisant" in refus.json()["detail"]
    db.refresh(seconde)
    assert seconde.statut == "en_attente"
    db.refresh(a)
    assert a.stock_actuel == 0
    assert controle_vide(db)


def test_disponibilite_publique(client, produit):
    for quantite, attendu, restant in (
        (0, "rupture", None),
        (2, "stock_limite", 2),
        (9, "en_stock", None),
    ):
        p = produit(stock=quantite)
        fiche = client.get(f"/api/produits/{p.slug}").json()
        assert (fiche["disponibilite"], fiche["stock_restant"]) == (attendu, restant)


def test_deux_ventes_simultanees_du_dernier_article(base_de_test):
    """Le verrou SELECT ... FOR UPDATE, avec deux vraies connexions concurrentes.

    Les autres tests tournent dans une transaction jamais validée : invisible d'une
    autre connexion. Ici les données sont réellement validées, puis effacées.
    """
    with Session(engine) as db:
        categorie = db.scalar(select(Categorie.id).limit(1))
        p = Produit(
            reference="CON-9999",
            nom="Produit concurrence",
            slug="produit-concurrence",
            categorie_id=categorie,
            prix_vente_ht=Decimal("1000"),
        )
        db.add(p)
        db.flush()
        stock.enregistrer(db, p, type="stock_initial", quantite=1, motif="Test concurrence")
        db.commit()
        produit_id = p.id

    depart = threading.Barrier(2)
    resultats: list[str] = []

    def vendre():
        with Session(engine) as db:
            depart.wait()
            try:
                stock.mouvement_manuel(
                    db, produit_id, "ajustement", -1, "Vente simultanée", auteur_id=None
                )
                time.sleep(0.3)  # garde le verrou : l'autre fil doit attendre
                db.commit()
                resultats.append("vendu")
            except stock.StockInsuffisant:
                db.rollback()
                resultats.append("refuse")

    fils = [threading.Thread(target=vendre) for _ in range(2)]
    try:
        for f in fils:
            f.start()
        for f in fils:
            f.join(timeout=10)
        assert sorted(resultats) == ["refuse", "vendu"]
        with Session(engine) as db:
            assert db.get(Produit, produit_id).stock_actuel == 0
    finally:
        # Nettoyage : les mouvements sont en ajout seul, on lève le déclencheur le
        # temps d'effacer ce test (droit du propriétaire de la table, base de test)
        with engine.begin() as connexion:
            connexion.execute(text("ALTER TABLE mouvements_stock DISABLE TRIGGER USER"))
            connexion.execute(
                text("DELETE FROM mouvements_stock WHERE produit_id = :id"), {"id": produit_id}
            )
            connexion.execute(text("ALTER TABLE mouvements_stock ENABLE TRIGGER USER"))
            connexion.execute(text("DELETE FROM produits WHERE id = :id"), {"id": produit_id})


# --- Fournisseurs, prix d'achat, bons de commande ------------------------------------


@pytest.fixture
def fournisseur(client, entete):
    def fabriquer(nom="Grossiste Dakar") -> dict:
        reponse = client.post(
            "/api/admin/fournisseurs",
            json={"nom": nom, "telephone": "33 800 00 00"},
            headers=entete("gestionnaire"),
        )
        assert reponse.status_code == 201, reponse.text
        return reponse.json()

    return fabriquer


def test_fournisseur_unique_et_tarif_principal(client, entete, produit, fournisseur):
    gestionnaire = entete("gestionnaire")
    f1, f2 = fournisseur(), fournisseur("Importateur Thiès")
    doublon = client.post(
        "/api/admin/fournisseurs", json={"nom": "Grossiste Dakar"}, headers=gestionnaire
    )
    assert doublon.status_code == 409
    a = produit()
    url = f"/api/admin/produits/{a.id}/tarifs"
    client.put(
        url,
        json={"fournisseur_id": f1["id"], "prix_achat": "17000", "fournisseur_principal": True},
        headers=gestionnaire,
    )
    tarifs = client.put(
        url,
        json={"fournisseur_id": f2["id"], "prix_achat": "16500", "fournisseur_principal": True},
        headers=gestionnaire,
    ).json()
    # Un seul fournisseur principal : le nouveau a pris la place de l'ancien
    assert [(t["fournisseur_id"], t["fournisseur_principal"]) for t in tarifs] == [
        (f2["id"], True),
        (f1["id"], False),
    ]


def test_bon_de_commande_reception_partielle_puis_totale(client, db, entete, produit, fournisseur):
    gestionnaire = entete("gestionnaire")
    f = fournisseur()
    a = produit(stock=8, achat="26000")
    a.seuil_alerte = 10  # 8 en stock : le produit est en alerte
    client.put(
        f"/api/admin/produits/{a.id}/tarifs",
        json={"fournisseur_id": f["id"], "prix_achat": "28000"},
        headers=gestionnaire,
    )
    bon = client.post(
        "/api/admin/bons-commande",
        json={"fournisseur_id": f["id"], "lignes": [{"produit_id": a.id, "quantite": 10}]},
        headers=gestionnaire,
    ).json()
    assert bon["numero"].startswith("BC-")
    assert bon["statut"] == "brouillon"
    ligne = bon["lignes"][0]
    assert ligne["prix_achat_unitaire"] == "28000.00"  # repris du prix fournisseur
    assert bon["total_ht"] == "280000.00"

    url = f"/api/admin/bons-commande/{bon['id']}"
    recevoir = {"lignes": [{"ligne_id": ligne["id"], "quantite": 4}]}
    assert client.post(f"{url}/reception", json=recevoir, headers=gestionnaire).status_code == 409
    assert client.post(f"{url}/envoyer", headers=gestionnaire).json()["statut"] == "envoye"
    modification = client.put(
        url,
        json={"fournisseur_id": f["id"], "lignes": [{"produit_id": a.id, "quantite": 1}]},
        headers=gestionnaire,
    )
    assert modification.status_code == 409  # le fournisseur a déjà le bon

    alerte = client.get("/api/admin/stock/alertes", headers=gestionnaire).json()
    assert {"id": a.id, "en_commande": 10}.items() <= next(
        x for x in alerte if x["id"] == a.id
    ).items()

    partiel = client.post(f"{url}/reception", json=recevoir, headers=gestionnaire).json()
    assert partiel["statut"] == "partiellement_recu"
    assert partiel["lignes"][0]["reste_a_recevoir"] == 6
    db.refresh(a)
    # (8 x 26 000 + 4 x 28 000) / 12 = 26 666,67
    assert (a.stock_actuel, a.prix_achat_ref) == (12, Decimal("26666.67"))

    trop = {"lignes": [{"ligne_id": ligne["id"], "quantite": 7}]}
    assert client.post(f"{url}/reception", json=trop, headers=gestionnaire).status_code == 409
    solde = {"lignes": [{"ligne_id": ligne["id"], "quantite": 6}]}
    assert (
        client.post(f"{url}/reception", json=solde, headers=gestionnaire).json()["statut"] == "recu"
    )
    assert client.post(f"{url}/annuler", headers=gestionnaire).status_code == 409
    db.refresh(a)
    assert a.stock_actuel == 18
    assert [m.type for m in mouvements(db, a.id)] == [
        "stock_initial",
        "entree_achat",
        "entree_achat",
    ]
    assert controle_vide(db)


def test_droits_achats_et_stock(client, entete):
    comptable, client_connecte = entete("comptable"), entete("client")
    assert client.get("/api/admin/stock", headers=comptable).status_code == 200
    assert client.get("/api/admin/stock/resume", headers=comptable).status_code == 200
    assert (
        client.post("/api/admin/fournisseurs", json={"nom": "X"}, headers=comptable).status_code
        == 403
    )
    assert client.get("/api/admin/stock", headers=client_connecte).status_code == 403
    assert client.get("/api/admin/stock").status_code == 401
    # Le contrôle de cohérence est réservé à l'administrateur
    assert (
        client.get("/api/admin/stock/controle", headers=entete("gestionnaire")).status_code == 403
    )


def test_valeur_du_stock(client, entete, produit):
    produit(stock=4, achat="10000")
    produit(stock=2, achat="2500")
    resume = client.get("/api/admin/stock/resume", headers=entete("comptable")).json()
    assert Decimal(resume["valeur"]) == Decimal("45000")


# --- Ventes saisies par l'équipe (ERP-04) --------------------------------------------


def vente_interne(client, entete, lignes, **autres):
    return client.post(
        "/api/admin/commandes",
        json={
            "lignes": lignes,
            "coordonnees": {"nom": "Client comptoir", "telephone": "77 555 44 33"},
            **autres,
        },
        headers=entete("gestionnaire"),
    )


def test_vente_au_comptoir(client, db, entete, facturation, produit):
    facturation(True)
    a = produit("25000", stock=5)
    reponse = vente_interne(
        client, entete, [{"produit_id": a.id, "quantite": 2}], remise_immediate=True
    )
    assert reponse.status_code == 201, reponse.text
    vente = reponse.json()
    assert vente["statut"] == "livree"
    assert vente["total_ttc"] == "50000.00"  # retrait au magasin : pas de frais
    commande = db.get(Commande, vente["id"])
    assert (commande.canal, commande.adresse_livraison) == ("interne", "Retrait au magasin")
    db.refresh(a)
    assert a.stock_actuel == 3
    assert db.scalar(select(func.count()).select_from(Facture)) == 1


def test_vente_interne_refusee_sans_stock_ne_cree_rien(client, db, entete, produit):
    a = produit(stock=1)
    reponse = vente_interne(
        client, entete, [{"produit_id": a.id, "quantite": 2}], remise_immediate=True
    )
    assert reponse.status_code == 409
    assert db.scalar(select(func.count()).select_from(Commande)) == 0


def test_vente_interne_a_livrer(client, db, entete, produit, zone):
    a = produit(stock=5)
    z = zone().id
    sans_adresse = vente_interne(client, entete, [{"produit_id": a.id, "quantite": 1}], zone_id=z)
    assert sans_adresse.status_code == 409
    reponse = vente_interne(
        client,
        entete,
        [{"produit_id": a.id, "quantite": 1}],
        zone_id=z,
        coordonnees={
            "nom": "Fatou Ndiaye",
            "telephone": "78 111 22 33",
            "adresse": "Cité Keur Gorgui, villa 12",
            "ville": "Dakar",
        },
    )
    assert reponse.status_code == 201
    assert reponse.json()["statut"] == "en_attente"  # suit ensuite le cycle normal
    db.refresh(a)
    assert a.stock_actuel == 5
    assert (
        client.post(
            "/api/admin/commandes",
            json={"lignes": [{"produit_id": a.id, "quantite": 1}]},
            headers=entete("gestionnaire"),
        ).status_code
        == 422  # ni fiche client, ni coordonnées
    )
