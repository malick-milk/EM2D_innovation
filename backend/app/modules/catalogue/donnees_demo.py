"""Ajoute quelques produits de démonstration (développement uniquement).

    docker compose exec backend python -m app.modules.catalogue.donnees_demo

Le script peut être relancé : un produit ou une zone qui existe déjà est ignoré.
Étape 4 : il saisit aussi un stock initial et un fournisseur d'exemple.
Les prix et les frais de livraison sont des EXEMPLES, pas ceux d'EM2D Innovation :
les vraies zones se créent dans le back-office (Livraison).
"""

from decimal import Decimal

from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.modules.catalogue.models import Categorie, Produit
from app.modules.catalogue.service import slugifier
from app.modules.clients import models as _clients  # noqa: F401 (table liée à utilisateurs)
from app.modules.commandes.models import ZoneLivraison

# (nom, frais, seuil de gratuité, délai en jours) : exemples pour tester le panier
ZONES = [
    ("Dakar (exemple)", "2000", "300000", 1),
    ("Thiès (exemple)", "3500", None, 2),
    ("Autres régions (exemple)", "5000", None, 4),
]

# (référence, nom, catégorie, marque, prix d'achat, prix de vente, description)
PRODUITS = [
    (
        "INF-0001",
        'Ordinateur portable 15,6" Core i5 16 Go',
        "ordinateurs-portables",
        "Lenovo",
        "320000",
        "395000",
        "Processeur Intel Core i5, 16 Go de mémoire, SSD 512 Go. Idéal pour le bureau.",
    ),
    (
        "INF-0002",
        "SSD NVMe 1 To",
        "stockage",
        "Samsung",
        "48000",
        "65000",
        "Disque SSD NVMe M.2, lecture jusqu'à 3 500 Mo/s.",
    ),
    (
        "INF-0003",
        "Souris sans fil ergonomique",
        "accessoires",
        "Logitech",
        "7000",
        "12000",
        "Souris sans fil 2,4 GHz, autonomie 18 mois.",
    ),
    (
        "RES-0001",
        "Routeur Wi-Fi 6 double bande",
        "routeurs",
        "TP-Link",
        "30000",
        "45000",
        "Routeur Wi-Fi 6 AX1800, quatre antennes, contrôle parental.",
    ),
    (
        "RES-0002",
        "Switch 8 ports Gigabit",
        "switchs",
        "TP-Link",
        "14000",
        "22000",
        "Switch non administrable, 8 ports 10/100/1000 Mbit/s, boîtier métal.",
    ),
    (
        "RES-0003",
        "Point d'accès Wi-Fi extérieur",
        "wi-fi",
        "Ubiquiti",
        "70000",
        "98000",
        "Point d'accès étanche pour couvrir une cour, un entrepôt ou un champ.",
    ),
    (
        "BUR-0001",
        "Imprimante laser monochrome",
        "imprimantes",
        "HP",
        "85000",
        "115000",
        "Impression recto verso automatique, Wi-Fi, 30 pages par minute.",
    ),
    (
        "BUR-0002",
        "Onduleur 1500 VA",
        "onduleurs",
        "APC",
        "62000",
        "89000",
        "Protège ordinateurs et box internet des coupures et surtensions.",
    ),
    (
        "AGR-0001",
        "Kit d'irrigation goutte-à-goutte 500 m²",
        "irrigation",
        None,
        "40000",
        "58000",
        "Tuyaux, goutteurs et filtre pour une parcelle maraîchère de 500 m².",
    ),
    (
        "AGR-0002",
        "Capteur d'humidité du sol connecté",
        "capteurs",
        None,
        "18000",
        "27000",
        "Mesure l'humidité du sol et l'envoie sur le téléphone par Wi-Fi.",
    ),
]


def main() -> None:
    if get_settings().environnement == "production":
        raise SystemExit("Données de démonstration interdites en production.")
    ajoutes = 0
    with SessionLocal() as db:
        categories = {c.slug: c.id for c in db.scalars(select(Categorie))}
        for ref, nom, categorie, marque, achat, vente, description in PRODUITS:
            if db.scalar(select(Produit.id).where(Produit.reference == ref)):
                continue
            db.add(
                Produit(
                    reference=ref,
                    nom=nom,
                    slug=slugifier(nom),
                    categorie_id=categories[categorie],
                    marque=marque,
                    prix_achat_ref=Decimal(achat),
                    prix_vente_ht=Decimal(vente),
                    description=description,
                    publie=True,
                )
            )
            ajoutes += 1
        zones = 0
        for nom, frais, seuil, delai in ZONES:
            if db.scalar(select(ZoneLivraison.id).where(ZoneLivraison.nom == nom)):
                continue
            db.add(
                ZoneLivraison(
                    nom=nom,
                    frais=Decimal(frais),
                    seuil_gratuite=Decimal(seuil) if seuil else None,
                    delai_jours=delai,
                )
            )
            zones += 1
        db.flush()
        # Script de développement : il peut franchir la frontière des modules
        # (l'application, elle, ne le fait jamais : erp dépend du catalogue, pas l'inverse)
        from app.modules.erp import donnees_demo as erp_demo

        stocks, fournisseur = erp_demo.ajouter(db)
        db.commit()
    print(f"{ajoutes} produit(s) et {zones} zone(s) de démonstration ajouté(s).")
    print(
        f"Stock initial saisi pour {stocks} produit(s)"
        + (", fournisseur d'exemple créé." if fournisseur else ".")
    )


if __name__ == "__main__":
    main()
