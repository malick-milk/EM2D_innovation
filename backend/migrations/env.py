"""Script lancé par Alembic à chaque commande (upgrade, revision...)."""

from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.core import audit  # noqa: F401  (modèles : Alembic doit voir toutes les tables)
from app.core.config import get_settings
from app.core.database import Base
from app.modules.auth import models as auth_models  # noqa: F401
from app.modules.catalogue import models as catalogue_models  # noqa: F401
from app.modules.clients import models as clients_models  # noqa: F401
from app.modules.commandes import models as commandes_models  # noqa: F401
from app.modules.contact import models as contact_models  # noqa: F401
from app.modules.erp import models as erp_models  # noqa: F401

config = context.config
config.set_main_option("sqlalchemy.url", get_settings().database_url)

if config.config_file_name is not None:
    # disable_existing_loggers=False : sans lui, fileConfig() DÉSACTIVE tous les loggers
    # déjà créés. Quand les migrations tournent dans le même processus que l'application
    # (tests), le journal technique de l'API deviendrait muet (D-035).
    fileConfig(config.config_file_name, disable_existing_loggers=False)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    """Génère le SQL sans se connecter (alembic upgrade head --sql)."""
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """Applique les migrations sur la base."""
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,  # détecte aussi les changements de type de colonne
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
