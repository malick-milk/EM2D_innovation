"""Trafic SIMULÉ pour développer le tableau de bord Audience (développement uniquement).

    docker compose exec backend python -m app.modules.audience.donnees_demo
    docker compose exec backend python -m app.modules.audience.donnees_demo --effacer

Ces chiffres sont inventés (tirages aléatoires reproductibles) : ils servent à voir
le tableau de bord rempli, jamais à prendre une décision. Interdit en production.
"""

import random
import secrets
import sys
from datetime import datetime, time, timedelta

from sqlalchemy import delete, select

from app.core.config import get_settings
from app.core.database import SessionLocal
from app.core.sequences import DAKAR
from app.modules.audience.models import Visite
from app.modules.catalogue import service as catalogue
from app.modules.catalogue.models import Categorie, Produit

JOURS = 60
# (source, référent, poids) : d'où viennent les visites simulées
SOURCES = [
    ("direct", None, 30),
    ("moteur", "google.com", 22),
    ("moteur", "google.sn", 6),
    ("reseau_social", "facebook.com", 14),
    ("reseau_social", "instagram.com", 6),
    ("campagne", "whatsapp", 14),
    ("site", "senegal-annuaire.sn", 4),
]
APPAREILS = [("mobile", 70), ("ordinateur", 25), ("tablette", 5)]
# Affluence : pic en fin de matinée et le soir après le travail
HEURES = [1, 0, 0, 0, 0, 1, 2, 4, 6, 8, 10, 11, 10, 7, 6, 6, 7, 9, 12, 13, 12, 9, 5, 2]
RECHERCHES = ["routeur", "ssd", "imprimante", "onduleur", "switch", "wifi", "souris",
              "tracteur", "panneau solaire", "goutte à goutte", "imprimante 3d"]  # fmt: skip


def tirer(rng: random.Random, choix: list[tuple]) -> tuple:
    return rng.choices(choix, weights=[c[-1] for c in choix])[0]


def simuler_visite(rng, jour, produits, rayons, resultats) -> list[Visite]:
    """Le parcours d'UN visiteur ce jour-là : entrée, pages vues, peut-être un achat."""
    lignes: list[Visite] = []
    visiteur = secrets.token_hex(8)
    source, referent, _poids = tirer(rng, SOURCES)
    appareil = tirer(rng, APPAREILS)[0]
    heure = rng.choices(range(24), weights=HEURES)[0]
    instant = datetime.combine(jour, time(heure, rng.randrange(60)), DAKAR)
    campagne = "promo-fin-annee" if source == "campagne" else None

    def ajouter(evenement="vue", minutes=0, **champs):
        champs = {"source": "interne", "referent": None, **champs}
        lignes.append(
            Visite(
                evenement=evenement,
                visiteur=visiteur,
                appareil=appareil,
                cree_le=instant + timedelta(minutes=minutes),
                **champs,
            )
        )

    entree = rng.choice(["/", "/", "/boutique", "produit"])
    origine = {"source": source, "referent": referent, "campagne": campagne}
    if entree == "produit":
        p = rng.choice(produits)
        ajouter(chemin=f"/produits/{p.slug}", type_page="produit", produit_id=p.id, **origine)
    else:
        genre = "accueil" if entree == "/" else "liste"
        ajouter(chemin=entree, type_page=genre, **origine)
    if rng.random() < 0.38:  # rebond : une seule page
        return lignes
    if rng.random() < 0.3:
        terme = rng.choice(RECHERCHES)
        ajouter(
            minutes=1,
            chemin="/boutique",
            type_page="liste",
            recherche=terme,
            resultats=resultats[terme],
        )
    else:
        ajouter(minutes=1, chemin="/boutique", type_page="liste", categorie=rng.choice(rayons))
    vus = rng.sample(produits, k=min(len(produits), rng.randint(1, 3)))
    for i, vu in enumerate(vus):
        ajouter(minutes=2 + i, chemin=f"/produits/{vu.slug}", type_page="produit", produit_id=vu.id)
    if rng.random() > 0.16:
        return lignes
    dernier = vus[-1]
    ajouter("ajout_panier", 5, chemin=f"/produits/{dernier.slug}", type_page="produit",
            produit_id=dernier.id)  # fmt: skip
    ajouter(minutes=6, chemin="/panier", type_page="panier")
    if rng.random() < 0.6:
        ajouter(minutes=7, chemin="/commande", type_page="commande")
        if rng.random() < 0.65:
            ajouter("commande", 10, chemin="/commande", type_page="commande")
            ajouter(minutes=10, chemin="/suivi", type_page="confirmation")
    return lignes


def main() -> None:
    if get_settings().environnement == "production":
        raise SystemExit("Données de démonstration interdites en production.")
    rng = random.Random(2026)  # même graine : mêmes chiffres à chaque lancement
    with SessionLocal() as db:
        if "--effacer" in sys.argv:
            db.execute(delete(Visite))
            db.commit()
            print("Visites effacées.")
            return
        produits = list(db.scalars(select(Produit).where(Produit.publie, Produit.actif)))
        rayons = list(db.scalars(select(Categorie.slug).where(Categorie.parent_id.is_(None))))
        if not produits:
            raise SystemExit("Lancez d'abord les données de démonstration du catalogue.")
        resultats = {t: catalogue.rechercher_produits(db, texte=t, taille=1)[1] for t in RECHERCHES}
        aujourd_hui = datetime.now(DAKAR).date()
        lignes: list[Visite] = []
        for ecart in range(JOURS, -1, -1):
            jour = aujourd_hui - timedelta(days=ecart)
            # tendance en hausse, creux le dimanche, bruit
            base = 25 + (JOURS - ecart) * 0.5
            nombre = max(3, int(rng.gauss(base * (0.6 if jour.weekday() == 6 else 1), base * 0.15)))
            for _ in range(nombre):
                lignes += simuler_visite(rng, jour, produits, rayons, resultats)
        maintenant = datetime.now(DAKAR)
        lignes = [v for v in lignes if v.cree_le <= maintenant]  # rien « plus tard aujourd'hui »
        db.add_all(lignes)
        db.commit()
    print(f"{len(lignes)} événements SIMULÉS ajoutés sur {JOURS + 1} jours.")


if __name__ == "__main__":
    main()
