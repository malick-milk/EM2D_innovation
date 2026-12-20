"""Crée le premier compte administrateur, en ligne de commande.

    docker compose exec backend python -m app.modules.auth.creer_admin

Le mot de passe est demandé sans s'afficher à l'écran (getpass) et n'apparaît
ni dans l'historique du terminal, ni dans le code.
"""

import getpass
import sys

from pydantic import ValidationError

from app.core.database import SessionLocal
from app.modules.auth.schemas import UtilisateurCreation
from app.modules.auth.service import ConflitEmail, creer_utilisateur
from app.modules.clients import models as _clients  # noqa: F401 (table liée à utilisateurs)


def main() -> int:
    email = input("E-mail de l'administrateur : ").strip()
    nom = input("Nom complet : ").strip()
    mot_de_passe = getpass.getpass(
        "Mot de passe (12 caractères minimum, une phrase de plusieurs mots conseillée) : "
    )
    if mot_de_passe != getpass.getpass("Confirmer le mot de passe : "):
        print("Les mots de passe ne correspondent pas.")
        return 1
    try:
        donnees = UtilisateurCreation(
            email=email, nom_complet=nom, mot_de_passe=mot_de_passe, role="administrateur"
        )
    except ValidationError as erreur:
        for e in erreur.errors():
            # Une erreur du validateur de modèle (mot de passe faible, D-033) n'a pas de champ
            champ = e["loc"][0] if e["loc"] else "mot_de_passe"
            print(f"- {champ} : {e['msg'].removeprefix('Value error, ')}")
        return 1
    with SessionLocal() as db:
        try:
            creer_utilisateur(db, donnees)
        except ConflitEmail:
            print("Un compte existe déjà avec cet e-mail.")
            return 1
    print(f"Administrateur {email} créé.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
