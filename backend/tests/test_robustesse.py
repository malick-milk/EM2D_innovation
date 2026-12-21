"""Fermeture des ressources et gestion des erreurs (D-035)."""

import logging
import os
from pathlib import Path

import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError, OperationalError

import app.main as principal
from app.core import database, erreurs, fichiers
from app.modules.erp import finances
from app.modules.erp.models import Depense
from tests.test_gestion import PDF_MINIMAL, PNG_MINIMAL, depense

# --- Le dernier filet : réponses génériques avec référence -----------------------------


@pytest.fixture
def mini_api():
    """Une petite application avec les gestionnaires d'erreurs du projet, et des routes
    qui échouent exprès (on ne pollue pas l'application réelle)."""
    api = FastAPI()
    erreurs.installer(api)

    @api.get("/bug")
    def bug():
        return {"total": {}["inexistant"]}  # KeyError : un bug

    @api.get("/base-en-panne")
    def base_en_panne():
        raise OperationalError("SELECT 1", {}, ConnectionRefusedError("refusé"))

    @api.get("/doublon")
    def doublon():
        raise IntegrityError("INSERT ...", {}, Exception("duplicate key"))

    @api.get("/metier")
    def metier():
        raise HTTPException(409, "Stock insuffisant")

    return TestClient(api)


def test_bug_reponse_generique_et_pile_d_appels_au_journal(mini_api, caplog):
    with caplog.at_level(logging.ERROR, logger="app.core.erreurs"):
        reponse = mini_api.get("/bug")
    assert reponse.status_code == 500
    corps = reponse.json()
    reference = corps["reference"]
    assert len(reference) == 8 and reference in corps["detail"]
    # Rien de technique ne part vers le navigateur
    assert "KeyError" not in reponse.text and "inexistant" not in reponse.text
    # Tout part au journal, sous la même référence, avec la pile d'appels
    ligne = next(r for r in caplog.records if reference in r.getMessage())
    assert "GET /bug" in ligne.getMessage()
    assert ligne.exc_info is not None and ligne.exc_info[0] is KeyError


def test_chaque_incident_a_sa_reference(mini_api):
    assert mini_api.get("/bug").json()["reference"] != mini_api.get("/bug").json()["reference"]


def test_base_injoignable_503_avec_retry_after(mini_api, caplog):
    with caplog.at_level(logging.WARNING, logger="app.core.erreurs"):
        reponse = mini_api.get("/base-en-panne")
    assert reponse.status_code == 503
    assert reponse.headers["retry-after"] == "5"
    assert "refusé" not in reponse.text
    assert any("ConnectionRefusedError" in r.getMessage() for r in caplog.records)


def test_contrainte_violee_409_sans_detail(mini_api):
    reponse = mini_api.get("/doublon")
    assert reponse.status_code == 409
    assert "duplicate" not in reponse.text and reponse.json()["reference"]


def test_erreur_metier_inchangee(mini_api):
    """Les erreurs attendues gardent leur code et leur message utile."""
    reponse = mini_api.get("/metier")
    assert reponse.status_code == 409 and reponse.json() == {"detail": "Stock insuffisant"}


def test_l_application_reelle_a_le_filet(client):
    """Le filet est branché sur la vraie application : une route qui plante répond 500
    avec une référence au lieu de couper la connexion."""
    principal.app.add_api_route("/api/_test_bug", lambda: 1 / 0)
    try:
        reponse = client.get("/api/_test_bug")
        assert reponse.status_code == 500 and reponse.json()["reference"]
    finally:
        # Le finally du test lui-même : la route est retirée même si l'assertion échoue
        principal.app.router.routes.pop()


# --- La session de base de données : rollback et fermeture -----------------------------


class SessionEspion:
    def __init__(self):
        self.appels: list[str] = []

    def rollback(self):
        self.appels.append("rollback")

    def close(self):
        self.appels.append("close")


def test_get_db_annule_puis_ferme_en_cas_d_erreur(monkeypatch):
    espion = SessionEspion()
    monkeypatch.setattr(database, "SessionLocal", lambda: espion)
    generateur = database.get_db()
    assert next(generateur) is espion
    # FastAPI relance l'exception de la route au niveau du yield : on fait pareil
    with pytest.raises(ZeroDivisionError):
        generateur.throw(ZeroDivisionError())
    assert espion.appels == ["rollback", "close"]


def test_get_db_ferme_aussi_en_cas_de_succes(monkeypatch):
    espion = SessionEspion()
    monkeypatch.setattr(database, "SessionLocal", lambda: espion)
    generateur = database.get_db()
    next(generateur)
    with pytest.raises(StopIteration):
        next(generateur)  # fin normale de la requête
    assert espion.appels == ["close"]


def test_arret_ferme_postgresql_et_redis(monkeypatch):
    fermes: list[str] = []
    monkeypatch.setattr(principal.engine, "dispose", lambda: fermes.append("postgresql"))
    monkeypatch.setattr(principal.client_redis, "close", lambda: fermes.append("redis"))
    with TestClient(principal.app):  # `with` : démarrage... puis arrêt en sortie
        assert fermes == []
    assert fermes == ["postgresql", "redis"]


# --- Écriture atomique ---------------------------------------------------------------


def test_ecriture_atomique(tmp_path):
    chemin = tmp_path / "sous" / "dossier" / "photo.png"
    fichiers.ecrire_atomiquement(chemin, PNG_MINIMAL)
    assert chemin.read_bytes() == PNG_MINIMAL
    assert list(chemin.parent.iterdir()) == [chemin]  # aucun temporaire laissé


def test_ecriture_ratee_ne_laisse_ni_fichier_ni_temporaire(tmp_path, monkeypatch):
    def disque_plein(*_):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(os, "replace", disque_plein)
    chemin = tmp_path / "photo.png"
    with pytest.raises(OSError):
        fichiers.ecrire_atomiquement(chemin, PNG_MINIMAL)
    assert list(tmp_path.iterdir()) == []


def test_ecriture_ratee_ne_touche_pas_l_ancien_fichier(tmp_path, monkeypatch):
    chemin = tmp_path / "photo.png"
    chemin.write_bytes(b"ancienne version")
    monkeypatch.setattr(os, "replace", lambda *_: (_ for _ in ()).throw(OSError("panne")))
    with pytest.raises(OSError):
        fichiers.ecrire_atomiquement(chemin, b"nouvelle")
    assert chemin.read_bytes() == b"ancienne version"


# --- Fichiers qui suivent la transaction -------------------------------------------------


def test_nouveau_fichier_efface_si_la_transaction_est_annulee(db, tmp_path):
    nouveau = tmp_path / "nouveau.pdf"
    nouveau.write_bytes(PDF_MINIMAL)
    fichiers.annuler_si_rollback(db, nouveau)
    db.rollback()
    assert not nouveau.exists()


def test_nouveau_fichier_garde_si_la_transaction_est_validee(db, tmp_path):
    nouveau = tmp_path / "nouveau.pdf"
    nouveau.write_bytes(PDF_MINIMAL)
    fichiers.annuler_si_rollback(db, nouveau)
    db.commit()
    db.rollback()  # une annulation APRÈS le commit ne concerne plus ce fichier
    assert nouveau.exists()


def test_suppression_differee_jusqu_au_commit(db, tmp_path):
    ancien = tmp_path / "ancien.pdf"
    ancien.write_bytes(PDF_MINIMAL)
    fichiers.effacer_apres_commit(db, ancien)
    db.flush()
    assert ancien.exists()  # pas avant le commit
    db.commit()
    assert not ancien.exists()


def test_suppression_abandonnee_si_la_transaction_est_annulee(db, tmp_path):
    ancien = tmp_path / "ancien.pdf"
    ancien.write_bytes(PDF_MINIMAL)
    fichiers.effacer_apres_commit(db, ancien)
    db.rollback()
    db.commit()  # le commit suivant n'efface pas un fichier d'une transaction annulée
    assert ancien.exists()


def test_point_de_sauvegarde_annule_ne_decide_rien(db, tmp_path):
    nouveau = tmp_path / "nouveau.pdf"
    nouveau.write_bytes(PDF_MINIMAL)
    fichiers.annuler_si_rollback(db, nouveau)
    with pytest.raises(RuntimeError):
        with db.begin_nested():  # point de sauvegarde, annulé par l'exception
            raise RuntimeError
    assert nouveau.exists()  # la transaction principale continue
    db.commit()
    assert nouveau.exists()


def test_session_fermee_sans_commit_efface_les_nouveaux_fichiers(db, tmp_path):
    nouveau = tmp_path / "nouveau.pdf"
    nouveau.write_bytes(PDF_MINIMAL)
    db.execute(text("SELECT 1"))  # une transaction est ouverte
    fichiers.annuler_si_rollback(db, nouveau)
    db.close()
    assert not nouveau.exists()


def test_fichier_impossible_a_effacer_signale_sans_faire_echouer_le_commit(
    db, tmp_path, monkeypatch, caplog
):
    bloque = tmp_path / "bloque.pdf"
    bloque.write_bytes(PDF_MINIMAL)

    def refus(self, missing_ok=False):
        raise PermissionError("droits insuffisants")

    monkeypatch.setattr(Path, "unlink", refus)
    fichiers.effacer_apres_commit(db, bloque)
    with caplog.at_level(logging.WARNING, logger="app.core.fichiers"):
        db.commit()  # ne lève pas : la base est validée
    assert any("impossible à effacer" in r.getMessage() for r in caplog.records)


# --- Le scénario réel : pièce justificative et commit raté ------------------------------


def _depense(client, entete, db) -> Depense:
    return db.get(Depense, depense(client, entete, db).json()["id"])


@pytest.fixture
def auteur(creer_compte) -> int:
    return creer_compte("comptable").id


def test_remplacement_de_piece_annule_garde_l_ancienne(client, entete, db, tmp_path, auteur):
    """Avant D-035, l'ancienne pièce était effacée au flush : un commit raté laissait
    la dépense pointer vers un fichier disparu."""
    dep = _depense(client, entete, db)
    finances.joindre_piece(db, dep, PDF_MINIMAL, str(tmp_path), 10_000, auteur)
    db.commit()
    ancienne = tmp_path / dep.piece_justificative

    finances.joindre_piece(db, dep, PNG_MINIMAL, str(tmp_path), 10_000, auteur)
    nouvelle = tmp_path / dep.piece_justificative
    assert ancienne.exists() and nouvelle.exists()
    db.rollback()  # le commit a échoué : get_db annule

    assert ancienne.exists()  # la pièce d'origine est intacte
    assert not nouvelle.exists()  # la nouvelle n'est plus référencée : effacée
    db.refresh(dep)
    assert tmp_path / dep.piece_justificative == ancienne


def test_suppression_de_depense_annulee_garde_la_piece(client, entete, db, tmp_path, auteur):
    dep = _depense(client, entete, db)
    finances.joindre_piece(db, dep, PDF_MINIMAL, str(tmp_path), 10_000, auteur)
    db.commit()
    piece = tmp_path / dep.piece_justificative

    finances.supprimer_depense(db, dep, str(tmp_path), auteur)
    assert piece.exists()  # pas encore validé
    db.rollback()
    assert piece.exists()

    finances.supprimer_depense(db, db.get(Depense, dep.id), str(tmp_path), auteur)
    db.commit()
    assert not piece.exists()
