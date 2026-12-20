"""Tests du catalogue : boutique publique et back-office."""

from decimal import Decimal
from pathlib import Path

import pytest
from sqlalchemy import select, text

from app.core.audit import JournalAudit
from app.core.config import get_settings
from app.modules.catalogue.models import Categorie
from app.modules.catalogue.service import format_image, prix_ttc, slugifier

PNG_MINIMAL = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64


@pytest.mark.parametrize(
    ("texte", "attendu"),
    [
        ("Routeur Wi-Fi 6 TP-Link", "routeur-wi-fi-6-tp-link"),
        ('Écran 24" Full HD', "ecran-24-full-hd"),
        ("  SSD   NVMe 1 To!! ", "ssd-nvme-1-to"),
        ("!!!", "produit"),
    ],
)
def test_slugifier(texte, attendu):
    assert slugifier(texte) == attendu


def test_prix_ttc_exact():
    assert prix_ttc(Decimal("65000.00"), Decimal("0")) == Decimal("65000.00")
    assert prix_ttc(Decimal("10000.00"), Decimal("18.00")) == Decimal("11800.00")
    assert prix_ttc(Decimal("0.10"), Decimal("18.00")) == Decimal("0.12")  # arrondi au plus proche


def test_format_image_selon_le_contenu_pas_le_nom():
    assert format_image(PNG_MINIMAL) == "png"
    assert format_image(b"\xff\xd8\xff\xe0" + b"\x00" * 10) == "jpg"
    assert format_image(b"RIFF\x00\x00\x00\x00WEBPVP8 ") == "webp"
    assert format_image(b"<?php echo 'pirate'; ?>") is None


def categorie_id(db, slug: str) -> int:
    return db.scalar(select(Categorie.id).where(Categorie.slug == slug))


@pytest.fixture
def gestionnaire(entete):
    return entete("gestionnaire")


@pytest.fixture
def creer_produit(client, db, gestionnaire):
    numero = 0

    def fabriquer(nom="Routeur Wi-Fi 6", categorie="routeurs", publie=True, **autres):
        nonlocal numero
        numero += 1
        donnees = {
            "reference": f"TST-{numero:04d}",
            "nom": nom,
            "categorie_id": categorie_id(db, categorie),
            "prix_vente_ht": "45000",
            "prix_achat_ref": "30000",
            "publie": publie,
            **autres,
        }
        reponse = client.post("/api/admin/produits", headers=gestionnaire, json=donnees)
        assert reponse.status_code == 201, reponse.text
        return reponse.json()

    return fabriquer


def test_categories_de_depart(client):
    slugs = {c["slug"] for c in client.get("/api/categories").json()}
    assert {"informatique", "reseaux", "bureautique", "agriculture", "routeurs"} <= slugs


def test_boutique_ne_montre_que_les_produits_publies(client, creer_produit):
    visible = creer_produit("Switch 8 ports", categorie="switchs")
    creer_produit("Brouillon", publie=False)
    noms = [p["nom"] for p in client.get("/api/produits").json()["elements"]]
    assert noms == ["Switch 8 ports"]
    assert client.get(f"/api/produits/{visible['slug']}").status_code == 200


def test_boutique_ne_divulgue_pas_le_prix_d_achat(client, creer_produit):
    produit = creer_produit()
    page = client.get(f"/api/produits/{produit['slug']}").text
    assert "prix_achat" not in page and "marge" not in page
    # Étape 4 (D-022) : la boutique dit « en stock / plus que N / rupture »,
    # jamais la quantité exacte ni le seuil d'alerte (information commerciale)
    assert "stock_actuel" not in page and "seuil_alerte" not in page


def test_montants_en_texte_decimal(client, creer_produit):
    produit = creer_produit(prix_vente_ht="65000.5")
    assert produit["prix_vente_ht"] == "65000.50"  # texte : pas d'arrondi JavaScript
    assert produit["prix_ttc"] == "65000.50"  # TVA 0 % par défaut (D-015)
    assert produit["marge_ht"] == "35000.50"


def test_recherche_plein_texte_en_francais(client, creer_produit):
    creer_produit("Routeur Wi-Fi 6 TP-Link", marque="TP-Link")
    creer_produit("Onduleur 1500 VA", categorie="onduleurs")
    resultat = client.get("/api/produits", params={"q": "routeurs"}).json()  # pluriel
    assert [p["nom"] for p in resultat["elements"]] == ["Routeur Wi-Fi 6 TP-Link"]
    assert client.get("/api/produits", params={"q": "tp-link"}).json()["total"] == 1
    assert client.get("/api/produits", params={"q": "ONDULEURS"}).json()["total"] == 1
    # Une recherche qui ressemble à une injection SQL n'est qu'un texte
    assert (
        client.get("/api/produits", params={"q": "'; DROP TABLE produits; --"}).status_code == 200
    )


def test_recherche_sans_accents(client, creer_produit):
    creer_produit("Câble réseau Cat6", categorie="accessoires")
    creer_produit("Écran 24 pouces", categorie="accessoires")
    for recherche, attendu in [
        ("cable", "Câble réseau Cat6"),
        ("ecran", "Écran 24 pouces"),
        ("réseau", "Câble réseau Cat6"),
    ]:
        noms = [
            p["nom"]
            for p in client.get("/api/produits", params={"q": recherche}).json()["elements"]
        ]
        assert noms == [attendu], recherche


def _noms(client, recherche, **parametres):
    page = client.get("/api/produits", params={"q": recherche, **parametres}).json()
    return [p["nom"] for p in page["elements"]]


def test_recherche_tolerante_a_l_ecriture(client, creer_produit):
    """D-030 : « wifi » trouve « Wi-Fi », révélé par les recherches sans résultat (D-029)."""
    creer_produit("Routeur Wi-Fi 6", marque="TP-Link")
    creer_produit("Imprimante laser", categorie="imprimantes", description="Connexion Wi-Fi.")
    creer_produit("Onduleur 1500 VA", categorie="onduleurs")
    # Le nom d'abord (tri par pertinence), puis la description qui en parle
    for recherche in ["wifi", "Wi-Fi", "wi fi", "WIFI"]:
        assert _noms(client, recherche) == ["Routeur Wi-Fi 6", "Imprimante laser"], recherche
    assert _noms(client, "tplink") == ["Routeur Wi-Fi 6"]
    assert _noms(client, "tp link") == ["Routeur Wi-Fi 6"]


def test_recherche_tolere_les_fautes_de_frappe(client, creer_produit):
    creer_produit("Routeur Wi-Fi 6")
    creer_produit("Imprimante laser", categorie="imprimantes")
    creer_produit("Onduleur 1500 VA", categorie="onduleurs")
    assert _noms(client, "imprimente") == ["Imprimante laser"]
    assert _noms(client, "routeru") == ["Routeur Wi-Fi 6"]
    assert _noms(client, "ondulleur") == ["Onduleur 1500 VA"]
    assert _noms(client, "imprimente laser") == ["Imprimante laser"]
    # Ce que la boutique n'a pas reste introuvable : pas de résultat « au hasard »
    assert _noms(client, "tracteur") == []
    assert _noms(client, "imprimante 3d") == []  # « 3d » est exigé tel quel (mot court)


def test_recherche_approchee_est_signalee(client, creer_produit):
    """La boutique doit pouvoir dire « voici les plus proches » (D-030)."""
    creer_produit("Imprimante laser", categorie="imprimantes")

    def approchee(**parametres):
        return client.get("/api/produits", params=parametres).json()["approchee"]

    assert approchee(q="imprimente") is True  # trouvée grâce à la tolérance
    assert approchee(q="imprimante") is False  # correspondance exacte
    assert approchee(q="tracteur") is False  # rien du tout : rien à signaler
    assert approchee() is False  # pas de recherche


def test_fautes_de_frappe_seulement_sans_resultat_exact(client, creer_produit):
    """Le niveau approché ne s'ajoute pas à une recherche juste : « cable » ne montre
    pas un produit « capable » de ceci ou cela."""
    creer_produit("Câble réseau Cat6", categorie="accessoires")
    creer_produit("Switch 8 ports", categorie="switchs", description="Capable de tout.")
    assert _noms(client, "cable") == ["Câble réseau Cat6"]


def test_recherche_par_reference_exacte(client, creer_produit):
    produit = creer_produit("Routeur Wi-Fi 6")
    creer_produit("Switch 8 ports", categorie="switchs")
    reference = produit["reference"]  # « TST-0001 »
    assert _noms(client, reference) == ["Routeur Wi-Fi 6"]
    assert _noms(client, reference.replace("-", "").lower()) == ["Routeur Wi-Fi 6"]
    # Une référence n'est jamais « approchée » : TST-9999 ne montre pas TST-0001
    assert _noms(client, "TST-9999") == []


def test_recherche_ponctuation_seule(client, creer_produit):
    creer_produit("Routeur Wi-Fi 6")
    for recherche in ["%", "_", "-", "\\", "%%", "' OR 1=1 --"]:
        assert _noms(client, recherche) == [], recherche


def test_tri_pertinence(client, creer_produit):
    creer_produit("Imprimante laser", categorie="imprimantes")
    creer_produit("Routeur Wi-Fi 6")
    creer_produit("Point d'accès Wi-Fi", categorie="routeurs")
    # Sans recherche, « pertinence » retombe sur les nouveautés
    assert _noms(client, None, tri="pertinence") == _noms(client, None)
    # Un autre tri explicite reste respecté pendant une recherche
    assert _noms(client, "wifi", tri="nom") == ["Point d'accès Wi-Fi", "Routeur Wi-Fi 6"]


def test_filtre_categorie_inclut_les_sous_categories(client, creer_produit):
    creer_produit("Routeur", categorie="routeurs")
    creer_produit("Switch", categorie="switchs")
    creer_produit("Imprimante", categorie="imprimantes")
    assert client.get("/api/produits", params={"categorie": "reseaux"}).json()["total"] == 2
    assert client.get("/api/produits", params={"categorie": "inconnue"}).json()["total"] == 0


def test_pagination(client, creer_produit):
    for i in range(5):
        creer_produit(f"Câble {i}")
    page = client.get("/api/produits", params={"page": 2, "taille": 2}).json()
    assert page["total"] == 5 and len(page["elements"]) == 2 and page["page"] == 2
    assert client.get("/api/produits", params={"taille": 500}).status_code == 422


def test_tri_par_prix_ttc_et_par_nom(client, creer_produit):
    # Le kit à 0 % de TVA coûte 50 000 TTC, le routeur 45 000 HT -> 53 100 TTC (18 %).
    creer_produit("Routeur", prix_vente_ht="45000", taux_tva="18")
    creer_produit("Kit goutte-à-goutte", categorie="irrigation", prix_vente_ht="50000")
    creer_produit("Adaptateur", prix_vente_ht="2000", taux_tva="18")

    def noms(tri):
        page = client.get("/api/produits", params={"tri": tri}).json()
        return [p["nom"] for p in page["elements"]]

    assert noms("prix_asc") == ["Adaptateur", "Kit goutte-à-goutte", "Routeur"]
    assert noms("prix_desc") == ["Routeur", "Kit goutte-à-goutte", "Adaptateur"]
    assert noms("nom") == ["Adaptateur", "Kit goutte-à-goutte", "Routeur"]
    assert noms("recents") == ["Adaptateur", "Kit goutte-à-goutte", "Routeur"]
    assert client.get("/api/produits", params={"tri": "popularite"}).status_code == 422


def test_filtre_disponible(client, db, creer_produit):
    en_stock = creer_produit("Switch 8 ports")
    creer_produit("Switch 24 ports")  # stock 0
    db.execute(text("UPDATE produits SET stock_actuel = 3 WHERE id = :id"), {"id": en_stock["id"]})
    db.commit()
    page = client.get("/api/produits", params={"disponible": "true"}).json()
    assert page["total"] == 1 and page["elements"][0]["nom"] == "Switch 8 ports"
    assert client.get("/api/produits").json()["total"] == 2


def test_slug_unique_meme_nom(creer_produit):
    assert creer_produit("Clé USB")["slug"] == "cle-usb"
    assert creer_produit("Clé USB")["slug"] == "cle-usb-2"


def test_reference_invalide_ou_en_double(client, db, gestionnaire, creer_produit):
    base = {"nom": "X", "categorie_id": categorie_id(db, "stockage"), "prix_vente_ht": "1"}
    invalide = client.post(
        "/api/admin/produits", headers=gestionnaire, json={**base, "reference": "abc-1"}
    )
    assert invalide.status_code == 422
    creer_produit()  # TST-0001
    doublon = client.post(
        "/api/admin/produits", headers=gestionnaire, json={**base, "reference": "TST-0001"}
    )
    assert doublon.status_code == 409


def test_prix_negatif_refuse(client, db, gestionnaire):
    reponse = client.post(
        "/api/admin/produits",
        headers=gestionnaire,
        json={
            "reference": "NEG-0001",
            "nom": "X",
            "categorie_id": categorie_id(db, "stockage"),
            "prix_vente_ht": "-5",
        },
    )
    assert reponse.status_code == 422


def test_changement_de_prix_journalise(client, db, gestionnaire, creer_produit):
    produit = creer_produit()
    reponse = client.patch(
        f"/api/admin/produits/{produit['id']}",
        headers=gestionnaire,
        json={"prix_vente_ht": "42000"},
    )
    assert reponse.json()["prix_vente_ht"] == "42000.00"
    ligne = db.scalars(
        select(JournalAudit).where(JournalAudit.action == "produit.prix_modifie")
    ).one()
    assert ligne.avant == {"prix_vente_ht": "45000.00"}
    assert ligne.apres == {"prix_vente_ht": "42000"}
    assert ligne.utilisateur_id is not None


def test_archiver_retire_de_la_boutique(client, gestionnaire, creer_produit):
    produit = creer_produit()
    client.post(f"/api/admin/produits/{produit['id']}/archiver", headers=gestionnaire)
    assert client.get(f"/api/produits/{produit['slug']}").status_code == 404
    admin = client.get(f"/api/admin/produits/{produit['id']}", headers=gestionnaire).json()
    assert admin["actif"] is False  # archivé, pas supprimé


def test_droits_du_back_office(client, entete, creer_produit):
    creer_produit()
    assert client.get("/api/admin/produits").status_code == 401
    assert client.get("/api/admin/produits", headers=entete("client")).status_code == 403
    comptable = entete("comptable")
    assert client.get("/api/admin/produits", headers=comptable).status_code == 200  # lecture
    creation = client.post("/api/admin/produits", headers=comptable, json={})
    assert creation.status_code == 403  # mais pas d'écriture


def test_envoi_d_image(client, gestionnaire, creer_produit):
    produit = creer_produit()
    url = f"/api/admin/produits/{produit['id']}/images"
    reponse = client.post(
        url,
        headers=gestionnaire,
        files={"fichier": ("photo.png", PNG_MINIMAL, "image/png")},
        data={"texte_alternatif": "Routeur vu de face"},
    )
    assert reponse.status_code == 201, reponse.text
    image = reponse.json()
    fichier = Path(get_settings().dossier_media) / image["url"].removeprefix("/media/")
    assert fichier.exists()
    assert client.get(image["url"]).status_code == 200
    assert (
        client.get(f"/api/produits/{produit['slug']}").json()["image"]["texte_alternatif"]
        == "Routeur vu de face"
    )

    client.delete(f"{url}/{image['id']}", headers=gestionnaire)
    assert not fichier.exists()


def test_image_deguisee_ou_trop_lourde_refusee(client, gestionnaire, creer_produit):
    url = f"/api/admin/produits/{creer_produit()['id']}/images"
    deguisee = client.post(
        url,
        headers=gestionnaire,
        files={"fichier": ("photo.png", b"<?php system($_GET['c']); ?>", "image/png")},
        data={"texte_alternatif": "Photo"},
    )
    assert deguisee.status_code == 400
    lourde = PNG_MINIMAL + b"\x00" * get_settings().taille_max_image_octets
    trop_lourde = client.post(
        url,
        headers=gestionnaire,
        files={"fichier": ("grande.png", lourde, "image/png")},
        data={"texte_alternatif": "Photo"},
    )
    assert trop_lourde.status_code == 400
