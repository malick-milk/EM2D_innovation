"""Refuser les mots de passe faibles (D-033).

12 caractères ne suffisent pas : « 123456789012 », « azertyuiop12 » ou
« Mamadou2026!! » sont longs, mais un attaquant les essaie dans les premières
secondes. Les outils de cassage ne tirent pas au hasard : ils partent de listes de
mots de passe déjà volés, puis de mots courants suivis de chiffres, puis du nom
de la personne et du site visé. On refuse donc :

1. les mots de passe des listes publiques de fuites (mots_de_passe_courants.txt) ;
2. un mot courant suivi seulement de chiffres ou de symboles (« soleil2026!! ») ;
3. un mot de passe qui contient le nom, l'e-mail ou le nom de la boutique ;
4. les suites et les répétitions (« abcdefghijkl », « 121212121212 »).

Ce qu'on NE demande PAS : une majuscule, un chiffre et un symbole obligatoires.
Ces règles poussent vers « Motdepasse1! », facile à casser et difficile à retenir.
Une phrase de passe (« le baobab de mamie fleurit en mai ») est bien plus solide.
C'est la recommandation de l'ANSSI et du NIST (SP 800-63B).
"""

import re
import unicodedata
from functools import cache
from pathlib import Path

LISTE = Path(__file__).with_name("mots_de_passe_courants.txt")

# Rangées de clavier et suites : un mot de passe qui en est un morceau est refusé
SUITES = (
    "abcdefghijklmnopqrstuvwxyz",
    "azertyuiopqsdfghjklmwxcvbn",
    "qwertyuiopasdfghjklzxcvbnm",
    "01234567890123456789",
    "98765432109876543210",
)
MOTS_DU_SITE = ("em2d", "em2dinnovation")


@cache  # la liste est lue une seule fois, au premier appel
def mots_courants() -> frozenset[str]:
    with LISTE.open(encoding="utf-8") as fichier:
        return frozenset(
            ligne.strip() for ligne in fichier if ligne.strip() and not ligne.startswith("#")
        )


def _simplifier(texte: str) -> str:
    """Minuscules, sans accents : « Fatou » et « fätou » se comparent pareil."""
    decompose = unicodedata.normalize("NFKD", texte.lower())
    return "".join(c for c in decompose if not unicodedata.combining(c))


def _morceaux_personnels(email: str, nom: str) -> set[str]:
    """Les parties du nom et de l'e-mail assez longues pour être cherchées (4+)."""
    local = _simplifier(email).split("@")[0]
    morceaux = re.split(r"[^a-z0-9]+", f"{local} {_simplifier(nom)}")
    return {m for m in morceaux if len(m) >= 4}


def _est_une_suite(mot: str) -> bool:
    if len(set(mot)) <= 3:  # « aaaaaaaaaaaa », « abababababab », « 121212121212 »
        return True
    return any(mot in suite or mot in suite[::-1] for suite in SUITES)


def probleme(mot_de_passe: str, email: str = "", nom: str = "") -> str | None:
    """Pourquoi ce mot de passe est refusé, ou None s'il est accepté."""
    mot = _simplifier(mot_de_passe)
    compact = re.sub(r"\s+", "", mot)
    courants = mots_courants()
    # « Soleil2026!! » -> base « soleil » ; « Passw0rd1234 » reste tel quel
    base = re.sub(r"[^a-z]+$", "", compact)

    if compact in courants or (base and base in courants):
        return (
            "Ce mot de passe fait partie des plus utilisés : il serait deviné en "
            "quelques secondes. Essayez une phrase de plusieurs mots."
        )
    if _est_une_suite(compact):
        return "Ce mot de passe est une suite ou une répétition de caractères."
    personnels = _morceaux_personnels(email, nom) | set(MOTS_DU_SITE)
    if any(morceau in compact for morceau in personnels):
        return "Le mot de passe ne doit contenir ni votre nom, ni votre e-mail, ni le nom du site."
    return None


def valider(mot_de_passe: str, email: str = "", nom: str = "") -> None:
    """Pour les validateurs Pydantic : lève ValueError (FastAPI répond 422)."""
    message = probleme(mot_de_passe, email, nom)
    if message:
        raise ValueError(message)
