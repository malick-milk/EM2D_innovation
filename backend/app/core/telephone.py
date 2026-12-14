"""Format unique des numéros de téléphone, partagé par tous les modules."""

import re


def normaliser_telephone(saisie: str) -> str:
    """« 77 123 45 67 », « 771234567 », « 00221 77... » -> « +221771234567 ».

    Sans normalisation, le même numéro écrit de trois façons serait trois numéros
    différents (DATABASE.md §4) : la fiche client unique ne fonctionnerait pas.
    Un numéro sans indicatif est considéré sénégalais.
    """
    chiffres = re.sub(r"[^\d+]", "", saisie)
    if chiffres.startswith("00"):
        chiffres = "+" + chiffres[2:]
    if not chiffres.startswith("+"):
        chiffres = "+221" + chiffres
    if not re.fullmatch(r"\+\d{8,15}", chiffres):
        raise ValueError("Numéro de téléphone invalide")
    if chiffres.startswith("+221") and len(chiffres) != 13:
        raise ValueError("Un numéro sénégalais a 9 chiffres (ex. 77 123 45 67)")
    return chiffres
