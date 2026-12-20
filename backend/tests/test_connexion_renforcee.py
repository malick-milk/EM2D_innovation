"""Connexion renforcée : échecs par compte, mots de passe faibles, journal (D-033)."""

import pytest
from sqlalchemy import select

from app.core.audit import JournalAudit
from app.modules.auth import mots_de_passe
from tests.conftest import MOT_DE_PASSE


def connecter(client, email, mot_de_passe=MOT_DE_PASSE):
    return client.post("/api/auth/connexion", json={"email": email, "mot_de_passe": mot_de_passe})


def actions(db, action):
    return list(db.scalars(select(JournalAudit).where(JournalAudit.action == action)))


# --- Échecs par compte ----------------------------------------------------------


def test_compte_bloque_apres_5_echecs_meme_avec_le_bon_mot_de_passe(client, db, creer_compte):
    cible = creer_compte("administrateur")
    for _ in range(5):
        assert connecter(client, cible.email, "mauvais-mot-de-passe").status_code == 401
    # Le bon mot de passe est refusé aussi : l'attaquant ne peut pas le reconnaître
    bloque = connecter(client, cible.email)
    assert bloque.status_code == 429
    assert "15 minutes" in bloque.json()["detail"]

    echecs = actions(db, "connexion.echec")
    assert len(echecs) == 5
    assert all(e.entite_id == cible.id and e.apres == {"motif": "mot_de_passe"} for e in echecs)
    (blocage,) = actions(db, "connexion.blocage")  # une seule alerte, pas une par essai
    assert blocage.entite_id == cible.id


def test_compte_inconnu_bloque_pareil_sans_garder_l_email(client, db):
    for _ in range(5):
        connecter(client, "personne@exemple.sn", "mauvais-mot-de-passe")
    # Même réponse qu'un vrai compte : on ne révèle pas qui a un compte
    assert connecter(client, "personne@exemple.sn").status_code == 429
    echecs = actions(db, "connexion.echec")
    assert all(e.entite_id is None and e.apres == {"motif": "compte_inconnu"} for e in echecs)
    assert "personne" not in str([e.apres for e in echecs])


def test_reussite_remet_les_echecs_a_zero(client, creer_compte):
    cible = creer_compte("gestionnaire")
    for _ in range(4):
        connecter(client, cible.email, "mauvais-mot-de-passe")
    assert connecter(client, cible.email).status_code == 200
    for _ in range(4):
        connecter(client, cible.email, "mauvais-mot-de-passe")
    assert connecter(client, cible.email).status_code == 200


def test_compte_desactive_note_avec_son_motif(client, db, creer_compte):
    cible = creer_compte("gestionnaire")
    cible.actif = False
    db.commit()
    assert connecter(client, cible.email).status_code == 401
    (echec,) = actions(db, "connexion.echec")
    assert echec.apres == {"motif": "compte_desactive"}


def test_reussites_notees_pour_l_equipe_seulement(client, db, creer_compte):
    connecter(client, creer_compte("comptable").email)
    connecter(client, creer_compte("client").email)
    reussites = actions(db, "connexion.reussie")
    assert len(reussites) == 1 and reussites[0].utilisateur_id is not None


# --- Mots de passe faibles --------------------------------------------------------

FAIBLES = [
    "123456789012",  # dans les listes de fuites
    "azertyuiop12",  # rangée du clavier + chiffres
    "Soleil2026!!",  # mot courant + chiffres et symboles
    "Mamadou19901990",  # prénom courant + chiffres
    "aaaaaaaaaaaa",  # répétition
    "abababababab",
    "abcdefghijklm",  # suite
    "fatou.diop.2026",  # contient le nom
    "em2d-innovation-26",  # contient le nom du site
]


@pytest.mark.parametrize("mot", FAIBLES)
def test_mot_de_passe_faible_refuse(mot):
    assert mots_de_passe.probleme(mot, "fatou.diop@exemple.sn", "Fatou Diop") is not None


@pytest.mark.parametrize(
    "mot",
    ["le baobab de mamie fleurit", "jaimelesmanguesdethies", "Kër gi dafa rafet 7 fois"],
)
def test_phrase_de_passe_acceptee(mot):
    assert mots_de_passe.probleme(mot, "fatou.diop@exemple.sn", "Fatou Diop") is None


def test_inscription_refuse_un_mot_de_passe_courant(client):
    reponse = client.post(
        "/api/compte/inscription",
        json={
            "nom_complet": "Awa Ndiaye",
            "email": "awa@exemple.sn",
            "mot_de_passe": "password1234",
        },
    )
    assert reponse.status_code == 422
    assert "plus utilisés" in reponse.text


def test_creation_de_compte_equipe_refuse_le_nom_dans_le_mot_de_passe(client, entete):
    reponse = client.post(
        "/api/admin/utilisateurs",
        headers=entete("administrateur"),
        json={
            "email": "ibrahima@em2d.sn",
            "nom_complet": "Ibrahima Fall",
            "mot_de_passe": "ibrahima-fall-2026",
            "role": "gestionnaire",
        },
    )
    assert reponse.status_code == 422
    assert "votre nom" in reponse.text


# --- Journal de sécurité du back-office ---------------------------------------------


def test_journal_de_securite(client, creer_compte, entete):
    admin = entete("administrateur")
    cible = creer_compte("comptable")
    connecter(client, cible.email, "mauvais-mot-de-passe")
    connecter(client, cible.email)
    # Dans un test, tout tient dans UNE transaction : now() y renvoie la même heure
    # partout, et l'ordre retombe sur l'identifiant (le plus récent d'abord).

    journal = client.get("/api/admin/securite", headers=admin).json()
    assert journal["resume"]["echecs_24h"] == 1
    assert journal["resume"]["sessions_actives"] >= 2  # la connexion réussie + l'admin
    premier = journal["evenements"][0]
    assert premier["action"] == "connexion.reussie" and premier["email"] == cible.email

    echecs = client.get("/api/admin/securite?filtre=echecs", headers=admin).json()
    assert [e["action"] for e in echecs["evenements"]] == ["connexion.echec"]
    assert echecs["evenements"][0]["details"] == {"motif": "mot_de_passe"}


@pytest.mark.parametrize("role", ["gestionnaire", "comptable", "client"])
def test_journal_de_securite_reserve_a_l_administrateur(client, entete, role):
    assert client.get("/api/admin/securite", headers=entete(role)).status_code == 403


def test_journal_filtre_inconnu_refuse(client, entete):
    reponse = client.get("/api/admin/securite?filtre=tout;DROP", headers=entete("administrateur"))
    assert reponse.status_code == 422
