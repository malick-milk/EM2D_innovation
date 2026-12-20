"""Efface la double authentification d'un compte, en ligne de commande (D-034).

    docker compose exec backend python -m app.modules.auth.reinitialiser_double_auth admin@em2d.sn

Pour le cas où la page Utilisateurs ne suffit pas : l'administrateur (seul de son rôle) a
perdu son téléphone et ses codes de secours, ou JWT_CLE a changé et les secrets ne se
déchiffrent plus. Il faut un accès au serveur : c'est cet accès qui prouve l'identité.
"""

import sys

from sqlalchemy import select

from app.core.database import SessionLocal
from app.modules.auth import double_auth
from app.modules.auth.models import Utilisateur
from app.modules.clients import models as _clients  # noqa: F401 (table liée à utilisateurs)


def main(arguments: list[str]) -> int:
    if len(arguments) != 1:
        print(__doc__)
        return 1
    email = arguments[0].strip().lower()
    with SessionLocal() as db:
        cible = db.scalar(select(Utilisateur).where(Utilisateur.email == email))
        if cible is None:
            print(f"Aucun compte {email}.")
            return 1
        if not double_auth.active(cible):
            print(f"{email} n'a pas de double authentification.")
            return 1
        double_auth.reinitialiser(db, cible, None)
    print(f"Double authentification de {email} effacée, sessions fermées.")
    print("La personne se reconnecte avec son mot de passe, puis la réactive dans Mon compte.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
