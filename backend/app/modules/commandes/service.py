"""Règles métier du panier et des commandes (ECO-05 à ECO-09).

Trois principes :
1. Le serveur recalcule TOUT : le panier n'apporte que des ids et des quantités.
2. La commande COPIE le prix, le coût et le nom du produit dans ses lignes : si le
   catalogue change demain, la commande d'hier reste exacte (marge, facture).
3. Chaque changement de statut est un fait annoncé sur le bus d'événements :
   l'ERP y réagira (stock à l'étape 4, facture à la livraison à l'étape 3).
"""

from collections import OrderedDict
from datetime import UTC, datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.audit import journaliser
from app.core.events import publier
from app.core.sequences import prochain_numero
from app.modules.auth.models import Utilisateur
from app.modules.catalogue import service as catalogue
from app.modules.clients import service as clients
from app.modules.commandes.models import Commande, LigneCommande, ZoneLivraison
from app.modules.commandes.schemas import (
    Calcul,
    CommandeAdmin,
    CommandeCreation,
    CommandeDetail,
    CommandeInterne,
    CommandeResume,
    LigneCalculee,
    LigneLecture,
    LignePanier,
    PaiementLecture,
    Suivi,
    ZoneCreation,
    ZoneLecture,
    ZoneModification,
)

CENTIME = Decimal("0.01")
ZERO = Decimal("0")


def montant_paye(commande: Commande) -> Decimal:
    """Somme des encaissements réussis (un paiement remboursé ne compte plus)."""
    return sum((p.montant for p in commande.paiements if p.statut == "reussi"), ZERO)


# Machine à états : depuis chaque statut, les statuts autorisés ensuite.
# Une commande livrée ou annulée est terminée (un retour passera par un avoir, étape 3).
TRANSITIONS: dict[str, tuple[str, ...]] = {
    "en_attente": ("confirmee", "annulee"),
    "confirmee": ("preparee", "annulee"),
    "preparee": ("expediee", "annulee"),
    "expediee": ("livree",),
    "livree": (),
    "annulee": (),
}


class ErreurCommande(Exception):
    """Erreur métier, avec un message destiné au client."""


def arrondir(montant: Decimal) -> Decimal:
    return montant.quantize(CENTIME, rounding=ROUND_HALF_UP)


# --- Zones -------------------------------------------------------------------------


def lister_zones(db: Session, actives_seulement: bool = True) -> list[ZoneLivraison]:
    requete = select(ZoneLivraison).order_by(ZoneLivraison.frais, ZoneLivraison.nom)
    if actives_seulement:
        requete = requete.where(ZoneLivraison.actif)
    return list(db.scalars(requete))


def frais_de_livraison(zone: ZoneLivraison, sous_total_ttc: Decimal) -> Decimal:
    """Frais de la zone, offerts au-delà du seuil de gratuité s'il y en a un."""
    if zone.seuil_gratuite is not None and sous_total_ttc >= zone.seuil_gratuite:
        return ZERO
    return zone.frais


def creer_zone(db: Session, donnees: ZoneCreation, auteur_id: int) -> ZoneLivraison:
    zone = ZoneLivraison(**donnees.model_dump())
    db.add(zone)
    db.flush()
    journaliser(
        db,
        action="zone_livraison.creee",
        entite="zones_livraison",
        entite_id=zone.id,
        apres=ZoneLecture.model_validate(zone).model_dump(mode="json"),
        utilisateur_id=auteur_id,
    )
    db.commit()
    return zone


def modifier_zone(
    db: Session, zone: ZoneLivraison, donnees: ZoneModification, auteur_id: int
) -> ZoneLivraison:
    avant = ZoneLecture.model_validate(zone).model_dump(mode="json")
    changements = donnees.model_dump(exclude_unset=True, exclude={"supprimer_seuil"})
    for champ, valeur in changements.items():
        if valeur is not None:
            setattr(zone, champ, valeur)
    if donnees.supprimer_seuil:
        zone.seuil_gratuite = None
    apres = ZoneLecture.model_validate(zone).model_dump(mode="json")
    if avant != apres:
        journaliser(
            db,
            action="zone_livraison.modifiee",
            entite="zones_livraison",
            entite_id=zone.id,
            avant=avant,
            apres=apres,
            utilisateur_id=auteur_id,
        )
    db.commit()
    return zone


# --- Panier ------------------------------------------------------------------------


def regrouper(lignes: list[LignePanier]) -> "OrderedDict[int, int]":
    """Deux lignes du même produit n'en font qu'une (quantités additionnées, plafonnées)."""
    quantites: OrderedDict[int, int] = OrderedDict()
    for ligne in lignes:
        quantites[ligne.produit_id] = min(99, quantites.get(ligne.produit_id, 0) + ligne.quantite)
    return quantites


def calculer(db: Session, lignes: list[LignePanier], zone_id: int | None) -> Calcul:
    """Prix, totaux et frais de livraison du panier, à partir du catalogue ACTUEL."""
    quantites = regrouper(lignes)
    produits = catalogue.produits_vendables(db, list(quantites))
    calculees: list[LigneCalculee] = []
    for produit_id, quantite in quantites.items():
        produit = produits.get(produit_id)
        if produit is None:
            continue
        total_ht = arrondir(produit.prix_vente_ht * quantite)
        total_tva = arrondir(total_ht * produit.taux_tva / 100)
        resume = catalogue.resume(produit)
        calculees.append(
            LigneCalculee(
                produit_id=produit.id,
                reference=produit.reference,
                nom=produit.nom,
                slug=produit.slug,
                image=resume.image,
                quantite=quantite,
                prix_unitaire_ht=produit.prix_vente_ht,
                taux_tva=produit.taux_tva,
                prix_unitaire_ttc=resume.prix_ttc,
                total_ht=total_ht,
                total_tva=total_tva,
                total_ttc=total_ht + total_tva,
                quantite_max=produit.stock_actuel if quantite > produit.stock_actuel else None,
            )
        )
    sous_total_ht = sum((ligne.total_ht for ligne in calculees), ZERO)
    total_tva = sum((ligne.total_tva for ligne in calculees), ZERO)
    sous_total_ttc = sous_total_ht + total_tva

    zone = db.get(ZoneLivraison, zone_id) if zone_id else None
    if zone is not None and not zone.actif:
        zone = None
    frais = frais_de_livraison(zone, sous_total_ttc) if zone and calculees else None
    return Calcul(
        lignes=calculees,
        retires=[pid for pid in quantites if pid not in produits],
        stock_insuffisant=[
            ligne.produit_id for ligne in calculees if ligne.quantite_max is not None
        ],
        nombre_articles=sum(ligne.quantite for ligne in calculees),
        sous_total_ht=sous_total_ht,
        total_tva=total_tva,
        sous_total_ttc=sous_total_ttc,
        zone=ZoneLecture.model_validate(zone) if zone else None,
        frais_livraison=frais,
        total_ttc=sous_total_ttc + (frais or ZERO),
    )


# --- Commande ----------------------------------------------------------------------


def creer_commande(
    db: Session, donnees: CommandeCreation, utilisateur: Utilisateur | None
) -> Commande:
    calcul = calculer(db, donnees.lignes, donnees.zone_id)
    if calcul.retires:
        raise ErreurCommande(
            "Certains produits de votre panier ne sont plus en vente. "
            "Vérifiez votre panier avant de commander."
        )
    if calcul.zone is None:
        raise ErreurCommande("Choisissez une zone de livraison.")
    # Étape 4 (D-022) : on ne commande pas ce qui n'est pas en stock. Ce contrôle est
    # un premier filtre ; la vraie sortie de stock, verrouillée, a lieu à la
    # confirmation (abonné erp à commande.confirmee).
    if calcul.stock_insuffisant:
        manques = ", ".join(
            f"{ligne.nom} ({ligne.quantite_max} disponible{'s' if ligne.quantite_max > 1 else ''})"
            for ligne in calcul.lignes
            if ligne.quantite_max is not None
        )
        raise ErreurCommande(f"Stock insuffisant : {manques}. Ajustez votre panier.")

    coordonnees = donnees.coordonnees
    if utilisateur is not None and utilisateur.client_id is not None:
        # Client connecté : sa propre fiche, que l'on peut compléter
        client = clients.trouver_par_id(db, utilisateur.client_id)
        clients.completer(db, client, coordonnees)
    else:
        # Sans compte (ou compte interne) : fiche retrouvée par e-mail/téléphone, ou créée
        client = clients.trouver_ou_creer(db, coordonnees)

    produits = catalogue.produits_vendables(db, [ligne.produit_id for ligne in calcul.lignes])
    commande = Commande(
        numero=prochain_numero(db, "commande"),
        client_id=client.id,
        passee_par_id=utilisateur.id if utilisateur else None,
        canal="site",
        sous_total_ht=calcul.sous_total_ht,
        total_tva=calcul.total_tva,
        frais_livraison=calcul.frais_livraison or ZERO,
        total_ttc=calcul.total_ttc,
        zone_livraison_id=calcul.zone.id,
        nom_livraison=coordonnees.nom,
        telephone_livraison=coordonnees.telephone,
        adresse_livraison=f"{coordonnees.adresse}, {coordonnees.ville}",
        notes=donnees.notes or None,
        lignes=[
            LigneCommande(
                produit_id=ligne.produit_id,
                libelle=ligne.nom,
                quantite=Decimal(ligne.quantite),
                prix_unitaire_ht=ligne.prix_unitaire_ht,
                cout_unitaire=produits[ligne.produit_id].prix_achat_ref,
                taux_tva=ligne.taux_tva,
                total_ht=ligne.total_ht,
            )
            for ligne in calcul.lignes
        ],
    )
    db.add(commande)
    db.flush()
    journaliser(
        db,
        action="commande.creee",
        entite="commandes",
        entite_id=commande.id,
        apres={"numero": commande.numero, "total_ttc": str(commande.total_ttc)},
        utilisateur_id=utilisateur.id if utilisateur else None,
        acteur="humain",
    )
    publier("commande.creee", {"commande_id": commande.id})
    db.commit()
    return commande


def creer_commande_interne(db: Session, donnees: CommandeInterne, auteur_id: int) -> Commande:
    """ERP-04 : même calcul et mêmes règles que le site ; seul le canal change."""
    calcul = calculer(db, donnees.lignes, donnees.zone_id)
    if calcul.retires:
        raise ErreurCommande("Un produit choisi n'est plus en vente.")
    if donnees.zone_id is not None and calcul.zone is None:
        raise ErreurCommande("Zone de livraison inconnue ou inactive.")
    if calcul.stock_insuffisant:
        manques = ", ".join(
            f"{ligne.nom} ({ligne.quantite_max} en stock)"
            for ligne in calcul.lignes
            if ligne.quantite_max is not None
        )
        raise ErreurCommande(f"Stock insuffisant : {manques}.")

    if donnees.client_id is not None:
        try:
            client = clients.trouver_par_id(db, donnees.client_id)
        except LookupError:
            raise ErreurCommande("Fiche client introuvable.") from None
        nom, telephone = client.raison_sociale or client.nom, client.telephone
        adresse = ", ".join(p for p in (client.adresse, client.ville) if p) or None
    else:
        coord = donnees.coordonnees
        client = clients.trouver_ou_creer(db, coord)
        nom, telephone = coord.nom, coord.telephone
        adresse = ", ".join(p for p in (coord.adresse, coord.ville) if p) or None
    if not telephone:
        raise ErreurCommande("Ajoutez un téléphone à la fiche client (contact de livraison).")
    if calcul.zone is not None and not adresse:
        raise ErreurCommande("Indiquez l'adresse de livraison.")

    produits = catalogue.produits_vendables(db, [ligne.produit_id for ligne in calcul.lignes])
    commande = Commande(
        numero=prochain_numero(db, "commande"),
        client_id=client.id,
        canal="interne",
        sous_total_ht=calcul.sous_total_ht,
        total_tva=calcul.total_tva,
        frais_livraison=calcul.frais_livraison or ZERO,
        total_ttc=calcul.total_ttc,
        zone_livraison_id=calcul.zone.id if calcul.zone else None,
        nom_livraison=nom,
        telephone_livraison=telephone,
        adresse_livraison=adresse if calcul.zone else "Retrait au magasin",
        notes=donnees.notes or None,
        lignes=[
            LigneCommande(
                produit_id=ligne.produit_id,
                libelle=ligne.nom,
                quantite=Decimal(ligne.quantite),
                prix_unitaire_ht=ligne.prix_unitaire_ht,
                cout_unitaire=produits[ligne.produit_id].prix_achat_ref,
                taux_tva=ligne.taux_tva,
                total_ht=ligne.total_ht,
            )
            for ligne in calcul.lignes
        ],
    )
    db.add(commande)
    db.flush()
    journaliser(
        db,
        action="commande.creee",
        entite="commandes",
        entite_id=commande.id,
        apres={"numero": commande.numero, "canal": "interne", "total_ttc": str(commande.total_ttc)},
        utilisateur_id=auteur_id,
        acteur="humain",
    )
    publier("commande.creee", {"commande_id": commande.id})
    if donnees.remise_immediate:
        # Tout ou rien : si le stock manque à la confirmation, la vente entière est annulée
        for statut in ("confirmee", "preparee", "expediee", "livree"):
            changer_statut(db, commande, statut, auteur_id, valider=False)
    db.commit()
    return commande


def enregistrer_commande_interne(
    db: Session,
    *,
    client_id: int,
    lignes: list[LigneCommande],
    zone_id: int | None,
    nom: str,
    telephone: str,
    adresse: str | None,
    auteur_id: int,
    devis_id: int | None = None,
    notes: str | None = None,
) -> Commande:
    """Commande interne à partir de lignes DÉJÀ chiffrées (étape 5 : devis accepté).

    Le prix vient du devis signé par le client, pas du catalogue du jour : c'est ce
    qui a été promis. Les totaux, eux, sont toujours recalculés ici. N'enregistre pas
    (flush) : l'appelant valide la transaction avec le reste (statut du devis).
    """
    zone = db.get(ZoneLivraison, zone_id) if zone_id else None
    if zone_id is not None and (zone is None or not zone.actif):
        raise ErreurCommande("Zone de livraison inconnue ou inactive.")
    if zone is not None and not adresse:
        raise ErreurCommande("Indiquez l'adresse de livraison.")
    if not telephone:
        raise ErreurCommande("Ajoutez un téléphone à la fiche client (contact de livraison).")
    sous_total_ht = sum((ligne.total_ht for ligne in lignes), ZERO)
    total_tva = sum((arrondir(ligne.total_ht * ligne.taux_tva / 100) for ligne in lignes), ZERO)
    frais = frais_de_livraison(zone, sous_total_ht + total_tva) if zone else ZERO
    commande = Commande(
        numero=prochain_numero(db, "commande"),
        client_id=client_id,
        canal="interne",
        sous_total_ht=sous_total_ht,
        total_tva=total_tva,
        frais_livraison=frais,
        total_ttc=sous_total_ht + total_tva + frais,
        zone_livraison_id=zone.id if zone else None,
        nom_livraison=nom,
        telephone_livraison=telephone,
        adresse_livraison=adresse if zone else "Retrait au magasin",
        devis_id=devis_id,
        notes=notes,
        lignes=lignes,
    )
    db.add(commande)
    db.flush()
    journaliser(
        db,
        action="commande.creee",
        entite="commandes",
        entite_id=commande.id,
        apres={
            "numero": commande.numero,
            "canal": "interne",
            "devis_id": devis_id,
            "total_ttc": str(commande.total_ttc),
        },
        utilisateur_id=auteur_id,
    )
    publier("commande.creee", {"commande_id": commande.id})
    return commande


def changer_statut(
    db: Session, commande: Commande, statut: str, auteur_id: int | None, *, valider: bool = True
) -> Commande:
    """`valider=False` : l'appelant enchaîne plusieurs changements dans une transaction."""
    if statut not in TRANSITIONS[commande.statut]:
        raise ErreurCommande(
            f"Impossible de passer une commande « {commande.statut} » à « {statut} »."
        )
    avant = commande.statut
    commande.statut = statut
    if statut == "confirmee":
        commande.confirmee_le = datetime.now(UTC)
    elif statut == "livree":
        commande.livree_le = datetime.now(UTC)  # départ de l'âge d'une créance (étape 5)
    journaliser(
        db,
        action="commande.statut_modifie",
        entite="commandes",
        entite_id=commande.id,
        avant={"statut": avant},
        apres={"statut": statut},
        utilisateur_id=auteur_id,
    )
    # commande.livree -> facture (module erp, D-015) ; commande.confirmee -> sortie de
    # stock et commande.annulee -> retour en stock (étape 4). Le module commandes ne
    # sait pas qui écoute : il annonce, c'est tout.
    # La session `db` voyage avec l'événement : un abonné (stock, facture) écrit dans
    # la MÊME transaction. S'il échoue, le changement de statut est annulé avec lui
    # (D-004) : rollback, puis l'erreur remonte (stock insuffisant -> 409).
    try:
        publier(
            f"commande.{statut}", {"commande_id": commande.id, "auteur_id": auteur_id, "db": db}
        )
    except Exception:
        db.rollback()
        raise
    if valider:
        db.commit()
    return commande


# --- Lecture -----------------------------------------------------------------------


def _nombre_articles(commande: Commande) -> int:
    return int(sum((ligne.quantite for ligne in commande.lignes), ZERO))


def _nom_client(commande: Commande) -> str:
    return commande.client.raison_sociale or commande.client.nom


def resume(commande: Commande) -> CommandeResume:
    return CommandeResume(
        id=commande.id,
        numero=commande.numero,
        statut=commande.statut,
        statut_paiement=commande.statut_paiement,
        client_id=commande.client_id,
        client_nom=_nom_client(commande),
        nombre_articles=_nombre_articles(commande),
        total_ttc=commande.total_ttc,
        cree_le=commande.cree_le,
    )


def _lignes(commande: Commande) -> list[LigneLecture]:
    return [LigneLecture.model_validate(ligne) for ligne in commande.lignes]


def detail(commande: Commande) -> CommandeDetail:
    zone = commande.zone_livraison
    return CommandeDetail(
        **resume(commande).model_dump(),
        jeton_suivi=commande.jeton_suivi,
        canal=commande.canal,
        lignes=_lignes(commande),
        sous_total_ht=commande.sous_total_ht,
        total_tva=commande.total_tva,
        frais_livraison=commande.frais_livraison,
        zone_livraison=zone.nom if zone else None,
        delai_jours=zone.delai_jours if zone else None,
        nom_livraison=commande.nom_livraison,
        telephone_livraison=commande.telephone_livraison,
        adresse_livraison=commande.adresse_livraison,
        notes=commande.notes,
        confirmee_le=commande.confirmee_le,
        statuts_suivants=list(TRANSITIONS[commande.statut]),
        montant_paye=montant_paye(commande),
        reste_a_payer=max(commande.total_ttc - montant_paye(commande), ZERO),
    )


def admin(commande: Commande) -> CommandeAdmin:
    couts = [ligne.cout_unitaire for ligne in commande.lignes]
    marge = (
        None
        if any(cout is None for cout in couts)
        else sum(
            (ligne.total_ht - ligne.cout_unitaire * ligne.quantite for ligne in commande.lignes),
            ZERO,
        )
    )
    return CommandeAdmin(
        **detail(commande).model_dump(),
        client_email=commande.client.email,
        client_telephone=commande.client.telephone,
        marge_ht=marge,
        paiements=[PaiementLecture.model_validate(p) for p in commande.paiements],
    )


def suivi(commande: Commande) -> Suivi:
    zone = commande.zone_livraison
    return Suivi(
        numero=commande.numero,
        statut=commande.statut,
        cree_le=commande.cree_le,
        confirmee_le=commande.confirmee_le,
        lignes=_lignes(commande),
        sous_total_ht=commande.sous_total_ht,
        total_tva=commande.total_tva,
        frais_livraison=commande.frais_livraison,
        total_ttc=commande.total_ttc,
        zone_livraison=zone.nom if zone else None,
        delai_jours=zone.delai_jours if zone else None,
    )


def commande_du_compte(db: Session, numero: str, utilisateur_id: int) -> Commande | None:
    return db.scalar(
        select(Commande).where(Commande.numero == numero, Commande.passee_par_id == utilisateur_id)
    )


def par_jeton(db: Session, jeton) -> Commande | None:
    return db.scalar(select(Commande).where(Commande.jeton_suivi == jeton))


def lister(
    db: Session,
    *,
    statut: str | None = None,
    client_id: int | None = None,
    passee_par_id: int | None = None,
    numero: str | None = None,
    page: int = 1,
    taille: int = 20,
) -> tuple[list[Commande], int]:
    requete = select(Commande)
    if statut:
        requete = requete.where(Commande.statut == statut)
    if client_id:
        requete = requete.where(Commande.client_id == client_id)
    if passee_par_id:
        requete = requete.where(Commande.passee_par_id == passee_par_id)
    if numero:
        requete = requete.where(Commande.numero.ilike(f"%{numero.strip()}%"))
    total = db.scalar(select(func.count()).select_from(requete.subquery())) or 0
    commandes = db.scalars(
        requete.order_by(Commande.cree_le.desc(), Commande.id.desc())
        .offset((page - 1) * taille)
        .limit(taille)
    )
    return list(commandes.unique()), total


def nombres_par_client(db: Session, client_ids: list[int]) -> dict[int, int]:
    if not client_ids:
        return {}
    lignes = db.execute(
        select(Commande.client_id, func.count())
        .where(Commande.client_id.in_(client_ids))
        .group_by(Commande.client_id)
    )
    return {client_id: nombre for client_id, nombre in lignes}


def compter_par_statut(db: Session) -> dict[str, int]:
    lignes = db.execute(select(Commande.statut, func.count()).group_by(Commande.statut))
    return {statut: nombre for statut, nombre in lignes}
