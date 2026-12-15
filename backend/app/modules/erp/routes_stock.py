"""Routes des achats et du stock (ERP-07 à ERP-10, étape 4).

Qui fait quoi (SECURITY_GUIDE §2) :
- gestionnaire : fournisseurs, prix d'achat, bons de commande, réceptions,
  mouvements manuels, inventaire initial ;
- comptable : consulter (la valeur du stock entre dans ses comptes) ;
- administrateur : tout, plus le contrôle de cohérence du stock.

Toute écriture passe par les services `achats` et `stock` : une route ne modifie
jamais `produits.stock_actuel` elle-même (D-010).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.modules.auth.dependances import exiger_role
from app.modules.auth.models import Utilisateur
from app.modules.catalogue.models import Produit
from app.modules.catalogue.schemas import Page
from app.modules.erp import achats, stock
from app.modules.erp.models import BonCommande, Fournisseur
from app.modules.erp.schemas import (
    AlerteStock,
    BonDetail,
    BonEcriture,
    BonResume,
    FournisseurEcriture,
    FournisseurLecture,
    InventaireInitial,
    MouvementLecture,
    MouvementManuel,
    ProduitStock,
    Reception,
    StatutBon,
    Tarif,
    TarifLecture,
)

router = APIRouter(prefix="/api/admin", tags=["Achats et stock"])

Db = Annotated[Session, Depends(get_db)]
Gestionnaire = Annotated[Utilisateur, Depends(exiger_role("gestionnaire"))]
Lecteur = Annotated[Utilisateur, Depends(exiger_role("gestionnaire", "comptable"))]
Administrateur = Annotated[Utilisateur, Depends(exiger_role())]


def _conflit(erreur: Exception) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, str(erreur))


# --- Fournisseurs ----------------------------------------------------------------------


def _fournisseur_ou_404(db: Session, fournisseur_id: int) -> Fournisseur:
    fournisseur = db.get(Fournisseur, fournisseur_id)
    if fournisseur is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Fournisseur introuvable")
    return fournisseur


@router.get("/fournisseurs", response_model=list[FournisseurLecture])
def lister_fournisseurs(
    _: Lecteur, db: Db, q: str | None = None, actifs: bool = False
) -> list[Fournisseur]:
    return achats.lister_fournisseurs(db, q, actifs)


@router.post(
    "/fournisseurs", response_model=FournisseurLecture, status_code=status.HTTP_201_CREATED
)
def creer_fournisseur(donnees: FournisseurEcriture, auteur: Gestionnaire, db: Db) -> Fournisseur:
    try:
        return achats.enregistrer_fournisseur(db, donnees, auteur.id)
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise _conflit(erreur) from None


@router.get("/fournisseurs/{fournisseur_id}", response_model=FournisseurLecture)
def lire_fournisseur(fournisseur_id: int, _: Lecteur, db: Db) -> Fournisseur:
    return _fournisseur_ou_404(db, fournisseur_id)


@router.put("/fournisseurs/{fournisseur_id}", response_model=FournisseurLecture)
def modifier_fournisseur(
    fournisseur_id: int, donnees: FournisseurEcriture, auteur: Gestionnaire, db: Db
) -> Fournisseur:
    fournisseur = _fournisseur_ou_404(db, fournisseur_id)
    try:
        return achats.enregistrer_fournisseur(db, donnees, auteur.id, fournisseur)
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise _conflit(erreur) from None


@router.get("/fournisseurs/{fournisseur_id}/tarifs", response_model=list[TarifLecture])
def tarifs_du_fournisseur(fournisseur_id: int, _: Lecteur, db: Db) -> list[TarifLecture]:
    _fournisseur_ou_404(db, fournisseur_id)
    return achats.tarifs(db, fournisseur_id=fournisseur_id)


# --- Prix d'achat d'un produit, par fournisseur ---------------------------------------


def _produit_ou_404(db: Session, produit_id: int) -> Produit:
    produit = db.get(Produit, produit_id)
    if produit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Produit introuvable")
    return produit


@router.get("/produits/{produit_id}/tarifs", response_model=list[TarifLecture])
def tarifs_du_produit(produit_id: int, _: Lecteur, db: Db) -> list[TarifLecture]:
    _produit_ou_404(db, produit_id)
    return achats.tarifs(db, produit_id=produit_id)


@router.put("/produits/{produit_id}/tarifs", response_model=list[TarifLecture])
def definir_tarif(
    produit_id: int, donnees: Tarif, auteur: Gestionnaire, db: Db
) -> list[TarifLecture]:
    try:
        return achats.definir_tarif(db, produit_id, donnees, auteur.id)
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise HTTPException(status.HTTP_404_NOT_FOUND, str(erreur)) from None


@router.delete(
    "/produits/{produit_id}/tarifs/{fournisseur_id}", status_code=status.HTTP_204_NO_CONTENT
)
def retirer_tarif(produit_id: int, fournisseur_id: int, _: Gestionnaire, db: Db) -> Response:
    achats.retirer_tarif(db, produit_id, fournisseur_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- Bons de commande fournisseur -----------------------------------------------------


def _bon_ou_404(db: Session, bon_id: int) -> BonCommande:
    bon = db.get(BonCommande, bon_id)
    if bon is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bon de commande introuvable")
    return bon


@router.get("/bons-commande", response_model=Page[BonResume])
def lister_bons(
    _: Lecteur,
    db: Db,
    statut: StatutBon | None = None,
    en_cours: bool = False,
    fournisseur_id: int | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[BonResume]:
    bons, total = achats.lister_bons(
        db,
        statut="en_cours" if en_cours else statut,
        fournisseur_id=fournisseur_id,
        page=page,
        taille=taille,
    )
    return Page(
        elements=[achats.resume_bon(b) for b in bons], total=total, page=page, taille=taille
    )


@router.post("/bons-commande", response_model=BonDetail, status_code=status.HTTP_201_CREATED)
def creer_bon(donnees: BonEcriture, auteur: Gestionnaire, db: Db) -> BonDetail:
    try:
        return achats.lire_bon(achats.creer_bon(db, donnees, auteur.id))
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise _conflit(erreur) from None


@router.get("/bons-commande/{bon_id}", response_model=BonDetail)
def lire_bon(bon_id: int, _: Lecteur, db: Db) -> BonDetail:
    return achats.lire_bon(_bon_ou_404(db, bon_id))


@router.put("/bons-commande/{bon_id}", response_model=BonDetail)
def modifier_bon(bon_id: int, donnees: BonEcriture, auteur: Gestionnaire, db: Db) -> BonDetail:
    bon = _bon_ou_404(db, bon_id)
    try:
        return achats.lire_bon(achats.modifier_bon(db, bon, donnees, auteur.id))
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise _conflit(erreur) from None


@router.post("/bons-commande/{bon_id}/envoyer", response_model=BonDetail)
def envoyer_bon(bon_id: int, auteur: Gestionnaire, db: Db) -> BonDetail:
    return _action(db, bon_id, "envoyer", auteur)


@router.post("/bons-commande/{bon_id}/annuler", response_model=BonDetail)
def annuler_bon(bon_id: int, auteur: Gestionnaire, db: Db) -> BonDetail:
    return _action(db, bon_id, "annuler", auteur)


def _action(db: Session, bon_id: int, action: str, auteur: Utilisateur) -> BonDetail:
    bon = _bon_ou_404(db, bon_id)
    try:
        return achats.lire_bon(achats.changer_statut_bon(db, bon, action, auteur.id))
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise _conflit(erreur) from None


@router.post("/bons-commande/{bon_id}/reception", response_model=BonDetail)
def receptionner(bon_id: int, donnees: Reception, auteur: Gestionnaire, db: Db) -> BonDetail:
    """Réception partielle ou totale : les quantités reçues entrent en stock (CMUP)."""
    bon = _bon_ou_404(db, bon_id)
    try:
        return achats.lire_bon(achats.receptionner(db, bon, donnees, auteur.id))
    except achats.ErreurAchat as erreur:
        db.rollback()
        raise _conflit(erreur) from None


# --- Stock -----------------------------------------------------------------------------


def _mouvement(ligne) -> MouvementLecture:
    mouvement, auteur_nom, commande_numero, bon_numero = ligne
    return MouvementLecture.model_validate(mouvement).model_copy(
        update={
            "auteur_nom": auteur_nom,
            "commande_numero": commande_numero,
            "bon_numero": bon_numero,
        }
    )


@router.get("/produits/{produit_id}/mouvements", response_model=Page[MouvementLecture])
def historique(
    produit_id: int,
    _: Lecteur,
    db: Db,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=100)] = 20,
) -> Page[MouvementLecture]:
    _produit_ou_404(db, produit_id)
    lignes, total = stock.historique(db, produit_id, page, taille)
    return Page(elements=[_mouvement(lig) for lig in lignes], total=total, page=page, taille=taille)


@router.post(
    "/produits/{produit_id}/mouvements",
    response_model=MouvementLecture,
    status_code=status.HTTP_201_CREATED,
)
def mouvement_manuel(
    produit_id: int, donnees: MouvementManuel, auteur: Gestionnaire, db: Db
) -> MouvementLecture:
    """Ajustement motivé, retour client/fournisseur, ou stock initial d'un produit."""
    _produit_ou_404(db, produit_id)
    if donnees.quantite == 0:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Quantité nulle")
    try:
        mouvement = stock.mouvement_manuel(
            db,
            produit_id,
            donnees.type,
            donnees.quantite,
            donnees.motif,
            auteur.id,
            donnees.cout_unitaire,
        )
    except (stock.ErreurStock, stock.StockInsuffisant) as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return MouvementLecture.model_validate(mouvement).model_copy(
        update={"auteur_nom": auteur.nom_complet}
    )


@router.post("/stock/inventaire-initial", status_code=status.HTTP_201_CREATED)
def inventaire_initial(donnees: InventaireInitial, auteur: Gestionnaire, db: Db) -> dict:
    """Démarrage : saisie en lot du stock de départ. Tout passe, ou rien."""
    ids = [ligne.produit_id for ligne in donnees.lignes]
    if len(ids) != len(set(ids)):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "Un produit apparaît deux fois")
    try:
        nombre = stock.inventaire_initial(
            db,
            [(lig.produit_id, lig.quantite, lig.cout_unitaire) for lig in donnees.lignes],
            auteur.id,
        )
    except stock.ErreurStock as erreur:
        db.rollback()
        raise _conflit(erreur) from None
    db.commit()
    return {"produits": nombre}


@router.get("/stock", response_model=Page[ProduitStock])
def produits_en_stock(
    _: Lecteur,
    db: Db,
    q: str | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    taille: Annotated[int, Query(ge=1, le=200)] = 50,
) -> Page[ProduitStock]:
    produits, avec_mouvements, total = stock.produits_en_stock(db, q, page, taille)
    return Page(
        elements=[
            ProduitStock(
                id=p.id,
                reference=p.reference,
                nom=p.nom,
                stock_actuel=p.stock_actuel,
                seuil_alerte=p.seuil_alerte,
                prix_achat_ref=p.prix_achat_ref,
                a_des_mouvements=p.id in avec_mouvements,
            )
            for p in produits
        ],
        total=total,
        page=page,
        taille=taille,
    )


@router.get("/stock/resume")
def resume_stock(_: Lecteur, db: Db) -> dict:
    """Chiffres du tableau de bord : valeur du stock, alertes, bons en cours."""
    alertes = stock.alertes(db)
    _, bons_en_cours = achats.lister_bons(
        db, statut="en_cours", fournisseur_id=None, page=1, taille=1
    )
    return {
        "valeur": stock.valeur_totale(db),
        "ruptures": sum(1 for a in alertes if a["niveau"] == "rupture"),
        "stock_bas": sum(1 for a in alertes if a["niveau"] == "stock_bas"),
        "bons_en_cours": bons_en_cours,
    }


@router.get("/stock/alertes", response_model=list[AlerteStock])
def alertes(_: Lecteur, db: Db) -> list[AlerteStock]:
    en_commande = achats.quantites_en_commande(db)
    return [
        AlerteStock(**a, en_commande=int(en_commande.get(a["id"], 0))) for a in stock.alertes(db)
    ]


@router.get("/stock/controle")
def controle(_: Administrateur, db: Db) -> list[dict]:
    """D-010 : doit renvoyer une liste vide. Sinon, quelqu'un a contourné les mouvements."""
    return stock.controle(db)
