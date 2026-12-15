"""Tables du module ERP : factures (étape 3), fournisseurs, achats et stock (étape 4)."""

from datetime import date, datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    BigInteger,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    Text,
    func,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.modules.catalogue.models import Produit
from app.modules.commandes.models import Commande


class Facture(Base):
    """Une facture ou un avoir. AJOUT SEUL : la base refuse UPDATE et DELETE.

    Une facture n'a pas de lignes à elle : elle imprime celles de la commande, que
    la base fige dès l'émission (déclencheur `lignes_commande_figees`). Les montants,
    le client et le vendeur sont COPIÉS : si le client déménage ou si le NINEA change,
    une facture d'hier reste exactement celle qui a été remise.
    """

    __tablename__ = "factures"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    numero: Mapped[str] = mapped_column(Text, unique=True)  # FAC-2026-000001
    type_facture: Mapped[str] = mapped_column(Text, default="facture")  # facture | avoir
    commande_id: Mapped[int] = mapped_column(ForeignKey("commandes.id"))
    facture_origine_id: Mapped[int | None] = mapped_column(ForeignKey("factures.id"))
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    date_emission: Mapped[date] = mapped_column(Date)
    date_echeance: Mapped[date | None] = mapped_column(Date)
    sous_total_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    total_tva: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    frais_livraison: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    total_ttc: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    client_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB)
    vendeur_snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB)
    motif: Mapped[str | None] = mapped_column(Text)
    emise_par_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    commande: Mapped[Commande] = relationship(lazy="joined")
    facture_origine: Mapped["Facture | None"] = relationship(remote_side=[id], lazy="joined")


# --- Étape 4 : fournisseurs, achats, stock (DATABASE.md §6 et §7) ----------------------


class Fournisseur(Base):
    __tablename__ = "fournisseurs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    nom: Mapped[str] = mapped_column(Text, unique=True)
    contact: Mapped[str | None] = mapped_column(Text)
    telephone: Mapped[str | None] = mapped_column(Text)
    email: Mapped[str | None] = mapped_column(Text)
    adresse: Mapped[str | None] = mapped_column(Text)
    pays: Mapped[str] = mapped_column(Text, default="Sénégal")
    delai_moyen_jours: Mapped[int | None] = mapped_column(SmallInteger)
    notes: Mapped[str | None] = mapped_column(Text)
    actif: Mapped[bool] = mapped_column(Boolean, default=True)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class ProduitFournisseur(Base):
    """Prix d'achat d'un produit chez un fournisseur (ERP-02). Clé primaire double."""

    __tablename__ = "produits_fournisseurs"

    produit_id: Mapped[int] = mapped_column(ForeignKey("produits.id"), primary_key=True)
    fournisseur_id: Mapped[int] = mapped_column(ForeignKey("fournisseurs.id"), primary_key=True)
    reference_fournisseur: Mapped[str | None] = mapped_column(Text)
    prix_achat: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    delai_jours: Mapped[int | None] = mapped_column(SmallInteger)
    fournisseur_principal: Mapped[bool] = mapped_column(Boolean, default=False)

    fournisseur: Mapped[Fournisseur] = relationship(lazy="joined")
    produit: Mapped[Produit] = relationship(lazy="joined")


class BonCommande(Base):
    """Bon de commande fournisseur (ERP-03).

    Cycle : brouillon -> envoyé -> reçu (en une ou plusieurs fois)."""

    __tablename__ = "bons_commande_fournisseur"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    numero: Mapped[str] = mapped_column(Text, unique=True)  # BC-2026-000001
    fournisseur_id: Mapped[int] = mapped_column(ForeignKey("fournisseurs.id"))
    statut: Mapped[str] = mapped_column(Text, default="brouillon")
    date_commande: Mapped[date | None] = mapped_column(Date)
    date_livraison_prevue: Mapped[date | None] = mapped_column(Date)
    total_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    auteur_id: Mapped[int] = mapped_column(ForeignKey("utilisateurs.id"))
    notes: Mapped[str | None] = mapped_column(Text)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    fournisseur: Mapped[Fournisseur] = relationship(lazy="joined")
    lignes: Mapped[list["LigneBonCommande"]] = relationship(
        lazy="selectin", order_by="LigneBonCommande.id", cascade="all, delete-orphan"
    )


class LigneBonCommande(Base):
    __tablename__ = "lignes_bon_commande"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    bon_commande_id: Mapped[int] = mapped_column(
        ForeignKey("bons_commande_fournisseur.id", ondelete="CASCADE")
    )
    produit_id: Mapped[int] = mapped_column(ForeignKey("produits.id"))
    quantite_commandee: Mapped[int] = mapped_column(Integer)
    quantite_recue: Mapped[int] = mapped_column(Integer, default=0)
    prix_achat_unitaire: Mapped[Decimal] = mapped_column(Numeric(14, 2))

    produit: Mapped[Produit] = relationship(lazy="joined")


class MouvementStock(Base):
    """Un fait de stock (« +10 reçus », « −2 vendus »). AJOUT SEUL : la base refuse
    UPDATE et DELETE. Le stock d'un produit est la somme de ses mouvements (D-010)."""

    __tablename__ = "mouvements_stock"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    produit_id: Mapped[int] = mapped_column(ForeignKey("produits.id"))
    type: Mapped[str] = mapped_column(Text)
    quantite: Mapped[int] = mapped_column(Integer)  # positive = entrée, négative = sortie
    stock_apres: Mapped[int] = mapped_column(Integer)
    cout_unitaire: Mapped[Decimal | None] = mapped_column(Numeric(14, 2))
    motif: Mapped[str] = mapped_column(Text)
    auteur_id: Mapped[int | None] = mapped_column(ForeignKey("utilisateurs.id"))
    ligne_commande_id: Mapped[int | None] = mapped_column(ForeignKey("lignes_commande.id"))
    ligne_bon_commande_id: Mapped[int | None] = mapped_column(ForeignKey("lignes_bon_commande.id"))
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
