"""Réactions du module ERP aux événements des autres modules (ARCHITECTURE §3).

Importé une fois au démarrage (app/main.py) : l'import inscrit les abonnés.
"""

from app.core.events import Donnees, abonner
from app.modules.commandes.models import Commande
from app.modules.erp import service, stock


@abonner("commande.livree")
def facturer_a_la_livraison(donnees: Donnees) -> None:
    """D-015 : la facture naît à la livraison, quel que soit le moyen de paiement."""
    db = donnees["db"]
    commande = db.get_one(Commande, donnees["commande_id"])
    service.emettre_facture(db, commande, donnees.get("auteur_id"))


@abonner("commande.confirmee")
def sortir_du_stock(donnees: Donnees) -> None:
    """ECO-10 : sortie de stock à la confirmation. Stock insuffisant -> la confirmation
    est refusée (409) et rien n'est enregistré."""
    db = donnees["db"]
    stock.sortir_commande(
        db, db.get_one(Commande, donnees["commande_id"]), donnees.get("auteur_id")
    )


@abonner("commande.annulee")
def rendre_au_stock(donnees: Donnees) -> None:
    db = donnees["db"]
    stock.rendre_commande(
        db, db.get_one(Commande, donnees["commande_id"]), donnees.get("auteur_id")
    )
