"""Connexion à PostgreSQL avec SQLAlchemy.

- `engine` : le point d'accès à la base (gère un « pool » de connexions réutilisées).
- `SessionLocal` : fabrique de sessions ; une session = une unité de travail.
- `Base` : classe mère de tous les modèles (tables) des modules.
- `get_db` : dépendance FastAPI qui fournit une session par requête puis la ferme.
"""

from collections.abc import Iterator

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from app.core.config import get_settings

engine = create_engine(
    get_settings().database_url,
    pool_pre_ping=True,  # vérifie qu'une connexion est vivante avant de la réutiliser
)

SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    """Tous les modèles SQLAlchemy du projet héritent de cette classe.

    Alembic s'en sert pour comparer les modèles à la base et générer les migrations.
    """


def get_db() -> Iterator[Session]:
    # Générateur (voir ROADMAP_PYTHON 6.3) : FastAPI exécute le code jusqu'au yield,
    # passe la session à la route, puis reprend après le yield à la fin de la requête.
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


def verifier_base() -> None:
    """Lève une exception si PostgreSQL ne répond pas."""
    with engine.connect() as connexion:
        connexion.execute(text("SELECT 1"))
