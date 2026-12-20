"""Double authentification de l'équipe : activation, connexion en 2 étapes, secours (D-034)."""

import pytest
from sqlalchemy import select

from app.core.audit import JournalAudit
from app.core.config import get_settings
from app.modules.auth import sessions, totp
from app.modules.auth.models import SessionConnexion
from tests.conftest import MOT_DE_PASSE

BASE = "/api/auth/double-authentification"


def bearer(jeton):
    return {"Authorization": f"Bearer {jeton}"}


def code(secret, decalage=0):
    """Le code qu'afficherait le téléphone (decalage : pas de 30 s en avance)."""
    return totp.code_au_pas(secret, totp.pas_courant() + decalage)


@pytest.fixture
def equipier(db, creer_compte):
    """Un membre de l'équipe connecté : (utilisateur, en-tête)."""
    utilisateur = creer_compte("gestionnaire")
    jeton = sessions.ouvrir(db, utilisateur, get_settings()).jeton_acces
    return utilisateur, bearer(jeton)


def activer(client, entete):
    """Active la double authentification ; renvoie (secret, codes de secours)."""
    preparation = client.post(f"{BASE}/preparer", headers=entete).json()
    secret = preparation["secret"].replace(" ", "")
    reponse = client.post(f"{BASE}/activer", headers=entete, json={"code": code(secret)})
    assert reponse.status_code == 200, reponse.text
    return secret, reponse.json()["codes"]


def connecter(client, email):
    return client.post("/api/auth/connexion", json={"email": email, "mot_de_passe": MOT_DE_PASSE})


def deuxieme_etape(client, jeton_etape, valeur):
    return client.post(
        "/api/auth/connexion/code", json={"jeton_etape": jeton_etape, "code": valeur}
    )


# --- Activation -------------------------------------------------------------------


def test_activation_en_deux_temps(client, db, equipier):
    utilisateur, entete = equipier
    preparation = client.post(f"{BASE}/preparer", headers=entete).json()
    assert preparation["qr_svg"].startswith("<svg")
    assert preparation["uri"].startswith("otpauth://totp/")
    # Préparée mais pas active : la connexion reste en une étape
    assert client.get(BASE, headers=entete).json() == {"active": False, "codes_restants": 0}

    mauvais = client.post(f"{BASE}/activer", headers=entete, json={"code": "000000"})
    assert mauvais.status_code == 400

    secret = preparation["secret"].replace(" ", "")
    codes = client.post(f"{BASE}/activer", headers=entete, json={"code": code(secret)}).json()
    assert len(codes["codes"]) == 10 and len(set(codes["codes"])) == 10
    assert client.get(BASE, headers=entete).json() == {"active": True, "codes_restants": 10}
    assert client.get("/api/auth/moi", headers=entete).json()["double_authentification"]
    # Le secret est chiffré en base
    db.refresh(utilisateur)
    assert secret not in utilisateur.totp_secret
    assert totp.dechiffrer(utilisateur.totp_secret) == secret


def test_activation_ferme_les_autres_sessions(client, db, equipier):
    utilisateur, entete = equipier
    ailleurs = sessions.ouvrir(db, utilisateur, get_settings()).jeton_acces
    activer(client, entete)
    assert client.get("/api/auth/moi", headers=entete).status_code == 200  # celle-ci reste
    assert client.get("/api/auth/moi", headers=bearer(ailleurs)).status_code == 401
    motifs = db.scalars(
        select(SessionConnexion.motif).where(SessionConnexion.utilisateur_id == utilisateur.id)
    ).all()
    assert sorted(m or "active" for m in motifs) == ["active", "double_auth"]


def test_les_clients_n_y_ont_pas_acces(client, entete):
    assert client.post(f"{BASE}/preparer", headers=entete("client")).status_code == 403


# --- Connexion en deux étapes -----------------------------------------------------


def test_connexion_demande_le_code(client, equipier):
    utilisateur, entete = equipier
    secret, _ = activer(client, entete)

    etape = connecter(client, utilisateur.email).json()
    assert etape["double_authentification"] is True
    assert "jeton_acces" not in etape
    # Le jeton d'étape n'ouvre rien d'autre
    assert client.get("/api/auth/moi", headers=bearer(etape["jeton_etape"])).status_code == 401
    refus = client.post("/api/auth/renouveler", json={"jeton_renouvellement": etape["jeton_etape"]})
    assert refus.status_code == 401

    # Pas suivant : le code du pas courant a déjà servi à l'activation
    valeur = code(secret, decalage=1)
    jetons = deuxieme_etape(client, etape["jeton_etape"], valeur)
    assert jetons.status_code == 200
    assert (
        client.get("/api/auth/moi", headers=bearer(jetons.json()["jeton_acces"])).status_code == 200
    )
    # Le même code, rejoué : refusé
    assert deuxieme_etape(client, etape["jeton_etape"], valeur).status_code == 401


def test_code_de_secours_a_usage_unique(client, db, equipier):
    utilisateur, entete = equipier
    _, codes = activer(client, entete)
    etape = connecter(client, utilisateur.email).json()["jeton_etape"]
    # Minuscules et sans tiret : accepté quand même
    saisi = codes[0].lower().replace("-", "")
    assert deuxieme_etape(client, etape, saisi).status_code == 200
    assert deuxieme_etape(client, etape, codes[0]).status_code == 401
    assert client.get(BASE, headers=entete).json()["codes_restants"] == 9
    (ligne,) = db.scalars(
        select(JournalAudit).where(JournalAudit.action == "double_auth.code_secours_utilise")
    )
    assert ligne.apres == {"codes_restants": 9}


def test_cinq_mauvais_codes_bloquent(client, db, equipier):
    utilisateur, entete = equipier
    secret, _ = activer(client, entete)
    etape = connecter(client, utilisateur.email).json()["jeton_etape"]
    for _ in range(5):
        assert deuxieme_etape(client, etape, "000000").status_code == 401
    assert deuxieme_etape(client, etape, code(secret, 1)).status_code == 429
    motifs = db.scalars(
        select(JournalAudit.apres).where(JournalAudit.action == "connexion.echec")
    ).all()
    assert motifs == [{"motif": "code_double_auth"}] * 5


def test_jeton_d_etape_falsifie_ou_expire(client):
    assert deuxieme_etape(client, "abc.def.ghi", "123456").status_code == 401


# --- Désactivation, codes, réinitialisation -------------------------------------------


def test_desactivation_demande_mot_de_passe_et_code(client, equipier):
    utilisateur, entete = equipier
    secret, _ = activer(client, entete)
    sans_mdp = {"mot_de_passe": "faux-mot-de-passe", "code": code(secret, 1)}
    assert client.post(f"{BASE}/desactiver", headers=entete, json=sans_mdp).status_code == 400
    sans_code = {"mot_de_passe": MOT_DE_PASSE, "code": "000000"}
    assert client.post(f"{BASE}/desactiver", headers=entete, json=sans_code).status_code == 400
    bon = {"mot_de_passe": MOT_DE_PASSE, "code": code(secret, 1)}
    assert client.post(f"{BASE}/desactiver", headers=entete, json=bon).status_code == 204
    assert "jeton_acces" in connecter(client, utilisateur.email).json()  # une étape


def test_nouveaux_codes_de_secours_remplacent_les_anciens(client, equipier):
    utilisateur, entete = equipier
    secret, anciens = activer(client, entete)
    nouveaux = client.post(
        f"{BASE}/codes-secours", headers=entete, json={"code": code(secret, 1)}
    ).json()["codes"]
    assert not set(anciens) & set(nouveaux)
    etape = connecter(client, utilisateur.email).json()["jeton_etape"]
    assert deuxieme_etape(client, etape, anciens[0]).status_code == 401
    assert deuxieme_etape(client, etape, nouveaux[0]).status_code == 200


def test_reinitialisation_par_l_administrateur(client, db, equipier, entete):
    utilisateur, entete_equipier = equipier
    activer(client, entete_equipier)
    admin = entete("administrateur")
    url = f"/api/admin/utilisateurs/{utilisateur.id}/double-authentification/reinitialiser"
    assert client.post(url, headers=admin).status_code == 204
    # Ses sessions sont fermées, et la connexion redevient en une étape
    assert client.get("/api/auth/moi", headers=entete_equipier).status_code == 401
    assert "jeton_acces" in connecter(client, utilisateur.email).json()
    assert db.scalars(
        select(JournalAudit).where(JournalAudit.action == "double_auth.reinitialisee")
    ).one()
    # Rien à réinitialiser une seconde fois
    assert client.post(url, headers=admin).status_code == 400


def test_l_administrateur_ne_se_reinitialise_pas_lui_meme(client, db, creer_compte):
    admin = creer_compte("administrateur")
    entete_admin = bearer(sessions.ouvrir(db, admin, get_settings()).jeton_acces)
    activer(client, entete_admin)
    url = f"/api/admin/utilisateurs/{admin.id}/double-authentification/reinitialiser"
    assert client.post(url, headers=entete_admin).status_code == 400


def test_reinitialisation_en_ligne_de_commande(client, db, creer_compte, monkeypatch, capsys):
    """Le seul administrateur a perdu téléphone et codes : la commande, lancée sur le
    serveur, efface sa double authentification."""
    from contextlib import nullcontext

    from app.modules.auth import reinitialiser_double_auth as commande

    admin = creer_compte("administrateur")
    activer(client, bearer(sessions.ouvrir(db, admin, get_settings()).jeton_acces))
    monkeypatch.setattr(commande, "SessionLocal", lambda: nullcontext(db))
    assert commande.main([admin.email.upper()]) == 0
    assert "effacée" in capsys.readouterr().out
    assert "jeton_acces" in connecter(client, admin.email).json()
    journal = db.scalars(
        select(JournalAudit).where(JournalAudit.action == "double_auth.reinitialisee")
    ).one()
    assert journal.utilisateur_id is None  # personne dans le back-office : le serveur
    # Une seconde fois : rien à effacer ; compte inconnu ; sans argument
    assert commande.main([admin.email]) == 1
    assert commande.main(["personne@em2d.sn"]) == 1
    assert commande.main([]) == 1
