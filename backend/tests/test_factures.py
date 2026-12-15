"""Tests de l'étape 3 : paiements saisis, factures à la livraison, avoirs, PDF."""

from decimal import Decimal

import pytest
from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError

from app.core import events
from app.core.audit import JournalAudit
from app.core.montant_lettres import montant_en_lettres, nombre_en_lettres
from app.modules.commandes import service as commandes
from app.modules.commandes.models import Commande
from app.modules.erp.models import Facture
from tests.test_commandes import commander, inscrire

# --- Montant en lettres --------------------------------------------------------------


@pytest.mark.parametrize(
    ("nombre", "attendu"),
    [
        (0, "zéro"),
        (1, "un"),
        (16, "seize"),
        (21, "vingt et un"),
        (71, "soixante et onze"),
        (77, "soixante-dix-sept"),
        (80, "quatre-vingts"),
        (81, "quatre-vingt-un"),
        (91, "quatre-vingt-onze"),
        (100, "cent"),
        (101, "cent un"),
        (200, "deux cents"),
        (280, "deux cent quatre-vingts"),
        (1000, "mille"),
        (1990, "mille neuf cent quatre-vingt-dix"),
        (80_000, "quatre-vingt mille"),
        (200_000, "deux cent mille"),
        (1_000_000, "un million"),
        (200_000_000, "deux cents millions"),
        (2_500_000_000, "deux milliards cinq cents millions"),
    ],
)
def test_nombre_en_lettres(nombre, attendu):
    assert nombre_en_lettres(nombre) == attendu


def test_montant_en_lettres():
    assert montant_en_lettres(Decimal("84100")) == "quatre-vingt-quatre mille cent francs CFA"


# --- Préparation ---------------------------------------------------------------------


@pytest.fixture
def commande(client, db, produit, zone):
    """Une commande de 2 x 25 000 + 2 000 de livraison = 52 000 FCFA, en attente."""
    a = produit("25000", achat="18000")
    commander(client, [{"produit_id": a.id, "quantite": 2}], zone().id)
    return db.scalar(select(Commande))


def avancer(client, entete, commande_id, jusqua="livree"):
    gestionnaire = entete("gestionnaire")
    for statut in ("confirmee", "preparee", "expediee", "livree"):
        reponse = client.post(
            f"/api/admin/commandes/{commande_id}/statut",
            json={"statut": statut},
            headers=gestionnaire,
        )
        assert reponse.status_code == 200, reponse.text
        if statut == jusqua:
            return reponse.json()


def encaisser(client, entete, commande_id, role="gestionnaire", **paiement):
    return client.post(
        f"/api/admin/commandes/{commande_id}/paiements",
        json={"moyen": "especes_livraison", "montant": "52000", **paiement},
        headers=entete(role),
    )


# --- Paiements -----------------------------------------------------------------------


def test_acompte_wave_puis_solde_en_especes(client, entete, commande):
    sans_reference = encaisser(client, entete, commande.id, moyen="wave", montant="20000")
    assert sans_reference.status_code == 409
    acompte = encaisser(
        client, entete, commande.id, moyen="wave", montant="20000", reference_externe="T-ABC-123"
    )
    assert acompte.status_code == 201, acompte.text
    assert acompte.json()["statut_paiement"] == "partiel"
    assert Decimal(acompte.json()["reste_a_payer"]) == Decimal("32000")

    trop = encaisser(client, entete, commande.id, montant="40000")
    assert trop.status_code == 409  # pas plus que le reste à payer
    solde = encaisser(client, entete, commande.id, montant="32000", role="comptable")
    detail = solde.json()
    assert detail["statut_paiement"] == "paye"
    assert Decimal(detail["montant_paye"]) == Decimal("52000")
    assert [p["moyen"] for p in detail["paiements"]] == ["wave", "especes_livraison"]


def test_meme_reference_jamais_comptee_deux_fois(client, entete, commande):
    premier = encaisser(
        client, entete, commande.id, moyen="orange_money", montant="1000", reference_externe="OM-1"
    )
    assert premier.status_code == 201
    doublon = encaisser(
        client, entete, commande.id, moyen="orange_money", montant="1000", reference_externe="OM-1"
    )
    assert doublon.status_code == 409
    assert "déjà enregistrée" in doublon.json()["detail"]


def test_remboursement_reserve_au_comptable(client, entete, commande):
    detail = encaisser(client, entete, commande.id).json()
    paiement_id = detail["paiements"][0]["id"]
    url = f"/api/admin/paiements/{paiement_id}/remboursement"
    assert (
        client.post(url, json={"motif": "Retour"}, headers=entete("gestionnaire")).status_code
        == 403
    )
    reponse = client.post(url, json={"motif": "Retour"}, headers=entete("comptable"))
    assert reponse.status_code == 200
    assert reponse.json()["statut_paiement"] == "rembourse"
    assert reponse.json()["paiements"][0]["statut"] == "rembourse"
    # Deux fois le même remboursement : refusé
    assert (
        client.post(url, json={"motif": "Retour"}, headers=entete("comptable")).status_code == 409
    )


def test_pas_d_encaissement_sur_commande_annulee(client, entete, commande):
    client.post(
        f"/api/admin/commandes/{commande.id}/statut",
        json={"statut": "annulee"},
        headers=entete("gestionnaire"),
    )
    assert encaisser(client, entete, commande.id).status_code == 409


def test_le_client_ne_peut_pas_encaisser(client, entete, commande):
    assert encaisser(client, entete, commande.id, role="client").status_code == 403


# --- Facture à la livraison ----------------------------------------------------------


def test_facture_emise_a_la_livraison(client, db, entete, facturation, commande):
    facturation(True)
    avancer(client, entete, commande.id, jusqua="expediee")
    assert db.scalar(select(func.count()).select_from(Facture)) == 0  # pas avant la livraison
    avancer_livraison = client.post(
        f"/api/admin/commandes/{commande.id}/statut",
        json={"statut": "livree"},
        headers=entete("gestionnaire"),
    )
    assert avancer_livraison.status_code == 200
    facture = db.scalar(select(Facture))
    assert facture.numero.startswith("FAC-") and facture.numero.endswith("-000001")
    assert facture.total_ttc == commande.total_ttc == Decimal("52000")
    assert facture.client_snapshot["nom"] == "Awa Diop"
    assert facture.vendeur_snapshot["ninea"] == "001234567 2G3"
    journal = db.scalar(select(JournalAudit).where(JournalAudit.action == "facture.emise"))
    assert journal.acteur == "humain" and journal.utilisateur_id is not None

    documents = client.get(
        f"/api/admin/commandes/{commande.id}/documents", headers=entete("comptable")
    ).json()
    assert [d["numero"] for d in documents] == [facture.numero]


def test_sans_ninea_la_facture_attend(client, db, entete, facturation, commande):
    facturation(False)
    avancer(client, entete, commande.id)
    assert db.scalar(select(func.count()).select_from(Facture)) == 0
    comptable = entete("comptable")
    attente = client.get("/api/admin/factures/a-emettre", headers=comptable).json()
    assert attente["facturation_active"] is False
    assert [c["numero"] for c in attente["commandes"]] == [commande.numero]
    assert (
        client.post("/api/admin/factures/emettre-en-attente", headers=comptable).status_code == 409
    )

    facturation(True)  # le NINEA et le RCCM arrivent dans .env
    rattrapage = client.post("/api/admin/factures/emettre-en-attente", headers=comptable)
    assert rattrapage.json() == {"emises": 1}
    assert client.get("/api/admin/factures/a-emettre", headers=comptable).json()["commandes"] == []


def test_si_la_facture_echoue_la_livraison_est_annulee(db, entete, facturation, client, commande):
    """Bus synchrone (D-004) : un abonné qui échoue annule tout, statut compris."""
    facturation(True)
    avancer(client, entete, commande.id, jusqua="expediee")

    def en_panne(_donnees):
        raise RuntimeError("panne")

    events.abonner("commande.livree")(en_panne)
    with pytest.raises(RuntimeError):
        commandes.changer_statut(db, commande, "livree", auteur_id=None)
    db.rollback()
    assert db.scalar(select(Commande.statut)) == "expediee"
    assert db.scalar(select(func.count()).select_from(Facture)) == 0


def test_facture_et_lignes_figees_par_la_base(client, db, entete, facturation, commande):
    facturation(True)
    avancer(client, entete, commande.id)
    for ordre in (
        "UPDATE factures SET total_ttc = 1",
        "DELETE FROM factures",
        "UPDATE lignes_commande SET prix_unitaire_ht = 1",
        "DELETE FROM lignes_commande",
    ):
        with pytest.raises(DBAPIError), db.begin_nested():
            db.execute(text(ordre))


# --- Avoirs --------------------------------------------------------------------------


def test_avoir_annule_la_facture(client, db, entete, facturation, commande):
    facturation(True)
    avancer(client, entete, commande.id)
    facture = db.scalar(select(Facture))
    url = f"/api/admin/factures/{facture.id}/avoir"
    recus = []
    events.abonner("facture.avoir_emis")(recus.append)

    assert (
        client.post(url, json={"motif": "Retour"}, headers=entete("gestionnaire")).status_code
        == 403
    )
    reponse = client.post(url, json={"motif": "Routeur retourné"}, headers=entete("comptable"))
    assert reponse.status_code == 201, reponse.text
    avoir = reponse.json()
    assert avoir["type_facture"] == "avoir"
    assert avoir["numero"].endswith("-000002")  # même série continue
    assert avoir["facture_origine_numero"] == facture.numero
    assert len(recus) == 1

    deuxieme = client.post(url, json={"motif": "Encore"}, headers=entete("comptable"))
    assert deuxieme.status_code == 409
    sur_avoir = client.post(
        f"/api/admin/factures/{avoir['id']}/avoir",
        json={"motif": "x" * 5},
        headers=entete("comptable"),
    )
    assert sur_avoir.status_code == 409

    liste = client.get("/api/admin/factures", headers=entete("comptable")).json()
    assert liste["total"] == 2
    assert {e["numero"]: e["avoir_numero"] for e in liste["elements"]}[facture.numero] == avoir[
        "numero"
    ]
    assert (
        client.get("/api/admin/factures?type=avoir", headers=entete("comptable")).json()["total"]
        == 1
    )


# --- PDF -----------------------------------------------------------------------------


def test_pdf_back_office(client, db, entete, facturation, commande):
    facturation(True)
    avancer(client, entete, commande.id)
    facture = db.scalar(select(Facture))
    reponse = client.get(f"/api/admin/factures/{facture.id}/pdf", headers=entete("gestionnaire"))
    assert reponse.status_code == 200
    assert reponse.headers["content-type"] == "application/pdf"
    assert reponse.headers["cache-control"] == "private, no-store"
    assert reponse.content.startswith(b"%PDF")
    assert (
        client.get(f"/api/admin/factures/{facture.id}/pdf", headers=entete("client")).status_code
        == 403
    )


def test_le_client_telecharge_seulement_ses_factures(
    client, db, entete, facturation, produit, zone
):
    facturation(True)
    jeton = inscrire(client, email="awa@exemple.sn").json()["jeton_acces"]
    awa = {"Authorization": f"Bearer {jeton}"}
    a = produit("25000")
    z = zone()
    commander(client, [{"produit_id": a.id, "quantite": 1}], z.id, entetes=awa)
    commander(
        client,
        [{"produit_id": a.id, "quantite": 1}],
        z.id,
        email="autre@exemple.sn",
        telephone="78 000 00 01",
    )
    sienne, autre = db.scalars(select(Commande).order_by(Commande.id)).all()
    avancer(client, entete, sienne.id)
    avancer(client, entete, autre.id)
    facture_sienne = db.scalar(select(Facture).where(Facture.commande_id == sienne.id))
    facture_autre = db.scalar(select(Facture).where(Facture.commande_id == autre.id))

    documents = client.get(f"/api/compte/commandes/{sienne.numero}/documents", headers=awa).json()
    assert [d["id"] for d in documents] == [facture_sienne.id]
    base = f"/api/compte/commandes/{sienne.numero}/documents"
    assert client.get(f"{base}/{facture_sienne.id}/pdf", headers=awa).status_code == 200
    # Changer l'id dans l'URL ne donne pas la facture d'un autre (IDOR)
    assert client.get(f"{base}/{facture_autre.id}/pdf", headers=awa).status_code == 404
    assert (
        client.get(f"/api/compte/commandes/{autre.numero}/documents", headers=awa).status_code
        == 404
    )
