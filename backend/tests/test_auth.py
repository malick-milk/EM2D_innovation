"""Tests de l'authentification et des rôles."""

from datetime import timedelta

import pytest
from pydantic import ValidationError
from sqlalchemy import select, text

from app.core.audit import JournalAudit
from app.core.config import CLE_JWT_DEVELOPPEMENT, Settings, get_settings
from app.modules.auth import sessions
from app.modules.auth.service import hacher_mot_de_passe, verifier_mot_de_passe
from tests.conftest import MOT_DE_PASSE


def connecter(client, email, mot_de_passe=MOT_DE_PASSE):
    return client.post("/api/auth/connexion", json={"email": email, "mot_de_passe": mot_de_passe})


def bearer(jeton: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {jeton}"}


def test_mot_de_passe_hache_avec_argon2():
    hachage = hacher_mot_de_passe("secret-tres-long")
    assert hachage.startswith("$argon2id$")
    assert "secret-tres-long" not in hachage
    assert verifier_mot_de_passe(hachage, "secret-tres-long")
    assert not verifier_mot_de_passe(hachage, "autre")


def test_connexion_puis_profil(client, creer_compte):
    creer_compte("gestionnaire", "Awa@EM2D.sn")
    reponse = connecter(client, "awa@em2d.sn")  # e-mail insensible aux majuscules
    assert reponse.status_code == 200
    jetons = reponse.json()
    assert jetons["expire_dans"] == 15 * 60

    profil = client.get("/api/auth/moi", headers=bearer(jetons["jeton_acces"]))
    assert profil.status_code == 200
    assert profil.json()["role"] == "gestionnaire"
    assert profil.json()["derniere_connexion"] is not None
    assert "mot_de_passe_hash" not in profil.text


def test_meme_message_email_inconnu_ou_mauvais_mot_de_passe(client, creer_compte):
    creer_compte("gestionnaire", "moussa@em2d.sn")
    mauvais = connecter(client, "moussa@em2d.sn", "mauvais")
    inconnu = connecter(client, "personne@em2d.sn")
    assert mauvais.status_code == inconnu.status_code == 401
    assert mauvais.json() == inconnu.json()


def test_compte_desactive_perd_l_acces_immediatement(client, db, creer_compte):
    utilisateur = creer_compte("gestionnaire")
    jeton = sessions.ouvrir(db, utilisateur, get_settings()).jeton_acces
    utilisateur.actif = False
    db.commit()
    assert client.get("/api/auth/moi", headers=bearer(jeton)).status_code == 401
    assert connecter(client, utilisateur.email).status_code == 401


def test_sans_jeton_ou_jeton_falsifie(client):
    assert client.get("/api/auth/moi").status_code == 401
    assert client.get("/api/auth/moi", headers=bearer("abc.def.ghi")).status_code == 401


def test_jeton_signe_avec_une_autre_cle_refuse(client, db, creer_compte):
    pirate = Settings(jwt_cle="une-autre-cle-inconnue-du-serveur-xxxxxxxx")
    jeton = sessions.ouvrir(db, creer_compte("administrateur"), pirate).jeton_acces
    assert client.get("/api/auth/moi", headers=bearer(jeton)).status_code == 401


def test_jeton_expire_refuse(client, db, creer_compte):
    expire = get_settings().model_copy(update={"jwt_duree_acces_minutes": -1})
    jeton = sessions.ouvrir(db, creer_compte("gestionnaire"), expire).jeton_acces
    assert client.get("/api/auth/moi", headers=bearer(jeton)).status_code == 401


def test_renouvellement(client, creer_compte):
    utilisateur = creer_compte("comptable")
    jetons = connecter(client, utilisateur.email).json()

    # Le jeton de renouvellement ne sert PAS à appeler l'API...
    assert (
        client.get("/api/auth/moi", headers=bearer(jetons["jeton_renouvellement"])).status_code
        == 401
    )
    # ... et le jeton d'accès ne sert pas à renouveler
    refus = client.post(
        "/api/auth/renouveler", json={"jeton_renouvellement": jetons["jeton_acces"]}
    )
    assert refus.status_code == 401

    nouveaux = client.post(
        "/api/auth/renouveler", json={"jeton_renouvellement": jetons["jeton_renouvellement"]}
    )
    assert nouveaux.status_code == 200
    assert (
        client.get("/api/auth/moi", headers=bearer(nouveaux.json()["jeton_acces"])).status_code
        == 200
    )


@pytest.mark.parametrize("role", ["gestionnaire", "comptable", "client"])
def test_seul_l_administrateur_gere_les_comptes(client, entete, role):
    assert client.get("/api/admin/utilisateurs", headers=entete(role)).status_code == 403


def test_administrateur_cree_un_compte_journalise(client, db, entete):
    reponse = client.post(
        "/api/admin/utilisateurs",
        headers=entete("administrateur"),
        json={
            "email": "Fatou@EM2D.sn",
            "nom_complet": "Fatou Diop",
            "mot_de_passe": "un-mot-de-passe-solide",
            "role": "comptable",
        },
    )
    assert reponse.status_code == 201
    assert reponse.json()["email"] == "fatou@em2d.sn"

    ligne = db.scalars(
        select(JournalAudit).where(JournalAudit.entite_id == reponse.json()["id"])
    ).one()
    assert ligne.action == "utilisateur.cree" and ligne.utilisateur_id is not None
    assert ligne.apres == {"email": "fatou@em2d.sn", "role": "comptable"}
    assert "solide" not in str(ligne.apres)  # jamais le mot de passe dans le journal

    doublon = client.post(
        "/api/admin/utilisateurs",
        headers=entete("administrateur"),
        json={
            "email": "fatou@em2d.sn",
            "nom_complet": "Autre",
            "mot_de_passe": "la-pluie-arrive-en-juillet",
            "role": "client",
        },
    )
    assert doublon.status_code == 409


def test_mot_de_passe_trop_court_refuse(client, entete):
    reponse = client.post(
        "/api/admin/utilisateurs",
        headers=entete("administrateur"),
        json={
            "email": "a@em2d.sn",
            "nom_complet": "Court",
            "mot_de_passe": "court",
            "role": "client",
        },
    )
    assert reponse.status_code == 422


def test_administrateur_ne_peut_pas_se_desactiver(client, db, creer_compte):
    admin = creer_compte("administrateur")
    jeton = sessions.ouvrir(db, admin, get_settings()).jeton_acces
    reponse = client.patch(
        f"/api/admin/utilisateurs/{admin.id}", headers=bearer(jeton), json={"actif": False}
    )
    assert reponse.status_code == 400


def test_journal_audit_en_ajout_seul(db, creer_compte):
    creer_compte("gestionnaire")  # écrit une ligne dans le journal
    with pytest.raises(Exception, match="ajout seul"):
        db.execute(text("UPDATE journal_audit SET action = 'falsifie'"))
        db.flush()


def test_production_sans_cle_jwt_refusee():
    with pytest.raises(ValidationError):
        Settings(environnement="production", jwt_cle=CLE_JWT_DEVELOPPEMENT)
    reglages = Settings(
        environnement="production", jwt_cle="x" * 64, entreprise_ninea="", entreprise_rccm=""
    )
    assert reglages.jwt_cle == "x" * 64


def test_production_refuse_un_ninea_d_exemple():
    """Les valeurs « EXEMPLE » du développement ne finissent jamais sur une vraie facture."""
    with pytest.raises(ValidationError):
        Settings(environnement="production", jwt_cle="x" * 64, entreprise_ninea="NINEA-EXEMPLE")
    reglages = Settings(
        environnement="production",
        jwt_cle="x" * 64,
        entreprise_ninea="001234567 2G3",
        entreprise_rccm="SN-DKR-2026-B-12345",
    )
    assert reglages.facturation_active
    assert not Settings(entreprise_ninea="", entreprise_rccm="").facturation_active


def test_duree_des_jetons_par_defaut():
    settings = Settings()
    assert timedelta(minutes=settings.jwt_duree_acces_minutes) == timedelta(minutes=15)
    assert settings.jwt_duree_renouvellement_jours == 7
