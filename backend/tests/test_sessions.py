"""Sessions révocables : déconnexion, rotation, réutilisation, délai de grâce (D-032)."""

from datetime import UTC, datetime, timedelta

import jwt
from sqlalchemy import select

from app.core.audit import JournalAudit
from app.core.config import get_settings
from app.modules.auth.models import SessionConnexion
from tests.conftest import MOT_DE_PASSE


def connecter(client, email):
    reponse = client.post(
        "/api/auth/connexion", json={"email": email, "mot_de_passe": MOT_DE_PASSE}
    )
    assert reponse.status_code == 200
    return reponse.json()


def bearer(jeton: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {jeton}"}


def renouveler(client, jeton: str):
    return client.post("/api/auth/renouveler", json={"jeton_renouvellement": jeton})


def moi(client, jeton: str) -> int:
    return client.get("/api/auth/moi", headers=bearer(jeton)).status_code


def session_du_jeton(db, jeton: str) -> SessionConnexion:
    contenu = jwt.decode(jeton, options={"verify_signature": False})
    return db.get(SessionConnexion, contenu["sid"])


def test_connexion_ouvre_une_session(client, db, creer_compte):
    utilisateur = creer_compte("gestionnaire")
    jetons = connecter(client, utilisateur.email)
    session = session_du_jeton(db, jetons["jeton_acces"])
    assert session.utilisateur_id == utilisateur.id
    assert session.revoquee_le is None
    # Glissante : 7 jours après la connexion
    assert session.expire_le - session.cree_le == timedelta(days=7)


def test_deconnexion_coupe_l_acces_immediatement(client, db, creer_compte):
    jetons = connecter(client, creer_compte("gestionnaire").email)
    assert moi(client, jetons["jeton_acces"]) == 200

    reponse = client.post(
        "/api/auth/deconnexion", json={"jeton_renouvellement": jetons["jeton_renouvellement"]}
    )
    assert reponse.status_code == 204
    # Le jeton d'accès n'a pas expiré (15 min), mais sa session n'existe plus
    assert moi(client, jetons["jeton_acces"]) == 401
    assert renouveler(client, jetons["jeton_renouvellement"]).status_code == 401
    assert session_du_jeton(db, jetons["jeton_acces"]).motif == "deconnexion"


def test_deconnexion_avec_jeton_invalide_sans_erreur(client):
    reponse = client.post("/api/auth/deconnexion", json={"jeton_renouvellement": "abc.def.ghi"})
    assert reponse.status_code == 204


def test_deconnexion_ne_touche_pas_les_autres_appareils(client, creer_compte):
    email = creer_compte("comptable").email
    ordinateur, telephone = connecter(client, email), connecter(client, email)
    client.post(
        "/api/auth/deconnexion", json={"jeton_renouvellement": ordinateur["jeton_renouvellement"]}
    )
    assert moi(client, ordinateur["jeton_acces"]) == 401
    assert moi(client, telephone["jeton_acces"]) == 200


def test_deconnexion_partout(client, db, creer_compte):
    utilisateur = creer_compte("comptable")
    ordinateur, telephone = (
        connecter(client, utilisateur.email),
        connecter(client, utilisateur.email),
    )
    autre = connecter(client, creer_compte("gestionnaire").email)

    reponse = client.post(
        "/api/auth/deconnexion-partout", headers=bearer(ordinateur["jeton_acces"])
    )
    assert reponse.status_code == 204
    assert moi(client, ordinateur["jeton_acces"]) == 401
    assert moi(client, telephone["jeton_acces"]) == 401
    assert moi(client, autre["jeton_acces"]) == 200  # les autres comptes ne bougent pas
    entree = db.scalars(
        select(JournalAudit).where(JournalAudit.action == "session.deconnexion_partout")
    ).one()
    assert entree.apres == {"sessions_revoquees": 2}


def test_rotation_ancien_jeton_refuse_apres_le_delai(client, db, creer_compte):
    jetons = connecter(client, creer_compte("gestionnaire").email)
    ancien = jetons["jeton_renouvellement"]
    nouveaux = renouveler(client, ancien).json()
    assert nouveaux["jeton_renouvellement"] != ancien

    # On recule le dernier renouvellement de 2 minutes : le délai de grâce est passé
    session = session_du_jeton(db, ancien)
    session.renouvelee_le -= timedelta(minutes=2)
    db.commit()

    # L'ancien jeton revient : copie détectée, TOUTE la session est révoquée...
    assert renouveler(client, ancien).status_code == 401
    db.refresh(session)
    assert session.motif == "reutilisation"
    # ... y compris pour le détenteur du jeton le plus récent
    assert renouveler(client, nouveaux["jeton_renouvellement"]).status_code == 401
    assert moi(client, nouveaux["jeton_acces"]) == 401
    alerte = db.scalars(
        select(JournalAudit).where(JournalAudit.action == "session.reutilisation")
    ).one()
    assert alerte.acteur == "systeme"
    assert alerte.apres["session"] == str(session.id)


def test_renouvellements_simultanes_meme_resultat(client, creer_compte):
    """Deux pages ouvertes en même temps renouvellent avec le même jeton : pas une alerte."""
    jetons = connecter(client, creer_compte("gestionnaire").email)
    premiere = renouveler(client, jetons["jeton_renouvellement"])
    seconde = renouveler(client, jetons["jeton_renouvellement"])
    assert premiere.status_code == seconde.status_code == 200
    # Même jeton de renouvellement : les deux pages repartent sur la même branche
    assert premiere.json()["jeton_renouvellement"] == seconde.json()["jeton_renouvellement"]
    assert renouveler(client, premiere.json()["jeton_renouvellement"]).status_code == 200


def test_expiration_plafonnee(client, db, creer_compte):
    jetons = connecter(client, creer_compte("gestionnaire").email)
    session = session_du_jeton(db, jetons["jeton_acces"])
    # Session ouverte il y a 28 jours : le renouvellement ne la prolonge que de 2 jours
    session.cree_le -= timedelta(days=28)
    db.commit()
    renouveler(client, jetons["jeton_renouvellement"])
    db.refresh(session)
    plafond = session.cree_le + timedelta(days=get_settings().jwt_duree_session_max_jours)
    assert session.expire_le == plafond


def test_session_expiree_refusee(client, db, creer_compte):
    jetons = connecter(client, creer_compte("gestionnaire").email)
    session = session_du_jeton(db, jetons["jeton_acces"])
    # Ouverte il y a 8 jours, jamais renouvelée : expirée depuis hier
    session.cree_le = session.renouvelee_le = datetime.now(UTC) - timedelta(days=8)
    session.expire_le = datetime.now(UTC) - timedelta(days=1)
    db.commit()
    assert moi(client, jetons["jeton_acces"]) == 401
    assert renouveler(client, jetons["jeton_renouvellement"]).status_code == 401


def test_desactivation_revoque_les_sessions(client, db, creer_compte, entete):
    cible = creer_compte("gestionnaire")
    jetons = connecter(client, cible.email)
    client.patch(
        f"/api/admin/utilisateurs/{cible.id}",
        headers=entete("administrateur"),
        json={"actif": False},
    )
    client.patch(
        f"/api/admin/utilisateurs/{cible.id}",
        headers=entete("administrateur"),
        json={"actif": True},
    )
    # Réactivé, mais ses anciennes sessions restent fermées : il doit se reconnecter
    assert moi(client, jetons["jeton_acces"]) == 401
    assert session_du_jeton(db, jetons["jeton_acces"]).motif == "desactivation"


def test_jeton_sans_session_refuse(client, creer_compte):
    """Un jeton d'avant D-032 (sans « sid ») est refusé, même bien signé."""
    utilisateur = creer_compte("administrateur")
    maintenant = datetime.now(UTC)
    ancien = jwt.encode(
        {
            "sub": str(utilisateur.id),
            "role": "administrateur",
            "type": "acces",
            "iat": maintenant,
            "exp": maintenant + timedelta(minutes=15),
        },
        get_settings().jwt_cle,
        algorithm="HS256",
    )
    assert moi(client, ancien) == 401


def test_jeton_d_une_session_d_un_autre_compte_refuse(client, db, creer_compte):
    """Un « sid » valide ne suffit pas : la session doit appartenir au même compte."""
    victime = connecter(client, creer_compte("administrateur").email)
    pirate = creer_compte("client")
    contenu = jwt.decode(victime["jeton_acces"], options={"verify_signature": False})
    contenu["sub"] = str(pirate.id)
    falsifie = jwt.encode(contenu, get_settings().jwt_cle, algorithm="HS256")
    assert moi(client, falsifie) == 401


def test_inscription_ouvre_une_session(client, db):
    reponse = client.post(
        "/api/compte/inscription",
        json={
            "nom_complet": "Awa Diop",
            "email": "awa.session@exemple.sn",
            "mot_de_passe": "un-mot-de-passe-solide",
        },
    )
    assert reponse.status_code == 201, reponse.text
    assert session_du_jeton(db, reponse.json()["jeton_acces"]) is not None
