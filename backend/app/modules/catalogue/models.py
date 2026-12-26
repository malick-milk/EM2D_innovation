"""Tables du module Catalogue : catégories, produits, photos (DATABASE.md §5)."""

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    ARRAY,
    BigInteger,
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    SmallInteger,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class Categorie(Base):
    __tablename__ = "categories"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    nom: Mapped[str] = mapped_column(Text)
    slug: Mapped[str] = mapped_column(Text, unique=True)  # pour l'URL : /boutique/reseaux
    parent_id: Mapped[int | None] = mapped_column(ForeignKey("categories.id"))
    ordre: Mapped[int] = mapped_column(SmallInteger, default=0)
    actif: Mapped[bool] = mapped_column(Boolean, default=True)


class Produit(Base):
    __tablename__ = "produits"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    reference: Mapped[str] = mapped_column(Text, unique=True)  # INF-0001
    nom: Mapped[str] = mapped_column(Text)
    slug: Mapped[str] = mapped_column(Text, unique=True)
    description: Mapped[str | None] = mapped_column(Text)
    categorie_id: Mapped[int] = mapped_column(ForeignKey("categories.id"))
    marque: Mapped[str | None] = mapped_column(Text)
    # Decimal, jamais float : 0.1 + 0.2 != 0.3 en float (D-005)
    prix_achat_ref: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0"))
    prix_vente_ht: Mapped[Decimal] = mapped_column(Numeric(14, 2))
    taux_tva: Mapped[Decimal] = mapped_column(Numeric(5, 2), default=Decimal("0"))  # D-015
    # Copie du total des mouvements de stock (D-010) : modifié par l'ERP à l'étape 4,
    # jamais directement par le back-office catalogue.
    stock_actuel: Mapped[int] = mapped_column(Integer, default=0)
    seuil_alerte: Mapped[int] = mapped_column(Integer, default=5)
    suivi_numero_serie: Mapped[bool] = mapped_column(Boolean, default=False)
    publie: Mapped[bool] = mapped_column(Boolean, default=False)
    actif: Mapped[bool] = mapped_column(Boolean, default=True)
    cree_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    modifie_le: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    categorie: Mapped[Categorie] = relationship(lazy="joined")
    # selectin : une 2e requête charge les images de TOUS les produits de la page
    # d'un coup (évite le problème « N+1 requêtes »)
    images: Mapped[list["ImageProduit"]] = relationship(
        lazy="selectin", order_by="ImageProduit.ordre", cascade="all, delete-orphan"
    )
    # D-039 : caractéristiques lues par le guide « Votre portable ». Relation 1-1
    # facultative (uselist=False) : seuls les ordinateurs portables en ont une.
    fiche_portable: Mapped["FichePortable | None"] = relationship(
        lazy="selectin", uselist=False, cascade="all, delete-orphan"
    )


class ImageProduit(Base):
    __tablename__ = "images_produits"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    produit_id: Mapped[int] = mapped_column(ForeignKey("produits.id", ondelete="CASCADE"))
    chemin: Mapped[str] = mapped_column(Text)  # ex. produits/3f2a....webp
    texte_alternatif: Mapped[str] = mapped_column(Text)  # accessibilité (6.8)
    ordre: Mapped[int] = mapped_column(SmallInteger, default=0)


class FichePortable(Base):
    """Caractéristiques d'un ordinateur portable pour le guide « Votre portable » (D-039).

    Une table à part plutôt que cinq colonnes vides sur les 95 % de produits qui
    ne sont pas des portables. La clé primaire EST la clé étrangère : un produit a
    au plus une fiche.
    """

    __tablename__ = "fiches_portables"

    produit_id: Mapped[int] = mapped_column(
        BigInteger, ForeignKey("produits.id", ondelete="CASCADE"), primary_key=True
    )
    etat: Mapped[str] = mapped_column(Text)  # neuf | reconditionne
    systeme: Mapped[str] = mapped_column(Text)  # pc | mac
    usages: Mapped[list[str]] = mapped_column(ARRAY(Text))  # gaming, maison, bureau...
    poids_kg: Mapped[Decimal | None] = mapped_column(Numeric(3, 1))
    autonomie_h: Mapped[int | None] = mapped_column(SmallInteger)
