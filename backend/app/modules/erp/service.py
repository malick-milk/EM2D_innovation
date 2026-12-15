"""Factures et avoirs (ERP-11, D-015, D-021).

1. Une facture est émise quand la commande est LIVRÉE (abonnement à `commande.livree`).
2. Sans NINEA ni RCCM configurés, rien n'est émis : la commande attend dans la liste
   « à facturer » et part dès que la configuration est complète.
3. Une facture ne se modifie jamais (la base refuse UPDATE et DELETE). Pour annuler,
   on émet un AVOIR : un document de même montant qui référence la facture.
4. Factures et avoirs partagent la même numérotation continue FAC-AAAA-NNNNNN.

Ces fonctions ne font que `flush()` : c'est l'appelant qui valide la transaction.
L'abonné écrit ainsi dans la même transaction que le passage à « livrée ».
"""

from datetime import datetime
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session, aliased

from app.core.audit import journaliser
from app.core.config import get_settings
from app.core.events import publier
from app.core.sequences import DAKAR, prochain_numero
from app.modules.commandes.models import Commande
from app.modules.erp.models import Facture
from app.modules.erp.schemas import CommandeAFacturer, FactureResume


class ErreurFacture(Exception):
    """Erreur métier, avec un message destiné à l'équipe."""


def _vendeur() -> dict[str, Any]:
    reglages = get_settings()
    return {
        "nom": reglages.entreprise_nom,
        "adresse": reglages.entreprise_adresse,
        "telephone": reglages.entreprise_telephone,
        "email": reglages.entreprise_email,
        "ninea": reglages.entreprise_ninea,
        "rccm": reglages.entreprise_rccm,
        "mention_tva": reglages.facture_mention_tva,
    }


def _client(commande: Commande) -> dict[str, Any]:
    """Photo du client au jour de l'émission : s'il déménage, la facture ne bouge pas."""
    client = commande.client
    return {
        "type": client.type_client,
        "nom": client.nom,
        "raison_sociale": client.raison_sociale,
        "ninea": client.ninea,
        "adresse": client.adresse or commande.adresse_livraison,
        "ville": client.ville,
        "telephone": client.telephone or commande.telephone_livraison,
        "email": client.email,
    }


def facture_de(db: Session, commande_id: int) -> Facture | None:
    return db.scalar(
        select(Facture).where(Facture.commande_id == commande_id, Facture.type_facture == "facture")
    )


def avoir_de(db: Session, facture_id: int) -> Facture | None:
    return db.scalar(select(Facture).where(Facture.facture_origine_id == facture_id))


def emettre_facture(db: Session, commande: Commande, auteur_id: int | None) -> Facture | None:
    """Émet la facture d'une commande livrée. Renvoie None si la facturation attend sa
    configuration. Idempotent : une commande déjà facturée renvoie sa facture."""
    if commande.statut != "livree":
        raise ErreurFacture("Seule une commande livrée est facturée (D-015).")
    existante = facture_de(db, commande.id)
    if existante is not None:
        return existante
    if not get_settings().facturation_active:
        return None
    facture = Facture(
        numero=prochain_numero(db, "facture"),
        type_facture="facture",
        commande_id=commande.id,
        client_id=commande.client_id,
        date_emission=datetime.now(DAKAR).date(),
        sous_total_ht=commande.sous_total_ht,
        total_tva=commande.total_tva,
        frais_livraison=commande.frais_livraison,
        total_ttc=commande.total_ttc,
        client_snapshot=_client(commande),
        vendeur_snapshot=_vendeur(),
        emise_par_id=auteur_id,
    )
    db.add(facture)
    db.flush()
    journaliser(
        db,
        action="facture.emise",
        entite="factures",
        entite_id=facture.id,
        apres={
            "numero": facture.numero,
            "commande": commande.numero,
            "total": str(facture.total_ttc),
        },
        utilisateur_id=auteur_id,
        acteur="humain" if auteur_id else "systeme",
    )
    publier("facture.emise", {"facture_id": facture.id, "db": db})
    return facture


def emettre_avoir(db: Session, facture: Facture, motif: str, auteur_id: int) -> Facture:
    """Annule une facture par un avoir du même montant (retour, erreur, geste commercial)."""
    if facture.type_facture != "facture":
        raise ErreurFacture("On n'émet pas d'avoir sur un avoir.")
    if avoir_de(db, facture.id) is not None:
        raise ErreurFacture("Cette facture a déjà un avoir.")
    if not get_settings().facturation_active:
        raise ErreurFacture("Facturation inactive : NINEA et RCCM à configurer.")
    avoir = Facture(
        numero=prochain_numero(db, "facture"),
        type_facture="avoir",
        commande_id=facture.commande_id,
        facture_origine_id=facture.id,
        client_id=facture.client_id,
        date_emission=datetime.now(DAKAR).date(),
        sous_total_ht=facture.sous_total_ht,
        total_tva=facture.total_tva,
        frais_livraison=facture.frais_livraison,
        total_ttc=facture.total_ttc,
        client_snapshot=facture.client_snapshot,  # le client de la facture annulée
        vendeur_snapshot=_vendeur(),
        motif=motif,
        emise_par_id=auteur_id,
    )
    db.add(avoir)
    db.flush()
    journaliser(
        db,
        action="facture.avoir_emis",
        entite="factures",
        entite_id=avoir.id,
        apres={"numero": avoir.numero, "facture": facture.numero, "motif": motif},
        utilisateur_id=auteur_id,
    )
    # Étape 4 : le module stock y réagira (retour des articles en stock)
    publier("facture.avoir_emis", {"facture_id": avoir.id, "db": db})
    return avoir


def _sans_facture():
    return ~select(Facture.id).where(Facture.commande_id == Commande.id).exists()


def a_facturer(db: Session) -> list[CommandeAFacturer]:
    commandes = db.scalars(
        select(Commande)
        .where(Commande.statut == "livree", _sans_facture())
        .order_by(Commande.modifie_le)
    ).all()
    return [
        CommandeAFacturer(
            id=c.id,
            numero=c.numero,
            client_nom=c.client.raison_sociale or c.client.nom,
            total_ttc=c.total_ttc,
            modifie_le=c.modifie_le,
        )
        for c in commandes
    ]


def emettre_en_attente(db: Session, auteur_id: int) -> int:
    """Rattrapage : facture les commandes livrées avant que NINEA et RCCM soient saisis."""
    if not get_settings().facturation_active:
        raise ErreurFacture("Facturation inactive : NINEA et RCCM à configurer.")
    commandes = db.scalars(
        select(Commande)
        .where(Commande.statut == "livree", _sans_facture())
        .order_by(Commande.id)  # dans l'ordre des commandes : numéros chronologiques
    ).all()
    for commande in commandes:
        emettre_facture(db, commande, auteur_id)
    return len(commandes)


def trouver(db: Session, facture_id: int) -> Facture | None:
    return db.get(Facture, facture_id)


def resumes(db: Session, factures: list[Facture]) -> list[FactureResume]:
    """Résumés avec, pour chaque facture, le numéro de son avoir éventuel."""
    ids = [f.id for f in factures if f.type_facture == "facture"]
    avoirs = (
        dict(
            db.execute(
                select(Facture.facture_origine_id, Facture.numero).where(
                    Facture.facture_origine_id.in_(ids)
                )
            ).all()
        )
        if ids
        else {}
    )
    return [
        FactureResume(
            id=f.id,
            numero=f.numero,
            type_facture=f.type_facture,
            commande_id=f.commande_id,
            commande_numero=f.commande.numero,
            client_id=f.client_id,
            client_nom=f.client_snapshot.get("raison_sociale") or f.client_snapshot["nom"],
            date_emission=f.date_emission,
            total_ttc=f.total_ttc,
            facture_origine_numero=f.facture_origine.numero if f.facture_origine else None,
            avoir_numero=avoirs.get(f.id),
        )
        for f in factures
    ]


def documents_de_commande(db: Session, commande_id: int) -> list[Facture]:
    return list(
        db.scalars(select(Facture).where(Facture.commande_id == commande_id).order_by(Facture.id))
    )


def lister(
    db: Session, *, type_facture: str | None, q: str | None, page: int, taille: int
) -> tuple[list[Facture], int]:
    requete = select(Facture)
    if type_facture:
        requete = requete.where(Facture.type_facture == type_facture)
    if q:
        motif = f"%{q.strip()}%"
        commande = aliased(Commande)
        requete = requete.join(commande, commande.id == Facture.commande_id).where(
            Facture.numero.ilike(motif)
            | commande.numero.ilike(motif)
            | Facture.client_snapshot["nom"].astext.ilike(motif)
            | Facture.client_snapshot["raison_sociale"].astext.ilike(motif)
        )
    total = db.scalar(select(func.count()).select_from(requete.subquery()))
    factures = db.scalars(
        requete.order_by(Facture.id.desc()).offset((page - 1) * taille).limit(taille)
    ).all()
    return list(factures), total
