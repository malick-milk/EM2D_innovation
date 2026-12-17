"""Devis (ECO-09) : une proposition chiffrée qui peut devenir une commande.

Cycle :

    brouillon --envoyer--> envoye --accepter--> accepte  (une commande est créée)
        |                    |
        +------refuser-------+--refuser--> refuse
    « expire » : un devis non accepté dont la date de validité est passée (calculé).

Règles (D-025) :
- seul un brouillon se modifie ; ce qui a été envoyé au client ne change plus ;
- le prix d'une ligne est celui du catalogue au moment de la saisie, ou un prix
  négocié, avec une remise éventuelle. À l'acceptation, la commande reprend CES prix :
  c'est ce que le client a accepté, même si le catalogue a changé depuis ;
- un devis ne réserve pas de stock. La commande créée est « en attente » : le stock
  sort à sa confirmation, comme toute commande (D-022).
"""

from datetime import date, datetime, timedelta
from decimal import Decimal

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.sequences import DAKAR, prochain_numero
from app.modules.catalogue import service as catalogue
from app.modules.clients import service as clients
from app.modules.clients.models import Client
from app.modules.commandes import service as commandes
from app.modules.commandes.models import Commande, LigneCommande
from app.modules.erp.models import Devis, LigneDevis
from app.modules.erp.schemas_gestion import (
    Acceptation,
    DevisDetail,
    DevisEcriture,
    DevisResume,
    LigneDevisLecture,
)

VALIDITE_PAR_DEFAUT = timedelta(days=30)
ZERO = Decimal("0")


class ErreurDevis(Exception):
    """Erreur métier, avec un message destiné à l'équipe."""


def aujourd_hui() -> date:
    return datetime.now(DAKAR).date()


def total_ligne(prix: Decimal, quantite: int, remise_pct: Decimal) -> Decimal:
    """Prix × quantité, moins la remise, arrondi au franc près (au centime en base)."""
    return commandes.arrondir(prix * quantite * (100 - remise_pct) / 100)


# --- Écriture --------------------------------------------------------------------------


def _remplir(db: Session, devis: Devis, donnees: DevisEcriture) -> None:
    """Lignes et totaux recalculés à partir du catalogue ACTUEL et des prix saisis."""
    ids = [ligne.produit_id for ligne in donnees.lignes]
    produits = catalogue.produits_actifs(db, ids)
    inconnus = [pid for pid in ids if pid not in produits]
    if inconnus:
        raise ErreurDevis("Un produit choisi n'existe pas ou est archivé.")

    devis.lignes.clear()
    db.flush()  # supprime les anciennes lignes avant d'insérer (contrainte unique)
    for saisie in donnees.lignes:
        produit = produits[saisie.produit_id]
        prix = (
            saisie.prix_unitaire_ht
            if saisie.prix_unitaire_ht is not None
            else produit.prix_vente_ht
        )
        devis.lignes.append(
            LigneDevis(
                produit_id=produit.id,
                libelle=produit.nom,
                quantite=Decimal(saisie.quantite),
                prix_unitaire_ht=prix,
                remise_pct=saisie.remise_pct,
                taux_tva=produit.taux_tva,
                total_ht=total_ligne(prix, saisie.quantite, saisie.remise_pct),
            )
        )
    devis.sous_total_ht = sum((ligne.total_ht for ligne in devis.lignes), ZERO)
    # Même calcul de TVA que les commandes : ligne par ligne, arrondie
    devis.total_tva = sum(
        (commandes.arrondir(ligne.total_ht * ligne.taux_tva / 100) for ligne in devis.lignes),
        ZERO,
    )
    devis.total_ttc = devis.sous_total_ht + devis.total_tva
    devis.valide_jusqu_au = donnees.valide_jusqu_au or aujourd_hui() + VALIDITE_PAR_DEFAUT
    if devis.valide_jusqu_au < aujourd_hui():
        raise ErreurDevis("La date de validité est déjà passée.")
    devis.notes = donnees.notes or None


def _client_id(db: Session, donnees: DevisEcriture) -> int:
    if donnees.client_id is not None:
        try:
            return clients.trouver_par_id(db, donnees.client_id).id
        except LookupError:
            raise ErreurDevis("Fiche client introuvable.") from None
    return clients.trouver_ou_creer(db, donnees.coordonnees).id


def creer(db: Session, donnees: DevisEcriture, auteur_id: int) -> Devis:
    devis = Devis(
        numero=prochain_numero(db, "devis"),
        client_id=_client_id(db, donnees),
        commercial_id=auteur_id,
        valide_jusqu_au=aujourd_hui(),
    )
    db.add(devis)
    _remplir(db, devis, donnees)
    db.flush()
    journaliser(
        db,
        action="devis.cree",
        entite="devis",
        entite_id=devis.id,
        apres={"numero": devis.numero, "total_ttc": str(devis.total_ttc)},
        utilisateur_id=auteur_id,
    )
    return devis


def modifier(db: Session, devis: Devis, donnees: DevisEcriture, auteur_id: int) -> Devis:
    if devis.statut != "brouillon":
        raise ErreurDevis("Seul un brouillon se modifie : ce devis a déjà été envoyé.")
    avant = {"total_ttc": str(devis.total_ttc)}
    devis.client_id = _client_id(db, donnees)
    _remplir(db, devis, donnees)
    journaliser(
        db,
        action="devis.modifie",
        entite="devis",
        entite_id=devis.id,
        avant=avant,
        apres={"total_ttc": str(devis.total_ttc)},
        utilisateur_id=auteur_id,
    )
    return devis


def _changer(db: Session, devis: Devis, statut: str, auteur_id: int, **details) -> None:
    avant = devis.statut
    devis.statut = statut
    journaliser(
        db,
        action=f"devis.{statut}",
        entite="devis",
        entite_id=devis.id,
        avant={"statut": avant},
        apres={"statut": statut, **details},
        utilisateur_id=auteur_id,
    )


def envoyer(db: Session, devis: Devis, auteur_id: int) -> Devis:
    if devis.statut_effectif(aujourd_hui()) != "brouillon":
        raise ErreurDevis("Seul un brouillon encore valable peut être envoyé.")
    _changer(db, devis, "envoye", auteur_id)
    return devis


def refuser(db: Session, devis: Devis, auteur_id: int) -> Devis:
    if devis.statut not in ("brouillon", "envoye"):
        raise ErreurDevis("Ce devis est déjà accepté ou refusé.")
    _changer(db, devis, "refuse", auteur_id)
    return devis


def accepter(db: Session, devis: Devis, donnees: Acceptation, auteur_id: int) -> Commande:
    """Le client a dit oui : le devis devient une commande « en attente »."""
    statut = devis.statut_effectif(aujourd_hui())
    if statut == "expire":
        raise ErreurDevis("Ce devis a expiré : faites-en un nouveau (les prix ont pu changer).")
    if statut != "envoye":
        raise ErreurDevis("Seul un devis envoyé au client peut être accepté.")
    produits = catalogue.produits_actifs(db, [ligne.produit_id for ligne in devis.lignes])
    if len(produits) != len(devis.lignes):
        raise ErreurDevis("Un produit du devis a été archivé depuis : refaites le devis.")

    client = devis.client
    adresse = donnees.adresse or ", ".join(p for p in (client.adresse, client.ville) if p) or None
    try:
        commande = commandes.enregistrer_commande_interne(
            db,
            client_id=client.id,
            lignes=[
                LigneCommande(
                    produit_id=ligne.produit_id,
                    libelle=ligne.libelle,
                    quantite=ligne.quantite,
                    prix_unitaire_ht=ligne.prix_unitaire_ht,
                    # Coût du jour : la marge sera calculée sur ce que coûte vraiment
                    # l'article au moment de la vente
                    cout_unitaire=produits[ligne.produit_id].prix_achat_ref,
                    remise_pct=ligne.remise_pct,
                    taux_tva=ligne.taux_tva,
                    total_ht=ligne.total_ht,
                )
                for ligne in devis.lignes
            ],
            zone_id=donnees.zone_id,
            nom=client.raison_sociale or client.nom,
            telephone=client.telephone,
            adresse=adresse,
            auteur_id=auteur_id,
            devis_id=devis.id,
            notes=f"Issue du devis {devis.numero}",
        )
    except commandes.ErreurCommande as erreur:
        raise ErreurDevis(str(erreur)) from None
    _changer(db, devis, "accepte", auteur_id, commande=commande.numero)
    return commande


# --- Lecture ---------------------------------------------------------------------------


def lister(
    db: Session, statut: str | None = None, q: str | None = None, page: int = 1, taille: int = 20
) -> tuple[list[Devis], int]:
    requete = select(Devis).join(Devis.client)
    jour = aujourd_hui()
    if statut == "expire":
        requete = requete.where(
            Devis.statut.in_(("brouillon", "envoye")), Devis.valide_jusqu_au < jour
        )
    elif statut in ("brouillon", "envoye"):
        requete = requete.where(Devis.statut == statut, Devis.valide_jusqu_au >= jour)
    elif statut:
        requete = requete.where(Devis.statut == statut)
    if q:
        motif = f"%{q.strip()}%"
        requete = requete.where(
            or_(
                Devis.numero.ilike(motif),
                Client.nom.ilike(motif),
                Client.raison_sociale.ilike(motif),
            )
        )
    total = db.scalar(select(func.count()).select_from(requete.subquery()))
    elements = db.scalars(
        requete.order_by(Devis.id.desc()).offset((page - 1) * taille).limit(taille)
    ).unique()
    return list(elements), total or 0


def _commandes(db: Session, ids: list[int]) -> dict[int, Commande]:
    if not ids:
        return {}
    trouvees = db.scalars(select(Commande).where(Commande.devis_id.in_(ids))).unique()
    return {c.devis_id: c for c in trouvees}


def resumes(db: Session, liste: list[Devis]) -> list[DevisResume]:
    jour = aujourd_hui()
    liees = _commandes(db, [d.id for d in liste])
    return [
        DevisResume(
            id=d.id,
            numero=d.numero,
            client_id=d.client_id,
            client_nom=d.client.raison_sociale or d.client.nom,
            statut=d.statut_effectif(jour),
            valide_jusqu_au=d.valide_jusqu_au,
            total_ttc=d.total_ttc,
            cree_le=d.cree_le,
            commande_id=liees[d.id].id if d.id in liees else None,
            commande_numero=liees[d.id].numero if d.id in liees else None,
        )
        for d in liste
    ]


def detail(db: Session, devis: Devis) -> DevisDetail:
    resume = resumes(db, [devis])[0]
    return DevisDetail(
        **resume.model_dump(),
        client_telephone=devis.client.telephone,
        client_email=devis.client.email,
        sous_total_ht=devis.sous_total_ht,
        total_tva=devis.total_tva,
        notes=devis.notes,
        lignes=[LigneDevisLecture.model_validate(ligne) for ligne in devis.lignes],
    )
