"""Préparation commune des tests.

Les tests des modules qui utilisent la base tournent sur une VRAIE base PostgreSQL,
séparée : `em2d_test`. Elle est recréée à chaque lancement puis construite par les
migrations Alembic, exactement comme la base réelle (contraintes, déclencheurs,
recherche en français compris). Un faux moteur (SQLite) ne vérifierait rien de tout cela.

Chaque test s'exécute dans une transaction annulée à la fin : les tests ne se
gênent pas entre eux et la base reste vide.
"""

import os
import tempfile
from decimal import Decimal
from pathlib import Path

# 1. Rediriger la configuration AVANT d'importer l'application (le moteur SQLAlchemy
#    est créé à l'import avec DATABASE_URL).
from sqlalchemy.engine import make_url

_url = make_url(
    os.environ.get("DATABASE_URL", "postgresql+psycopg://em2d:em2d_dev@localhost:5432/em2d")
)
URL_PRINCIPALE = _url
URL_TEST = _url if _url.database.endswith("_test") else _url.set(database=f"{_url.database}_test")
os.environ["DATABASE_URL"] = URL_TEST.render_as_string(hide_password=False)
os.environ["DOSSIER_MEDIA"] = tempfile.mkdtemp(prefix="em2d_media_")
os.environ["DOSSIER_PIECES"] = tempfile.mkdtemp(prefix="em2d_pieces_")

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, select, text  # noqa: E402
from sqlalchemy.orm import Session  # noqa: E402

from app.core import events  # noqa: E402
from app.core.config import get_settings  # noqa: E402
from app.core.database import engine, get_db  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.audience.routes import limiteur_mesure  # noqa: E402
from app.modules.auth import sessions  # noqa: E402
from app.modules.auth.routes import echecs_par_compte, limiteur_connexion  # noqa: E402
from app.modules.auth.schemas import UtilisateurCreation  # noqa: E402
from app.modules.auth.service import creer_utilisateur  # noqa: E402
from app.modules.catalogue.models import Categorie, Produit  # noqa: E402
from app.modules.clients.routes import limiteur_inscription  # noqa: E402
from app.modules.commandes.models import ZoneLivraison  # noqa: E402
from app.modules.commandes.routes import limiteur_commande  # noqa: E402
from app.modules.contact.routes import limiteur_contact  # noqa: E402
from app.modules.erp import stock as stock_service  # noqa: E402

get_settings.cache_clear()
DOSSIER_BACKEND = Path(__file__).resolve().parent.parent
# Assez robuste pour passer les règles de D-033 (ni nom, ni e-mail, ni mot courant)
MOT_DE_PASSE = "le-baobab-fleurit-en-mai-42"


@pytest.fixture(scope="session")
def base_de_test():
    """Crée la base de test une fois pour toute la session de tests."""
    try:
        admin = create_engine(URL_PRINCIPALE, isolation_level="AUTOCOMMIT")
        with admin.connect() as connexion:
            connexion.execute(text(f'DROP DATABASE IF EXISTS "{URL_TEST.database}" WITH (FORCE)'))
            connexion.execute(text(f'CREATE DATABASE "{URL_TEST.database}"'))
        admin.dispose()
    except Exception as erreur:  # PostgreSQL absent (ex. tests lancés hors Docker)
        pytest.skip(f"PostgreSQL indisponible : {type(erreur).__name__}")
    config = Config(str(DOSSIER_BACKEND / "alembic.ini"))
    config.set_main_option("script_location", str(DOSSIER_BACKEND / "migrations"))
    command.upgrade(config, "head")
    yield


@pytest.fixture
def db(base_de_test):
    """Une session dans une transaction annulée à la fin du test.

    join_transaction_mode="create_savepoint" : les db.commit() du code testé ne
    valident qu'un point de sauvegarde ; le rollback final efface tout.
    """
    connexion = engine.connect()
    transaction = connexion.begin()
    session = Session(bind=connexion, join_transaction_mode="create_savepoint")
    yield session
    session.close()
    transaction.rollback()
    connexion.close()


@pytest.fixture(autouse=True)
def abonnements_preserves():
    """Certains tests vident le bus (events.reinitialiser()) : on remet ensuite les
    abonnés permanents des modules, comme la facture à la livraison."""
    sauvegarde = {nom: list(abonnes) for nom, abonnes in events._abonnes.items()}
    yield
    events._abonnes.clear()
    events._abonnes.update(sauvegarde)


class CompteurMemoire:
    """Un Redis réduit à un dictionnaire, pour les compteurs des tests."""

    def __init__(self):
        self.valeurs: dict[str, int] = {}

    def incr(self, cle):
        self.valeurs[cle] = self.valeurs.get(cle, 0) + 1
        return self.valeurs[cle]

    def expire(self, cle, secondes, nx=False):
        return True

    def get(self, cle):
        return self.valeurs.get(cle)

    def delete(self, cle):
        self.valeurs.pop(cle, None)


@pytest.fixture(autouse=True)
def echecs_en_memoire(monkeypatch):
    """Les échecs de connexion par compte (D-033) sont comptés en mémoire, remis à
    zéro à chaque test : sinon ils s'accumuleraient dans le vrai Redis."""
    compteur = CompteurMemoire()
    monkeypatch.setattr(echecs_par_compte, "client", compteur)
    return compteur


@pytest.fixture
def facturation(monkeypatch):
    """facturation(True/False) : NINEA et RCCM renseignés ou non, pour un test."""

    def regler(active: bool) -> None:
        reglages = get_settings()
        monkeypatch.setattr(reglages, "entreprise_ninea", "001234567 2G3" if active else "")
        monkeypatch.setattr(reglages, "entreprise_rccm", "SN-DKR-2026-B-12345" if active else "")

    return regler


@pytest.fixture
def client(db):
    app.dependency_overrides[get_db] = lambda: db
    # Les limiteurs ont leurs propres tests (test_limiteur.py) : désactivés ici
    app.dependency_overrides[limiteur_connexion] = lambda: None
    app.dependency_overrides[limiteur_contact] = lambda: None
    app.dependency_overrides[limiteur_commande] = lambda: None
    app.dependency_overrides[limiteur_inscription] = lambda: None
    app.dependency_overrides[limiteur_mesure] = lambda: None
    yield TestClient(app)
    app.dependency_overrides.clear()


@pytest.fixture
def creer_compte(db):
    """Fabrique de comptes : creer_compte("gestionnaire") -> utilisateur."""
    compteur = 0

    def fabriquer(role: str, email: str | None = None):
        nonlocal compteur
        compteur += 1
        donnees = UtilisateurCreation(
            email=email or f"{role}{compteur}@em2d.sn",
            nom_complet=f"Test {role.capitalize()}",
            mot_de_passe=MOT_DE_PASSE,
            role=role,
        )
        return creer_utilisateur(db, donnees)

    return fabriquer


@pytest.fixture
def entete(db, creer_compte):
    """entete("gestionnaire") -> {"Authorization": "Bearer ..."} pour un nouveau compte.

    Le jeton vient d'une vraie session (D-032), comme après une connexion."""

    def fabriquer(role: str) -> dict[str, str]:
        jeton = sessions.ouvrir(db, creer_compte(role), get_settings()).jeton_acces
        return {"Authorization": f"Bearer {jeton}"}

    return fabriquer


# --- Fabriques partagées par les tests des commandes et des factures ----------------


@pytest.fixture
def produit(db):
    """Fabrique de produits directement en base (le catalogue a ses propres tests)."""
    numero = 0
    categorie_id = db.scalar(select(Categorie.id).where(Categorie.slug == "routeurs"))

    def fabriquer(
        prix="25000", tva="0", publie=True, actif=True, achat="18000", stock=100
    ) -> Produit:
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
        if stock:
            # Étape 4 : le stock naît d'un mouvement, jamais d'une écriture directe
            # (sinon v_controle_stock signalerait l'écart). 100 par défaut : les tests
            # de commande n'ont pas à se soucier du stock.
            stock_service.enregistrer(
                db, p, type="stock_initial", quantite=stock, motif="Stock de test"
            )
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
