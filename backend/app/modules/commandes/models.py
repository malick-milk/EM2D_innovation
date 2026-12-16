"""Tables du module Commandes : zones, commandes, lignes, paiements (DATABASE.md §8)."""

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Numeric,
    SmallInteger,
    Text,
    Uuid,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.modules.clients.models import Client


class ZoneLivraison(Base):
    __tablename__ = "zones_livraison"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    nom: Mapped[str] = mapped_column(Text, unique=True)
    frais: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    seuil_gratuite: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    delai_jours: Mapped[int] = mapped_column(SmallInteger)
    actif: Mapped[bool] = mapped_column(Boolean, default=True)


class Commande(Base):
    __tablename__ = "commandes"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    numero: Mapped[str] = mapped_column(Text, unique=True)  # CMD-2026-000001
    jeton_suivi: Mapped[uuid.UUID] = mapped_column(Uuid, server_default=func.gen_random_uuid())
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    passee_par_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    canal: Mapped[str] = mapped_column(Text)  # site | interne
    statut: Mapped[str] = mapped_column(Text, default="en_attente")
    statut_paiement: Mapped[str] = mapped_column(Text, default="non_paye")
    sous_total_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    total_tva: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    frais_livraison: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    total_ttc: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    zone_livraison_id: Mapped[int | None] = mapped_column(ForeignKey("zones_livraison.id"))
    nom_livraison: Mapped[str] = mapped_column(Text)
    telephone_livraison: Mapped[str] = mapped_column(Text)
    adresse_livraison: Mapped[str | None] = mapped_column(Text)
    notes: Mapped[str | None] = mapped_column(Text)
    confirmee_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    # Étape 5 : date de livraison (âge des créances) et devis d'origine. Le module
    # commandes ne connaît pas la table devis : il garde seulement son identifiant.
    livree_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    devis_id: Mapped[int | None] = mapped_column(ForeignKey("devis.id"))
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    client: Mapped[Client] = relationship(lazy="joined")
    zone_livraison: Mapped[ZoneLivraison | None] = relationship(lazy="joined")
    lignes: Mapped[list["LigneCommande"]] = relationship(
        lazy="selectin", order_by="LigneCommande.id", cascade="all, delete-orphan"
    )
    paiements: Mapped[list["Paiement"]] = relationship(lazy="selectin", order_by="Paiement.id")


class LigneCommande(Base):
    __tablename__ = "lignes_commande"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    commande_id: Mapped[int] = mapped_column(ForeignKey("commandes.id", ondelete="CASCADE"))
    produit_id: Mapped[int] = mapped_column(ForeignKey("produits.id"))
    libelle: Mapped[str] = mapped_column(Text)  # nom du produit AU MOMENT de la commande
    quantite: Mapped[Decimal] = mapped_column(Numeric(10, 2))
    prix_unitaire_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    cout_unitaire: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))  # marge exacte (ERP-08)
    remise_pct: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("0"))
    taux_tva: Mapped[Decimal] = mapped_column(Numeric(5, 2))
    total_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))


class Paiement(Base):
    """Un encaissement (ECO-05). Plusieurs par commande : acompte Wave puis solde en espèces.

    À l'étape 3, l'équipe saisit chaque paiement reçu ; le paiement en ligne (Wave,
    Orange Money) créera les mêmes lignes automatiquement quand les comptes marchands
    seront ouverts (D-021).
    """

    __tablename__ = "paiements"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    commande_id: Mapped[int] = mapped_column(ForeignKey("commandes.id"))
    moyen: Mapped[str] = mapped_column(Text)
    montant: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    statut: Mapped[str] = mapped_column(Text, default="en_attente")
    # Transaction Wave / Orange Money : UNIQUE, un paiement n'est jamais compté deux fois
    reference_externe: Mapped[str | None] = mapped_column(Text, unique=True)
    recu_le: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    enregistre_par_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    note: Mapped[str | None] = mapped_column(Text)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
