"""Tests de l'étape 5 : devis, dépenses, revenus divers, indicateurs et rapports."""

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from io import BytesIO
from pathlib import Path

import pytest
from openpyxl import load_workbook
from sqlalchemy import select, text

from app.core.audit import JournalAudit
from app.core.config import get_settings
from app.modules.commandes.models import Commande
from app.modules.erp import indicateurs
from app.modules.erp.models import CategorieDepense, Devis
from tests.test_stock import vente_interne

PDF_MINIMAL = b"%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF"
PNG_MINIMAL = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32


def coord(**autres):
    return {"nom": "Société Ndiaye", "telephone": "77 600 11 22", "ville": "Thiès", **autres}


def nouveau_devis(client, entete, lignes, role="gestionnaire", **autres):
    return client.post(
        "/api/admin/devis",
        json={"lignes": lignes, "coordonnees": coord(), **autres},
        headers=entete(role),
    )


def categorie(db, charge=True) -> int:
    return db.scalar(select(CategorieDepense.id).where(CategorieDepense.charge.is_(charge)))


# --- Devis ---------------------------------------------------------------------------------


def test_devis_prix_negocie_remise_et_totaux(client, entete, produit):
    a = produit("25000", tva="18")
    b = produit("10000")
    reponse = nouveau_devis(
        client,
        entete,
        [
            {"produit_id": a.id, "quantite": 2},  # prix du catalogue
            {"produit_id": b.id, "quantite": 3, "prix_unitaire_ht": "9000", "remise_pct": "10"},
        ],
    )
    assert reponse.status_code == 201, reponse.text
    devis = reponse.json()
    assert devis["numero"].startswith("DEV-")
    assert devis["statut"] == "brouillon"
    # a : 2 × 25 000 = 50 000 HT, TVA 18 % = 9 000 ; b : 3 × 9 000 − 10 % = 24 300
    assert Decimal(devis["sous_total_ht"]) == Decimal("74300")
    assert Decimal(devis["total_tva"]) == Decimal("9000")
    assert Decimal(devis["total_ttc"]) == Decimal("83300")
    # Valable 30 jours par défaut
    assert date.fromisoformat(devis["valide_jusqu_au"]) == indicateurs.aujourd_hui() + timedelta(30)


def test_devis_refuse_un_produit_en_double(client, entete, produit):
    a = produit()
    lignes = [{"produit_id": a.id, "quantite": 1}, {"produit_id": a.id, "quantite": 2}]
    assert nouveau_devis(client, entete, lignes).status_code == 422


def test_devis_produit_non_publie_accepte_mais_pas_archive(client, entete, produit):
    # Un devis professionnel peut proposer un article qui n'est pas en vitrine
    assert (
        nouveau_devis(
            client, entete, [{"produit_id": produit(publie=False).id, "quantite": 1}]
        ).status_code
        == 201
    )
    assert (
        nouveau_devis(
            client, entete, [{"produit_id": produit(actif=False).id, "quantite": 1}]
        ).status_code
        == 409
    )


def test_cycle_du_devis_jusqu_a_la_commande(client, db, entete, produit, zone):
    a = produit("25000", achat="18000", stock=1)
    devis = nouveau_devis(
        client, entete, [{"produit_id": a.id, "quantite": 2, "remise_pct": "5"}]
    ).json()
    gestionnaire = entete("gestionnaire")
    url = f"/api/admin/devis/{devis['id']}"

    # Un brouillon se modifie
    modifie = client.put(
        url,
        json={"lignes": [{"produit_id": a.id, "quantite": 3}], "coordonnees": coord()},
        headers=gestionnaire,
    )
    assert modifie.status_code == 200 and Decimal(modifie.json()["total_ttc"]) == 75000

    # Le catalogue change APRÈS l'envoi : le devis garde son prix
    assert client.post(f"{url}/envoyer", headers=gestionnaire).json()["statut"] == "envoye"
    a.prix_vente_ht = Decimal("30000")
    db.flush()
    refus = client.put(
        url,
        json={"lignes": [{"produit_id": a.id, "quantite": 1}], "coordonnees": coord()},
        headers=gestionnaire,
    )
    assert refus.status_code == 409  # ce qui est envoyé ne change plus

    # Acceptation : commande en attente, aux prix du devis, même sans stock suffisant
    z = zone(frais="2000")
    accepte = client.post(
        f"{url}/accepter", json={"zone_id": z.id, "adresse": "Route de Dakar"}, headers=gestionnaire
    )
    assert accepte.status_code == 200, accepte.text
    detail = accepte.json()
    assert detail["statut"] == "accepte" and detail["commande_numero"].startswith("CMD-")
    commande = db.get(Commande, detail["commande_id"])
    assert commande.devis_id == devis["id"] and commande.canal == "interne"
    assert commande.statut == "en_attente"  # le stock sortira à la confirmation (D-022)
    assert commande.lignes[0].prix_unitaire_ht == Decimal("25000")  # pas 30 000
    assert commande.lignes[0].cout_unitaire == Decimal("18000")
    assert commande.total_ttc == Decimal("77000")  # 75 000 + 2 000 de livraison

    # Une seule commande par devis
    assert client.post(f"{url}/accepter", json={}, headers=gestionnaire).status_code == 409
    # La confirmation applique la règle du stock : 3 demandés, 1 en stock
    confirmation = client.post(
        f"/api/admin/commandes/{commande.id}/statut",
        json={"statut": "confirmee"},
        headers=gestionnaire,
    )
    assert confirmation.status_code == 409


def test_accepter_exige_un_devis_envoye_et_valable(client, db, entete, produit):
    a = produit()
    gestionnaire = entete("gestionnaire")
    devis = nouveau_devis(client, entete, [{"produit_id": a.id, "quantite": 1}]).json()
    url = f"/api/admin/devis/{devis['id']}"
    assert client.post(f"{url}/accepter", json={}, headers=gestionnaire).status_code == 409

    client.post(f"{url}/envoyer", headers=gestionnaire)
    db.get(Devis, devis["id"]).valide_jusqu_au = indicateurs.aujourd_hui() - timedelta(days=1)
    db.flush()
    assert client.get(url, headers=gestionnaire).json()["statut"] == "expire"
    liste = client.get("/api/admin/devis?statut=expire", headers=gestionnaire).json()
    assert [d["id"] for d in liste["elements"]] == [devis["id"]]
    # (en dernier : l'échec annule la transaction du test, date modifiée comprise)
    reponse = client.post(f"{url}/accepter", json={}, headers=gestionnaire)
    assert reponse.status_code == 409 and "expiré" in reponse.json()["detail"]


def test_refus_et_pdf_du_devis(client, entete, produit):
    a = produit("12000", tva="18")
    devis = nouveau_devis(
        client, entete, [{"produit_id": a.id, "quantite": 2, "remise_pct": "10"}]
    ).json()
    url = f"/api/admin/devis/{devis['id']}"
    reponse = client.get(f"{url}/pdf", headers=entete("comptable"))
    assert reponse.status_code == 200
    assert reponse.headers["content-type"] == "application/pdf"
    assert reponse.content.startswith(b"%PDF")
    assert reponse.headers["cache-control"] == "private, no-store"
    assert (
        client.post(f"{url}/refuser", headers=entete("gestionnaire")).json()["statut"] == "refuse"
    )
    assert client.post(f"{url}/envoyer", headers=entete("gestionnaire")).status_code == 409


def test_droits_sur_les_devis(client, entete, produit):
    lignes = [{"produit_id": produit().id, "quantite": 1}]
    assert nouveau_devis(client, entete, lignes, role="comptable").status_code == 403
    assert client.get("/api/admin/devis", headers=entete("comptable")).status_code == 200
    assert client.get("/api/admin/devis", headers=entete("client")).status_code == 403
    assert client.get("/api/admin/devis").status_code == 401


# --- Dépenses et pièces justificatives ------------------------------------------------------


def depense(client, entete, db, role="comptable", **autres):
    return client.post(
        "/api/admin/depenses",
        json={
            "categorie_id": categorie(db),
            "libelle": "Loyer de décembre",
            "montant": "150000",
            "date_depense": indicateurs.aujourd_hui().isoformat(),
            "moyen_paiement": "virement",
            **autres,
        },
        headers=entete(role),
    )


def test_depense_controles_et_journal(client, db, entete):
    demain = (indicateurs.aujourd_hui() + timedelta(days=1)).isoformat()
    assert depense(client, entete, db, date_depense=demain).status_code == 409
    assert depense(client, entete, db, montant="0").status_code == 422
    assert depense(client, entete, db, role="gestionnaire").status_code == 403

    creee = depense(client, entete, db)
    assert creee.status_code == 201, creee.text
    corps = creee.json()
    assert corps["categorie_nom"] and corps["charge"] is True and corps["a_piece"] is False

    comptable = entete("comptable")
    url = f"/api/admin/depenses/{corps['id']}"
    modifiee = client.put(
        url,
        json={**{k: corps[k] for k in ("categorie_id", "libelle", "date_depense")},
              "montant": "175000"},
        headers=comptable,
    )  # fmt: skip
    assert Decimal(modifiee.json()["montant"]) == 175000
    assert client.delete(url, headers=comptable).status_code == 204
    actions = db.scalars(
        select(JournalAudit.action)
        .where(JournalAudit.entite == "depenses", JournalAudit.entite_id == corps["id"])
        .order_by(JournalAudit.id)
    ).all()
    assert actions == ["depense.creee", "depense.modifiee", "depense.supprimee"]


def test_depense_liee_a_un_bon_de_commande(client, db, entete, produit):
    gestionnaire = entete("gestionnaire")
    f1 = client.post("/api/admin/fournisseurs", json={"nom": "F1"}, headers=gestionnaire).json()
    f2 = client.post("/api/admin/fournisseurs", json={"nom": "F2"}, headers=gestionnaire).json()
    bon = client.post(
        "/api/admin/bons-commande",
        json={
            "fournisseur_id": f1["id"],
            "lignes": [{"produit_id": produit().id, "quantite": 1, "prix_achat_unitaire": "100"}],
        },
        headers=gestionnaire,
    ).json()  # fmt: skip
    achat = categorie(db, charge=False)
    # Le fournisseur se déduit du bon ; un bon d'un autre fournisseur est refusé
    lie = depense(client, entete, db, categorie_id=achat, bon_commande_id=bon["id"])
    assert lie.status_code == 201, lie.text
    assert lie.json()["fournisseur_nom"] == "F1" and lie.json()["charge"] is False
    assert lie.json()["bon_commande_numero"] == bon["numero"]
    faux = depense(client, entete, db, bon_commande_id=bon["id"], fournisseur_id=f2["id"])
    assert faux.status_code == 409


def test_piece_justificative_privee(client, db, entete):
    comptable = entete("comptable")
    corps = depense(client, entete, db).json()
    url = f"/api/admin/depenses/{corps['id']}/piece"
    assert client.get(url, headers=comptable).status_code == 404

    # Le format se lit dans les octets, pas dans le nom : un « .pdf » qui n'en est pas un
    faux = client.post(url, files={"fichier": ("recu.pdf", b"MZ\x90\x00exe", "application/pdf")},
                       headers=comptable)  # fmt: skip
    assert faux.status_code == 400

    envoye = client.post(
        url,
        files={"fichier": ("../../recu.pdf", PDF_MINIMAL, "application/pdf")},
        headers=comptable,
    )
    assert envoye.status_code == 200 and envoye.json()["a_piece"] is True
    lu = client.get(url, headers=comptable)
    assert lu.status_code == 200 and lu.content == PDF_MINIMAL
    assert lu.headers["content-type"] == "application/pdf"
    assert lu.headers["x-content-type-options"] == "nosniff"
    assert client.get(url, headers=entete("gestionnaire")).status_code == 403

    # Remplacer la pièce efface l'ancien fichier
    ancien = db.execute(
        text("SELECT piece_justificative FROM depenses WHERE id = :id"), {"id": corps["id"]}
    ).scalar()
    client.post(url, files={"fichier": ("photo.png", PNG_MINIMAL, "image/png")}, headers=comptable)
    dossier = get_settings().dossier_pieces
    assert not (Path(dossier) / ancien).exists()
    assert client.get(url, headers=comptable).headers["content-type"] == "image/png"


def test_piece_trop_lourde(client, db, entete, monkeypatch):
    monkeypatch.setattr(get_settings(), "taille_max_piece_octets", 100)
    corps = depense(client, entete, db).json()
    reponse = client.post(
        f"/api/admin/depenses/{corps['id']}/piece",
        files={"fichier": ("gros.pdf", PDF_MINIMAL + b"x" * 200, "application/pdf")},
        headers=entete("comptable"),
    )
    assert reponse.status_code == 400 and "trop lourd" in reponse.json()["detail"]


# --- Revenus divers ---------------------------------------------------------------------------


def test_revenus_divers_et_consolidation(client, db, entete, produit, facturation):
    comptable = entete("comptable")
    jour = indicateurs.aujourd_hui().isoformat()
    revenu = client.post(
        "/api/admin/revenus",
        json={"libelle": "Subvention ADEPME", "nature": "subvention", "montant": "500000",
              "date_revenu": jour},
        headers=comptable,
    )  # fmt: skip
    assert revenu.status_code == 201, revenu.text
    assert (
        client.post(
            "/api/admin/revenus",
            json={"libelle": "Apport", "nature": "don", "montant": "1", "date_revenu": jour},
            headers=comptable,
        ).status_code
        == 422
    )

    vente = vente_interne(client, entete, [{"produit_id": produit("20000").id, "quantite": 1}],
                          remise_immediate=True).json()  # fmt: skip
    client.post(
        f"/api/admin/commandes/{vente['id']}/paiements",
        json={"moyen": "especes_livraison", "montant": "20000"},
        headers=comptable,
    )
    consolides = client.get("/api/admin/revenus/consolides", headers=comptable).json()
    origines = sorted(r["origine"] for r in consolides["elements"])
    assert origines == ["subvention", "vente"]
    assert Decimal(consolides["total"]) == Decimal("520000")


# --- Indicateurs -------------------------------------------------------------------------------


def test_periode_par_defaut_et_precedente():
    p = indicateurs.periode(date(2026, 3, 1), date(2026, 3, 31))
    assert p.jours == 31
    assert (p.precedente_debut, p.precedente_fin) == (date(2026, 1, 29), date(2026, 2, 28))
    with pytest.raises(indicateurs.ErreurPeriode):
        indicateurs.periode(date(2026, 3, 2), date(2026, 3, 1))


def test_comparaison():
    assert indicateurs.comparer(Decimal("150"), Decimal("100")).evolution_pct == Decimal("50.0")
    assert indicateurs.comparer(Decimal("5"), Decimal("0")).evolution_pct is None


def test_tableau_de_bord(client, db, entete, produit):
    comptable = entete("comptable")
    a = produit("25000", achat="18000", stock=10)
    b = produit("10000", achat="4000", stock=10)
    # Deux ventes livrées aujourd'hui : CA 60 000, coût 40 000
    v1 = vente_interne(client, entete, [{"produit_id": a.id, "quantite": 2}],
                       remise_immediate=True).json()  # fmt: skip
    vente_interne(client, entete, [{"produit_id": b.id, "quantite": 1}], remise_immediate=True)
    # Une vente annulée ne compte pas
    v3 = vente_interne(client, entete, [{"produit_id": b.id, "quantite": 5}]).json()
    client.post(f"/api/admin/commandes/{v3['id']}/statut", json={"statut": "annulee"},
                headers=entete("gestionnaire"))  # fmt: skip
    # v1 payée en partie : créance de 30 000
    client.post(f"/api/admin/commandes/{v1['id']}/paiements",
                json={"moyen": "wave", "montant": "20000", "reference_externe": "WAVE-1234"},
                headers=comptable)  # fmt: skip
    jour = indicateurs.aujourd_hui().isoformat()
    depense(client, entete, db, montant="5000", date_depense=jour)  # charge
    depense(client, entete, db, montant="90000", categorie_id=categorie(db, charge=False))
    client.post("/api/admin/revenus",
                json={"libelle": "Apport du fondateur", "nature": "apport", "montant": "1000",
                      "date_revenu": jour}, headers=comptable)  # fmt: skip

    k = client.get("/api/admin/finances/kpi", headers=comptable)
    assert k.status_code == 200, k.text
    k = k.json()
    v = {cle: Decimal(k[cle]["valeur"]) for cle in (
        "ca_ht", "marge_brute", "taux_marge", "nb_commandes", "panier_moyen", "encaissements",
        "charges", "achats_marchandises", "revenus_divers", "resultat")}  # fmt: skip
    assert v["ca_ht"] == 60000 and v["marge_brute"] == 20000  # 60 000 − (36 000 + 4 000)
    assert v["taux_marge"] == Decimal("33.3") and v["nb_commandes"] == 2
    assert v["panier_moyen"] == 30000 and v["encaissements"] == 20000
    assert v["charges"] == 5000 and v["achats_marchandises"] == 90000
    assert v["resultat"] == 20000 + 1000 - 5000  # les achats de marchandises n'y sont pas
    assert Decimal(k["creances"]["total"]) == Decimal("40000")  # 30 000 (v1) + 10 000
    assert k["creances"]["tranches"][0] == {"tranche": "0-30", "nombre": 2, "montant": "40000.00"}
    assert k["stock"]["ruptures"] == 0 and Decimal(k["stock"]["cout_des_ventes"]) == 40000
    assert [t["reference"] for t in k["top_produits"]] == [a.reference, b.reference]
    assert len(k["mois"]) == 12 and Decimal(k["mois"][-1]["ca_ht"]) == 60000


def test_comparaison_avec_la_periode_precedente(client, db, entete, produit):
    a = produit("10000", achat="5000")
    v = vente_interne(client, entete, [{"produit_id": a.id, "quantite": 1}],
                      remise_immediate=True).json()  # fmt: skip
    vente_interne(client, entete, [{"produit_id": a.id, "quantite": 2}], remise_immediate=True)
    # La première vente est déplacée dans la période précédente
    db.execute(text("UPDATE commandes SET confirmee_le = :d WHERE id = :id"),
               {"d": datetime(2026, 2, 15, 12, tzinfo=UTC), "id": v["id"]})  # fmt: skip
    k = client.get("/api/admin/finances/kpi?debut=2026-03-01&fin=2026-03-31",
                   headers=entete("comptable")).json()  # fmt: skip
    assert k["periode"]["precedente_fin"] == "2026-02-28"
    assert Decimal(k["ca_ht"]["precedente"]) == 10000
    assert Decimal(k["ca_ht"]["valeur"]) == 0  # la seconde vente est d'aujourd'hui
    assert k["ca_ht"]["evolution_pct"] == "-100.0"


def test_livraison_datee(client, db, entete, produit):
    v = vente_interne(client, entete, [{"produit_id": produit().id, "quantite": 1}],
                      remise_immediate=True).json()  # fmt: skip
    assert db.get(Commande, v["id"]).livree_le is not None


def test_periode_invalide_et_droits(client, entete):
    comptable = entete("comptable")
    url = "/api/admin/finances/kpi"
    assert (
        client.get(f"{url}?debut=2026-03-02&fin=2026-03-01", headers=comptable).status_code == 422
    )
    assert client.get(url, headers=entete("gestionnaire")).status_code == 403


# --- Rapports ------------------------------------------------------------------------------------


def test_rapport_excel_et_pdf(client, db, entete, produit):
    comptable = entete("comptable")
    vente_interne(client, entete, [{"produit_id": produit("25000").id, "quantite": 2}],
                  remise_immediate=True)  # fmt: skip
    depense(client, entete, db)

    excel = client.get("/api/admin/finances/rapport.xlsx", headers=comptable)
    assert excel.status_code == 200, excel.text
    assert "attachment" in excel.headers["content-disposition"]
    classeur = load_workbook(BytesIO(excel.content))
    assert classeur.sheetnames == [
        "Synthèse", "Par mois", "Ventes", "Par rayon", "Top produits",
        "Encaissements et revenus", "Dépenses", "Créances", "Stock",
    ]  # fmt: skip
    synthese = classeur["Synthèse"]
    assert synthese["A2"].value == "Chiffre d'affaires HT" and synthese["B2"].value == 50000
    assert classeur["Ventes"].max_row == 2  # en-tête + une ligne vendue
    assert classeur["Dépenses"]["H2"].value == 150000

    rapport = client.get("/api/admin/finances/rapport.pdf", headers=comptable)
    assert rapport.status_code == 200 and rapport.content.startswith(b"%PDF")
