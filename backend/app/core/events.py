"""Bus d'événements interne : relier les modules sans qu'ils se connaissent.

Principe d'architecture 7.3-4 du cahier : « commande validée -> mouvement de stock
-> écriture de revenu ». Sans bus, le module Boutique devrait importer l'ERP et le
CRM : tout serait emmêlé. Avec le bus :

    # module erp
    @abonner("commande.validee")
    def decrementer_stock(donnees): ...

    # module boutique
    publier("commande.validee", {"commande_id": 42})

La boutique annonce ce qui s'est passé ; chaque module intéressé réagit.

Choix V1 (voir DECISIONS.md, D-004) : les abonnés sont appelés tout de suite, dans
la même requête. Si l'un échoue, l'exception remonte et la transaction de base de
données est annulée en entier : une commande n'est jamais enregistrée sans son
mouvement de stock.
"""

from collections import defaultdict
from collections.abc import Callable
from typing import Any

Donnees = dict[str, Any]
Abonne = Callable[[Donnees], None]

_abonnes: defaultdict[str, list[Abonne]] = defaultdict(list)


def abonner(evenement: str) -> Callable[[Abonne], Abonne]:
    """Décorateur : inscrit une fonction comme réaction à un événement."""

    def inscrire(fonction: Abonne) -> Abonne:
        _abonnes[evenement].append(fonction)
        return fonction

    return inscrire


def publier(evenement: str, donnees: Donnees) -> int:
    """Appelle chaque abonné de l'événement, dans l'ordre d'inscription.

    Renvoie le nombre d'abonnés appelés.
    """
    abonnes = _abonnes.get(evenement, [])
    for abonne in abonnes:
        abonne(donnees)
    return len(abonnes)


def reinitialiser() -> None:
    """Vide tous les abonnements (utile dans les tests)."""
    _abonnes.clear()
