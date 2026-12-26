"""Stock et fournisseur de démonstration (développement uniquement).

Appelé à la fin de `python -m app.modules.catalogue.donnees_demo`. Les quantités
sont choisies pour montrer les trois états publics : en stock, « Plus que N »
(stock limité) et « Rupture de stock » (D-022).
"""

from decimal import Decimal

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.modules.catalogue.models import Produit
from app.modules.erp import stock
from app.modules.erp.models import Fournisseur, MouvementStock, ProduitFournisseur

FOURNISSEUR = "Grossiste informatique (exemple)"

# référence -> quantité de départ (0 : rupture, 1 à 3 : « Plus que N »)
QUANTITES = {
    "INF-0001": 12,
    "INF-0002": 30,
    "INF-0003": 2,
    "INF-0004": 4,
    "INF-0005": 2,
    "INF-0006": 3,
    "INF-0007": 1,
    "INF-0008": 5,
    "RES-0001": 15,
    "RES-0002": 25,
    "RES-0003": 3,
    "BUR-0001": 0,
    "BUR-0002": 6,
    "AGR-0001": 10,
    "AGR-0002": 1,
}


def ajouter(db: Session) -> tuple[int, bool]:
    fournisseur = db.scalar(select(Fournisseur).where(Fournisseur.nom == FOURNISSEUR))
    nouveau_fournisseur = fournisseur is None
    if nouveau_fournisseur:
        fournisseur = Fournisseur(nom=FOURNISSEUR, telephone="+221330000000", delai_moyen_jours=7)
        db.add(fournisseur)
        db.flush()

    deja = set(db.scalars(select(MouvementStock.produit_id).distinct()))
    produits = db.scalars(select(Produit).where(Produit.reference.in_(QUANTITES))).all()
    lignes = [
        (p.id, QUANTITES[p.reference], p.prix_achat_ref)
        for p in produits
        if p.id not in deja and QUANTITES[p.reference] > 0
    ]
    if lignes:
        stock.inventaire_initial(db, lignes, auteur_id=None)
    avec_principal = set(
        db.scalars(
            select(ProduitFournisseur.produit_id).where(ProduitFournisseur.fournisseur_principal)
        )
    )
    for p in produits:
        if db.get(ProduitFournisseur, (p.id, fournisseur.id)) is None:
            db.add(
                ProduitFournisseur(
                    produit_id=p.id,
                    fournisseur_id=fournisseur.id,
                    prix_achat=Decimal(p.prix_achat_ref),
                    fournisseur_principal=p.id not in avec_principal,
                )
            )
    return len(lignes), nouveau_fournisseur
