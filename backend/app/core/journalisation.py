"""Journal technique de l'API (logs) : ce qui s'est mal passé, pour les développeurs.

À ne pas confondre avec le journal d'AUDIT (core/audit.py, table journal_audit) :
- le journal d'audit dit QUI a fait QUOI dans le métier (commande confirmée, compte
  désactivé) ; il est en base, en ajout seul, consulté dans le back-office ;
- ce journal technique dit CE QUI A ÉCHOUÉ (Redis injoignable, exception inattendue,
  avec la pile d'appels) ; il part sur la sortie standard, que Docker conserve :
  `docker compose logs backend`.

Chaque module crée son propre « logger » :

    journal = logging.getLogger(__name__)    # __name__ = "app.modules.catalogue.service"
    journal.warning("Redis injoignable : %s", erreur)

Le nom du module apparaît dans chaque ligne : on sait d'où vient le message.
On passe les valeurs en ARGUMENTS (`"%s", erreur`) plutôt qu'en f-string : le texte
n'est construit que si le niveau est affiché.
"""

import logging
import sys
import time

FORMAT = "%(asctime)s %(levelname)-8s %(name)s : %(message)s"


def configurer(niveau: str = "INFO") -> None:
    """Configure le journal de l'application `app.*`, une seule fois au démarrage.

    On ne touche qu'au logger « app » (et pas à la racine) : uvicorn garde son
    propre format pour ses lignes d'accès, et une seconde configuration (rechargement
    à chaud, tests) ne double pas les lignes.
    """
    racine_app = logging.getLogger("app")
    racine_app.setLevel(niveau)
    if not racine_app.handlers:
        sortie = logging.StreamHandler(sys.stdout)
        sortie.setFormatter(logging.Formatter(FORMAT))
        racine_app.addHandler(sortie)
    # Le message remonte aussi vers la racine (pytest le capture ainsi : caplog)
    racine_app.propagate = True


# --- Ne pas noyer le journal pendant une panne ---------------------------------------

_derniers_signalements: dict[tuple[str, tuple[object, ...]], float] = {}


def avertir_au_plus_toutes(
    secondes: float, journal: logging.Logger, message: str, *arguments: object
) -> None:
    """Un avertissement, mais au plus une fois par période pour un même message.

    Redis en panne pendant 10 minutes, avec 50 requêtes par seconde : sans cette
    limite, 30 000 lignes identiques noieraient les autres messages. Avec elle : une
    ligne par minute, assez pour savoir que la panne dure.
    `time.monotonic()` plutôt que l'heure : elle ne recule jamais (changement d'heure,
    synchronisation de l'horloge).
    """
    # La clé comprend les arguments : « base indisponible » et « cache indisponible »
    # sont deux pannes différentes, chacune a droit à sa ligne.
    cle = (message, arguments)
    maintenant = time.monotonic()
    dernier = _derniers_signalements.get(cle)
    if dernier is None or maintenant - dernier >= secondes:
        _derniers_signalements[cle] = maintenant
        journal.warning(message, *arguments)
