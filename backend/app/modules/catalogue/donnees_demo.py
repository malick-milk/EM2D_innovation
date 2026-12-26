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
from app.modules.catalogue.models import Categorie, FichePortable, Produit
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
        "INF-0004",
        'Ordinateur portable 14" Ryzen 5 8 Go reconditionné',
        "ordinateurs-portables",
        "HP",
        "160000",
        "210000",
        "Reconditionné et testé par nos techniciens : batterie contrôlée, SSD 256 Go neuf.",
    ),
    (
        "INF-0005",
        'MacBook Air 13" puce M2 8 Go',
        "ordinateurs-portables",
        "Apple",
        "610000",
        "720000",
        "Puce Apple M2, 8 Go de mémoire, SSD 256 Go, 1,2 kg et jusqu'à 15 h d'autonomie.",
    ),
    (
        "INF-0006",
        'Ordinateur portable gaming 16" RTX 4060 16 Go',
        "ordinateurs-portables",
        "ASUS",
        "820000",
        "980000",
        "Core i7, carte graphique RTX 4060, écran 165 Hz, SSD 1 To.",
    ),
    (
        "INF-0007",
        'MacBook Pro 14" M1 Pro 16 Go reconditionné',
        "ordinateurs-portables",
        "Apple",
        "700000",
        "850000",
        "Reconditionné par nos techniciens : écran Liquid Retina, 16 Go, SSD 512 Go.",
    ),
    (
        "INF-0008",
        'Ordinateur portable 15,6" Core i7 32 Go',
        "ordinateurs-portables",
        "Dell",
        "960000",
        "1150000",
        "Station de travail mobile : Core i7, 32 Go de mémoire, SSD 1 To, écran 4K.",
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


# D-039 : fiches du guide « Votre portable »
# référence -> (état, système, usages, poids en kg, autonomie en heures)
FICHES = {
    "INF-0001": ("neuf", "pc", ["maison", "bureau"], "1.7", 7),
    "INF-0004": ("reconditionne", "pc", ["maison", "bureau"], "1.5", 6),
    "INF-0005": ("neuf", "mac", ["maison", "bureau", "creation"], "1.2", 15),
    "INF-0006": ("neuf", "pc", ["gaming", "creation", "donnees"], "2.4", 5),
    "INF-0007": ("reconditionne", "mac", ["bureau", "creation", "donnees"], "1.6", 14),
    "INF-0008": ("neuf", "pc", ["bureau", "creation", "donnees"], "1.9", 8),
}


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
        fiches = 0
        for ref, (etat, systeme, usages, poids, autonomie) in FICHES.items():
            produit = db.scalar(select(Produit).where(Produit.reference == ref))
            if produit is None or produit.fiche_portable is not None:
                continue
            produit.fiche_portable = FichePortable(
                etat=etat,
                systeme=systeme,
                usages=usages,
                poids_kg=Decimal(poids),
                autonomie_h=autonomie,
            )
            fiches += 1
        db.flush()
        # Script de développement : il peut franchir la frontière des modules
        # (l'application, elle, ne le fait jamais : erp dépend du catalogue, pas l'inverse)
        from app.modules.erp import donnees_demo as erp_demo

        stocks, fournisseur = erp_demo.ajouter(db)
        db.commit()
    print(f"{ajoutes} produit(s) et {zones} zone(s) de démonstration ajouté(s).")
    print(f"{fiches} fiche(s) d'ordinateur portable ajoutée(s) (guide « Votre portable »).")
    print(
        f"Stock initial saisi pour {stocks} produit(s)"
        + (", fournisseur d'exemple créé." if fournisseur else ".")
    )


if __name__ == "__main__":
    main()
