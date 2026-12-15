"""Écrire un montant en toutes lettres, en français.

Usage : « Arrêtée la présente facture à la somme de quatre-vingt-quatre mille cent
francs CFA ». Le montant en lettres empêche de falsifier un chiffre (84 100 -> 184 100)
et figure sur la plupart des factures au Sénégal.

Les règles (orthographe traditionnelle, avec des traits d'union sous cent) :
- 21, 31, 41, 51, 61, 71 prennent « et » : vingt et un, soixante et onze ;
- 81 et 91 non : quatre-vingt-un, quatre-vingt-onze ;
- « quatre-vingts » et « cents » prennent un s seulement en fin de nombre et quand ils
  sont multipliés : deux cents, mais deux cent un ; quatre-vingts, mais quatre-vingt-trois ;
- « mille » est invariable et ne se précède pas de « un » ; « million », « milliard »
  sont des noms : ils prennent un s et laissent « cents » au pluriel (deux cents millions).
"""

from decimal import ROUND_HALF_UP, Decimal

UNITES = (
    "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze "
    "quinze seize dix-sept dix-huit dix-neuf"
).split()
DIZAINES = {2: "vingt", 3: "trente", 4: "quarante", 5: "cinquante", 6: "soixante"}


def _moins_de_cent(n: int, fin: bool) -> str:
    """0 < n < 100. `fin` : le nombre s'arrête ici (pour le s de quatre-vingts)."""
    if n < 20:
        return UNITES[n]
    dizaine, unite = divmod(n, 10)
    if dizaine in (7, 9):  # soixante-dix..., quatre-vingt-dix... : on ajoute 10 + unité
        base = "soixante" if dizaine == 7 else "quatre-vingt"
        reste = 10 + unite
        liaison = " et " if n == 71 else "-"
        return f"{base}{liaison}{UNITES[reste]}"
    if dizaine == 8:
        if unite:
            return f"quatre-vingt-{UNITES[unite]}"
        return "quatre-vingts" if fin else "quatre-vingt"
    mot = DIZAINES[dizaine]
    if unite == 0:
        return mot
    if unite == 1:
        return f"{mot} et un"
    return f"{mot}-{UNITES[unite]}"


def _moins_de_mille(n: int, fin: bool) -> str:
    """0 < n < 1000."""
    centaine, reste = divmod(n, 100)
    morceaux = []
    if centaine:
        if centaine == 1:
            morceaux.append("cent")
        else:
            pluriel = "s" if reste == 0 and fin else ""
            morceaux.append(f"{UNITES[centaine]} cent{pluriel}")
    if reste:
        morceaux.append(_moins_de_cent(reste, fin))
    return " ".join(morceaux)


def nombre_en_lettres(n: int) -> str:
    """Entier positif ou nul en lettres : 1990 -> « mille neuf cent quatre-vingt-dix »."""
    if n < 0:
        raise ValueError("Montant négatif")
    if n == 0:
        return "zéro"
    morceaux = []
    for valeur, singulier, pluriel in (
        (10**9, "milliard", "milliards"),
        (10**6, "million", "millions"),
    ):
        groupe, n = divmod(n, valeur)
        if groupe:
            # « millions » est un nom : « deux cents millions » garde le s de cents
            morceaux.append(f"{nombre_en_lettres(groupe)} {singulier if groupe == 1 else pluriel}")
    milliers, n = divmod(n, 1000)
    if milliers:
        # « mille » est un adjectif numéral : « deux cent mille », sans s ; jamais « un mille »
        morceaux.append(
            "mille" if milliers == 1 else f"{_moins_de_mille(milliers, fin=False)} mille"
        )
    if n:
        morceaux.append(_moins_de_mille(n, fin=True))
    return " ".join(morceaux)


def montant_en_lettres(montant: Decimal) -> str:
    """84100 -> « quatre-vingt-quatre mille cent francs CFA ». Le franc CFA n'a pas de centimes."""
    entier = int(montant.quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return f"{nombre_en_lettres(entier)} francs CFA"
