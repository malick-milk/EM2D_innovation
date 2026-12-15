"""Tests de l'étape 2 : panier, commande avec ou sans compte, zones, back-office."""

from decimal import Decimal

import pytest
from sqlalchemy import func, select

from app.core import events
from app.core.audit import JournalAudit
from app.core.sequences import prochain_numero
from app.modules.catalogue.models import Categorie, Produit
from app.modules.clients.models import Client
from app.modules.commandes.models import Commande, ZoneLivraison
from app.modules.commandes.service import TRANSITIONS
from tests.conftest import MOT_DE_PASSE

# --- Préparation ---------------------------------------------------------------------


@pytest.fixture
def produit(db):
    """Fabrique de produits directement en base (le catalogue a ses propres tests)."""
    numero = 0
    categorie_id = db.scalar(select(Categorie.id).where(Categorie.slug == "routeurs"))

    def fabriquer(prix="25000", tva="0", publie=True, actif=True, achat="18000") -> Produit:
        nonlocal numero
        numero += 1
        p = Produit(
            reference=f"CMD-{numero:04d}",
            nom=f"Produit test {numero}",
            slug=f"produit-test-{numero}",
            categorie_id=categorie_id,
            prix_vente_ht=Decimal(prix),
            taux_tva=Decimal(tva),
            prix_achat_ref=Decimal(achat),
            publie=publie,
            actif=actif,
        )
        db.add(p)
        db.flush()
        return p

    return fabriquer


@pytest.fixture
def zone(db):
    def fabriquer(nom="Dakar", frais="2000", seuil=None, actif=True) -> ZoneLivraison:
        z = ZoneLivraison(
            nom=nom,
            frais=Decimal(frais),
            seuil_gratuite=Decimal(seuil) if seuil else None,
            delai_jours=1,
            actif=actif,
        )
        db.add(z)
        db.flush()
        return z

    return fabriquer


def coordonnees(**autres):
    return {
        "nom": "Awa Diop",
        "email": "awa@exemple.sn",
        "telephone": "77 123 45 67",
        "adresse": "Rue 10, Sicap Liberté",
        "ville": "Dakar",
        **autres,
    }


def commander(client, lignes, zone_id, entetes=None, **coord):
    return client.post(
        "/api/commandes",
        json={"lignes": lignes, "zone_id": zone_id, "coordonnees": coordonnees(**coord)},
        headers=entetes or {},
    )


# --- Numérotation ------------------------------------------------------------------------


def test_numeros_continus_par_annee(db):
    premier = prochain_numero(db, "commande")
    second = prochain_numero(db, "commande")
    annee = premier.split("-")[1]
    assert premier == f"CMD-{annee}-000001"
    assert second == f"CMD-{annee}-000002"
    assert prochain_numero(db, "facture").startswith(f"FAC-{annee}-000001")  # compteur séparé


# --- Panier ------------------------------------------------------------------------------


def test_calcul_du_panier_par_le_serveur(client, produit, zone):
    a, b = produit("25000"), produit("10000", tva="18")
    z = zone(frais="2000")
    reponse = client.post(
        "/api/panier/calcul",
        json={
            "lignes": [
                {"produit_id": a.id, "quantite": 2},
                {"produit_id": b.id, "quantite": 1},
                {"produit_id": a.id, "quantite": 1},  # même produit : regroupé
            ],
            "zone_id": z.id,
        },
    )
    assert reponse.status_code == 200
    calcul = reponse.json()
    assert [ligne["quantite"] for ligne in calcul["lignes"]] == [3, 1]
    assert calcul["nombre_articles"] == 4
    assert Decimal(calcul["sous_total_ht"]) == Decimal("85000")
    assert Decimal(calcul["total_tva"]) == Decimal("1800")
    assert Decimal(calcul["frais_livraison"]) == Decimal("2000")
    assert Decimal(calcul["total_ttc"]) == Decimal("88800")


def test_livraison_offerte_au_dela_du_seuil(client, produit, zone):
    a = produit("50000")
    z = zone(frais="2000", seuil="100000")
    calcul = client.post(
        "/api/panier/calcul",
        json={"lignes": [{"produit_id": a.id, "quantite": 1}], "zone_id": z.id},
    ).json()
    assert Decimal(calcul["frais_livraison"]) == Decimal("2000")
    calcul = client.post(
        "/api/panier/calcul",
        json={"lignes": [{"produit_id": a.id, "quantite": 2}], "zone_id": z.id},
    ).json()
    assert Decimal(calcul["frais_livraison"]) == Decimal("0")


def test_panier_signale_les_produits_retires(client, produit):
    vendu, archive, brouillon = produit(), produit(actif=False), produit(publie=False)
    calcul = client.post(
        "/api/panier/calcul",
        json={
            "lignes": [
                {"produit_id": vendu.id, "quantite": 1},
                {"produit_id": archive.id, "quantite": 1},
                {"produit_id": brouillon.id, "quantite": 1},
                {"produit_id": 999999, "quantite": 1},
            ]
        },
    ).json()
    assert [ligne["produit_id"] for ligne in calcul["lignes"]] == [vendu.id]
    assert sorted(calcul["retires"]) == sorted([archive.id, brouillon.id, 999999])
    assert calcul["frais_livraison"] is None  # pas de zone choisie


@pytest.mark.parametrize("quantite", [0, -1, 100])
def test_quantites_hors_limites_refusees(client, produit, quantite):
    a = produit()
    reponse = client.post(
        "/api/panier/calcul", json={"lignes": [{"produit_id": a.id, "quantite": quantite}]}
    )
    assert reponse.status_code == 422


def test_zones_publiques_seulement_actives(client, zone):
    zone("Dakar"), zone("Fermée", actif=False)
    noms = [z["nom"] for z in client.get("/api/zones-livraison").json()]
    assert "Dakar" in noms and "Fermée" not in noms


# --- Commande sans compte -------------------------------------------------------------------


def test_commande_sans_compte(client, db, produit, zone):
    a = produit("25000", achat="18000")
    z = zone(frais="2000")
    reponse = commander(client, [{"produit_id": a.id, "quantite": 2}], z.id)
    assert reponse.status_code == 201, reponse.text
    corps = reponse.json()
    assert corps["numero"].startswith("CMD-")
    assert Decimal(corps["total_ttc"]) == Decimal("52000")

    commande = db.scalar(select(Commande).where(Commande.numero == corps["numero"]))
    assert commande.statut == "en_attente"
    assert commande.passee_par_id is None
    assert commande.telephone_livraison == "+221771234567"  # normalisé
    assert commande.adresse_livraison == "Rue 10, Sicap Liberté, Dakar"
    ligne = commande.lignes[0]
    assert (ligne.libelle, ligne.prix_unitaire_ht, ligne.cout_unitaire) == (
        a.nom,
        Decimal("25000"),
        Decimal("18000"),
    )
    assert commande.client.email == "awa@exemple.sn"


def test_prix_copie_dans_la_commande(client, db, produit, zone):
    """Changer le prix du catalogue ne change pas une commande déjà passée."""
    a = produit("25000")
    numero = commander(client, [{"produit_id": a.id, "quantite": 1}], zone().id).json()["numero"]
    a.prix_vente_ht = Decimal("99000")
    db.flush()
    commande = db.scalar(select(Commande).where(Commande.numero == numero))
    assert commande.lignes[0].prix_unitaire_ht == Decimal("25000")


def test_fiche_client_unique_par_email_puis_telephone(client, db, produit, zone):
    a, z = produit(), zone()
    commander(client, [{"produit_id": a.id, "quantite": 1}], z.id)
    # Même e-mail écrit autrement, autre téléphone : même fiche
    commander(
        client,
        [{"produit_id": a.id, "quantite": 1}],
        z.id,
        email="AWA@exemple.sn",
        telephone="76 000 00 00",
    )
    # Sans e-mail, même téléphone écrit autrement : même fiche
    commander(
        client, [{"produit_id": a.id, "quantite": 1}], z.id, email="", telephone="+221771234567"
    )
    assert db.scalar(select(func.count()).select_from(Client)) == 1
    assert db.scalar(select(func.count()).select_from(Commande)) == 3


def test_commande_sans_compte_ne_modifie_pas_une_fiche_existante(client, db, produit, zone):
    """Connaître l'e-mail de quelqu'un ne permet pas de changer son adresse."""
    a, z = produit(), zone()
    commander(client, [{"produit_id": a.id, "quantite": 1}], z.id)
    commander(
        client,
        [{"produit_id": a.id, "quantite": 1}],
        z.id,
        nom="Usurpateur",
        adresse="Ailleurs 99",
        ville="Thiès",
    )
    fiche = db.scalar(select(Client))
    assert (fiche.nom, fiche.adresse, fiche.ville) == ("Awa Diop", "Rue 10, Sicap Liberté", "Dakar")
    # ... mais la commande garde bien l'adresse saisie pour la livraison
    derniere = db.scalar(select(Commande).order_by(Commande.id.desc()))
    assert derniere.nom_livraison == "Usurpateur"


def test_commande_entreprise_exige_raison_sociale(client, produit, zone):
    a, z = produit(), zone()
    reponse = commander(
        client, [{"produit_id": a.id, "quantite": 1}], z.id, type_client="entreprise"
    )
    assert reponse.status_code == 422
    reponse = commander(
        client,
        [{"produit_id": a.id, "quantite": 1}],
        z.id,
        type_client="entreprise",
        raison_sociale="Ferme Ndiaye SARL",
    )
    assert reponse.status_code == 201


@pytest.mark.parametrize(
    "cas",
    ["produit_retire", "zone_inactive", "panier_vide", "piege_rempli", "telephone_invalide"],
)
def test_commandes_refusees(client, db, produit, zone, cas):
    a, z = produit(), zone()
    lignes = [{"produit_id": a.id, "quantite": 1}]
    corps = {"lignes": lignes, "zone_id": z.id, "coordonnees": coordonnees()}
    if cas == "produit_retire":
        a.actif = False
        db.flush()
    elif cas == "zone_inactive":
        corps["zone_id"] = zone("Fermée", actif=False).id
    elif cas == "panier_vide":
        corps["lignes"] = []
    elif cas == "piege_rempli":
        corps["site_web"] = "http://spam.example"
    elif cas == "telephone_invalide":
        corps["coordonnees"] = coordonnees(telephone="12")
    reponse = client.post("/api/commandes", json=corps)
    assert reponse.status_code in (400, 409, 422)
    assert db.scalar(select(func.count()).select_from(Commande)) == 0


def test_suivi_par_lien_secret(client, produit, zone):
    a = produit()
    jeton = commander(client, [{"produit_id": a.id, "quantite": 1}], zone().id).json()[
        "jeton_suivi"
    ]
    suivi = client.get(f"/api/commandes/suivi/{jeton}")
    assert suivi.status_code == 200
    assert suivi.json()["statut"] == "en_attente"
    assert "telephone_livraison" not in suivi.json()  # pas de données personnelles
    assert Decimal(suivi.json()["lignes"][0]["total_ttc"]) == Decimal("25000")
    assert (
        client.get("/api/commandes/suivi/00000000-0000-4000-8000-000000000000").status_code == 404
    )
    assert client.get("/api/commandes/suivi/1").status_code == 422


# --- Compte client ----------------------------------------------------------------------


def inscrire(client, email="moussa@exemple.sn", **autres):
    return client.post(
        "/api/compte/inscription",
        json={"nom_complet": "Moussa Sarr", "email": email, "mot_de_passe": MOT_DE_PASSE, **autres},
    )


def test_inscription_connecte_aussitot(client):
    reponse = inscrire(client)
    assert reponse.status_code == 201
    jeton = reponse.json()["jeton_acces"]
    moi = client.get("/api/auth/moi", headers={"Authorization": f"Bearer {jeton}"}).json()
    assert moi["role"] == "client"
    assert inscrire(client, email="MOUSSA@exemple.sn").status_code == 409  # déjà un compte


def test_inscription_relie_la_fiche_existante(client, db, produit, zone):
    a = produit()
    commander(client, [{"produit_id": a.id, "quantite": 1}], zone().id)  # sans compte
    assert inscrire(client, email="awa@exemple.sn").status_code == 201
    assert db.scalar(select(func.count()).select_from(Client)) == 1  # pas de doublon


def test_inscription_refuse_un_telephone_d_une_autre_fiche(client, produit, zone):
    a = produit()
    commander(client, [{"produit_id": a.id, "quantite": 1}], zone().id)
    assert inscrire(client, telephone="771234567").status_code == 409


def test_commande_connecte_et_historique_prive(client, db, produit, zone):
    a, z = produit(), zone()
    # Une commande SANS compte avec l'e-mail d'Awa, avant qu'elle ne crée son compte
    commander(client, [{"produit_id": a.id, "quantite": 1}], z.id)
    awa = {
        "Authorization": "Bearer " + inscrire(client, email="awa@exemple.sn").json()["jeton_acces"]
    }
    moussa = {"Authorization": "Bearer " + inscrire(client).json()["jeton_acces"]}

    numero = commander(client, [{"produit_id": a.id, "quantite": 3}], z.id, awa).json()["numero"]
    historique = client.get("/api/compte/commandes", headers=awa).json()
    # Seule la commande passée CONNECTÉE apparaît (D-018 : e-mail pas encore vérifié)
    assert [c["numero"] for c in historique["elements"]] == [numero]
    assert client.get(f"/api/compte/commandes/{numero}", headers=awa).status_code == 200
    # Moussa ne voit pas la commande d'Awa, et n'apprend même pas qu'elle existe
    assert client.get(f"/api/compte/commandes/{numero}", headers=moussa).status_code == 404
    assert client.get("/api/compte/commandes", headers=moussa).json()["total"] == 0


def test_jeton_expire_ou_faux_refuse_a_la_commande(client, produit, zone):
    a = produit()
    reponse = commander(
        client, [{"produit_id": a.id, "quantite": 1}], zone().id, {"Authorization": "Bearer faux"}
    )
    assert reponse.status_code == 401


def test_compte_reserve_aux_clients(client, entete):
    assert client.get("/api/compte/commandes").status_code == 401
    # Un gestionnaire n'a pas de « mes commandes » : administrateur seul passe partout
    assert client.get("/api/compte/commandes", headers=entete("comptable")).status_code == 403


# --- Back-office ------------------------------------------------------------------------


@pytest.fixture
def commande_en_attente(client, produit, zone):
    a = produit("25000", achat="18000")
    commander(client, [{"produit_id": a.id, "quantite": 2}], zone().id)


def test_back_office_liste_et_detail(client, entete, commande_en_attente):
    comptable = entete("comptable")
    page = client.get("/api/admin/commandes?statut=en_attente", headers=comptable).json()
    assert page["total"] == 1
    commande = client.get(f"/api/admin/commandes/{page['elements'][0]['id']}", headers=comptable)
    detail = commande.json()
    assert Decimal(detail["marge_ht"]) == Decimal("14000")  # 2 x (25000 - 18000)
    assert detail["statuts_suivants"] == ["confirmee", "annulee"]
    assert client.get("/api/admin/commandes", headers=entete("client")).status_code == 403


def test_cycle_de_vie_et_evenements(client, db, entete, commande_en_attente):
    recus = []
    for nom in ("confirmee", "livree"):
        events.abonner(f"commande.{nom}")(lambda d, nom=nom: recus.append(nom))
    gestionnaire = entete("gestionnaire")
    commande_id = db.scalar(select(Commande.id))
    for statut in ("confirmee", "preparee", "expediee", "livree"):
        reponse = client.post(
            f"/api/admin/commandes/{commande_id}/statut",
            json={"statut": statut},
            headers=gestionnaire,
        )
        assert reponse.status_code == 200, reponse.text
    assert recus == ["confirmee", "livree"]
    assert reponse.json()["confirmee_le"] is not None
    assert reponse.json()["statuts_suivants"] == []
    # Une commande livrée ne peut plus être annulée (un retour passera par un avoir)
    refus = client.post(
        f"/api/admin/commandes/{commande_id}/statut",
        json={"statut": "annulee"},
        headers=gestionnaire,
    )
    assert refus.status_code == 409
    nombre = db.scalar(
        select(func.count())
        .select_from(JournalAudit)
        .where(
            JournalAudit.action == "commande.statut_modifie", JournalAudit.entite_id == commande_id
        )
    )
    assert nombre == 4
    events.reinitialiser()


def test_on_ne_saute_pas_d_etape(client, db, entete, commande_en_attente):
    commande_id = db.scalar(select(Commande.id))
    reponse = client.post(
        f"/api/admin/commandes/{commande_id}/statut",
        json={"statut": "livree"},
        headers=entete("gestionnaire"),
    )
    assert reponse.status_code == 409
    # Le comptable lit mais ne change pas les statuts
    reponse = client.post(
        f"/api/admin/commandes/{commande_id}/statut",
        json={"statut": "confirmee"},
        headers=entete("comptable"),
    )
    assert reponse.status_code == 403


def test_transitions_coherentes():
    """Chaque statut cible existe, et livree/annulee sont terminaux."""
    for suivants in TRANSITIONS.values():
        assert set(suivants) <= set(TRANSITIONS)
    assert TRANSITIONS["livree"] == () and TRANSITIONS["annulee"] == ()


def test_gestion_des_zones(client, entete):
    gestionnaire = entete("gestionnaire")
    creee = client.post(
        "/api/admin/zones-livraison",
        json={"nom": "Thiès", "frais": "3500", "seuil_gratuite": "150000", "delai_jours": 2},
        headers=gestionnaire,
    )
    assert creee.status_code == 201
    zone_id = creee.json()["id"]
    doublon = client.post(
        "/api/admin/zones-livraison",
        json={"nom": "THIÈS", "frais": "1", "delai_jours": 1},
        headers=gestionnaire,
    )
    assert doublon.status_code == 409
    modifiee = client.patch(
        f"/api/admin/zones-livraison/{zone_id}",
        json={"frais": "4000", "supprimer_seuil": True, "actif": False},
        headers=gestionnaire,
    ).json()
    assert (Decimal(modifiee["frais"]), modifiee["seuil_gratuite"], modifiee["actif"]) == (
        Decimal("4000"),
        None,
        False,
    )
    assert (
        client.post(
            "/api/admin/zones-livraison",
            json={"nom": "X", "frais": "-5", "delai_jours": 1},
            headers=gestionnaire,
        ).status_code
        == 422
    )


def test_fiches_clients_back_office(client, entete, commande_en_attente):
    comptable = entete("comptable")
    page = client.get("/api/admin/clients?q=awa", headers=comptable).json()
    assert page["total"] == 1
    fiche = page["elements"][0]
    assert (fiche["nombre_commandes"], fiche["a_un_compte"]) == (1, False)
    assert client.get("/api/admin/clients?q=771234567", headers=comptable).json()["total"] == 1
    assert client.get(f"/api/admin/clients/{fiche['id']}", headers=comptable).status_code == 200
    filtrees = client.get(f"/api/admin/commandes?client_id={fiche['id']}", headers=comptable)
    assert filtrees.json()["total"] == 1
    assert client.get("/api/admin/clients", headers=entete("client")).status_code == 403
