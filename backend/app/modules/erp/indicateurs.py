"""Indicateurs de pilotage (ERP-08, ANA-01, ANA-02, ANA-05).

Chaque indicateur est une requête SQL lisible : c'est la base qui additionne, pas
Python (moins de données transportées, et une requête se teste dans psql).

Définitions (D-025), à connaître pour lire le tableau de bord :
- **Chiffre d'affaires (CA) HT** : lignes des commandes CONFIRMÉES dans la période,
  hors commandes annulées. Date retenue : la confirmation (c'est là que la vente est
  ferme et que le stock sort). Hors frais de livraison.
- **Marge brute** : CA HT − coût d'achat des articles vendus (coût copié dans la
  ligne au moment de la vente, ERP-08).
- **Encaissements** : paiements reçus dans la période (TTC, tous canaux). Une vente de
  janvier payée en février compte en CA en janvier et en encaissement en février.
- **Charges** : dépenses des catégories « charge ». Les achats de marchandises n'en
  sont pas : leur coût est déjà dans la marge, via le coût des ventes.
- **Résultat** = marge brute + revenus divers − charges. C'est une estimation de
  gestion, pas un résultat comptable (pas d'amortissements, pas d'impôt).
- **Créances** : commandes livrées pas entièrement payées, par âge depuis la livraison.
- **Rotation du stock** : coût des ventes ramené à un an / valeur du stock actuelle.
  Approximation : on n'a pas l'historique de la valeur du stock, seulement sa valeur
  d'aujourd'hui.

Les dates sont celles de Dakar : une vente à 23 h 30 le 31 compte pour le 31.
"""

from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.sequences import DAKAR
from app.modules.erp.schemas_gestion import (
    Comparaison,
    Creances,
    IndicateursDevis,
    IndicateursStock,
    Kpi,
    Mois,
    ParCategorie,
    Periode,
    TopProduit,
    TrancheCreance,
)

ZERO = Decimal("0")
UN_DIXIEME = Decimal("0.1")
DUREE_MAX = timedelta(days=3 * 366)

# Date locale d'un horodatage : réutilisée dans toutes les requêtes
JOUR_CONFIRMATION = "(c.confirmee_le AT TIME ZONE 'Africa/Dakar')::date"


class ErreurPeriode(ValueError):
    pass


def aujourd_hui() -> date:
    return datetime.now(DAKAR).date()


def periode(debut: date | None, fin: date | None) -> Periode:
    """Par défaut : du 1er du mois à aujourd'hui. La période précédente a la même
    durée et se termine la veille du début (ANA-05)."""
    jour = aujourd_hui()
    fin = fin or jour
    debut = debut or fin.replace(day=1)
    if debut > fin:
        raise ErreurPeriode("La date de début est après la date de fin.")
    if fin - debut > DUREE_MAX:
        raise ErreurPeriode("Période trop longue (3 ans au maximum).")
    jours = (fin - debut).days + 1
    precedente_fin = debut - timedelta(days=1)
    return Periode(
        debut=debut,
        fin=fin,
        jours=jours,
        precedente_debut=precedente_fin - timedelta(days=jours - 1),
        precedente_fin=precedente_fin,
    )


def _arrondi(valeur: Decimal, pas: Decimal = Decimal("1")) -> Decimal:
    return Decimal(valeur).quantize(pas, rounding=ROUND_HALF_UP)


def comparer(valeur: Decimal, precedente: Decimal) -> Comparaison:
    evolution = None
    if precedente != 0:
        evolution = _arrondi((valeur - precedente) / abs(precedente) * 100, UN_DIXIEME)
    return Comparaison(valeur=valeur, precedente=precedente, evolution_pct=evolution)


# --- Mesures sur une période ------------------------------------------------------------


def ventes(db: Session, debut: date, fin: date) -> dict[str, Decimal]:
    ligne = db.execute(
        text(f"""
            SELECT count(DISTINCT c.id)                                         AS nb_commandes,
                   coalesce(sum(l.total_ht), 0)                                 AS ca_ht,
                   round(coalesce(sum(l.quantite * coalesce(l.cout_unitaire, 0)), 0), 2)
                       AS cout_des_ventes
            FROM commandes c
            JOIN lignes_commande l ON l.commande_id = c.id
            WHERE c.statut <> 'annulee'
              AND c.confirmee_le IS NOT NULL
              AND {JOUR_CONFIRMATION} BETWEEN :debut AND :fin
        """),
        {"debut": debut, "fin": fin},
    ).one()
    ca = Decimal(ligne.ca_ht)
    cout = Decimal(ligne.cout_des_ventes)
    return {
        "nb_commandes": Decimal(ligne.nb_commandes),
        "ca_ht": ca,
        "cout_des_ventes": cout,
        "marge_brute": ca - cout,
    }


def encaissements(db: Session, debut: date, fin: date) -> Decimal:
    return Decimal(
        db.scalar(
            text("""
                SELECT coalesce(sum(montant), 0) FROM paiements
                WHERE statut = 'reussi'
                  AND (recu_le AT TIME ZONE 'Africa/Dakar')::date BETWEEN :debut AND :fin
            """),
            {"debut": debut, "fin": fin},
        )
    )


def revenus_divers(db: Session, debut: date, fin: date) -> Decimal:
    return Decimal(
        db.scalar(
            text("""
                SELECT coalesce(sum(montant), 0) FROM revenus_divers
                WHERE date_revenu BETWEEN :debut AND :fin
            """),
            {"debut": debut, "fin": fin},
        )
    )


def depenses(db: Session, debut: date, fin: date, charge: bool) -> Decimal:
    return Decimal(
        db.scalar(
            text("""
                SELECT coalesce(sum(d.montant), 0)
                FROM depenses d JOIN categories_depenses cd ON cd.id = d.categorie_id
                WHERE cd.charge = :charge AND d.date_depense BETWEEN :debut AND :fin
            """),
            {"debut": debut, "fin": fin, "charge": charge},
        )
    )


def mesures(db: Session, debut: date, fin: date) -> dict[str, Decimal]:
    """Toutes les mesures additives d'une période (calculées deux fois : période et
    période précédente)."""
    m = ventes(db, debut, fin)
    m["encaissements"] = encaissements(db, debut, fin)
    m["revenus_divers"] = revenus_divers(db, debut, fin)
    m["charges"] = depenses(db, debut, fin, charge=True)
    m["achats_marchandises"] = depenses(db, debut, fin, charge=False)
    m["resultat"] = m["marge_brute"] + m["revenus_divers"] - m["charges"]
    nb = m["nb_commandes"]
    m["panier_moyen"] = _arrondi(m["ca_ht"] / nb) if nb else ZERO
    m["taux_marge"] = (
        _arrondi(m["marge_brute"] / m["ca_ht"] * 100, UN_DIXIEME) if m["ca_ht"] else ZERO
    )
    return m


# --- Photographies (à une date, pas sur une période) --------------------------------------


def creances(db: Session, jour: date) -> Creances:
    lignes = db.execute(
        text("""
            SELECT CASE
                     WHEN :jour - (livree_le AT TIME ZONE 'Africa/Dakar')::date <= 30 THEN '0-30'
                     WHEN :jour - (livree_le AT TIME ZONE 'Africa/Dakar')::date <= 60 THEN '31-60'
                     WHEN :jour - (livree_le AT TIME ZONE 'Africa/Dakar')::date <= 90 THEN '61-90'
                     ELSE 'plus-90'
                   END AS tranche,
                   count(*) AS nombre,
                   sum(reste) AS montant
            FROM v_creances
            GROUP BY 1
        """),
        {"jour": jour},
    ).mappings()
    par_tranche = {ligne["tranche"]: ligne for ligne in lignes}
    tranches = [
        TrancheCreance(
            tranche=t,
            nombre=par_tranche[t]["nombre"] if t in par_tranche else 0,
            montant=Decimal(par_tranche[t]["montant"]) if t in par_tranche else ZERO,
        )
        for t in ("0-30", "31-60", "61-90", "plus-90")
    ]
    return Creances(
        total=sum((t.montant for t in tranches), ZERO),
        nombre=sum(t.nombre for t in tranches),
        tranches=tranches,
    )


def stock(db: Session, cout_des_ventes: Decimal, jours: int) -> IndicateursStock:
    ligne = db.execute(
        text("""
            SELECT coalesce(sum(stock_actuel * prix_achat_ref), 0)        AS valeur,
                   count(*) FILTER (WHERE stock_actuel = 0)               AS ruptures,
                   count(*) FILTER (WHERE stock_actuel > 0
                                      AND stock_actuel <= seuil_alerte)   AS stock_bas
            FROM produits WHERE actif
        """)
    ).one()
    valeur = Decimal(ligne.valeur)
    rotation = jours_de_stock = None
    if valeur > 0 and cout_des_ventes > 0:
        cout_par_jour = cout_des_ventes / jours
        rotation = _arrondi(cout_par_jour * 365 / valeur, UN_DIXIEME)
        jours_de_stock = _arrondi(valeur / cout_par_jour)
    return IndicateursStock(
        valeur=valeur,
        ruptures=ligne.ruptures,
        stock_bas=ligne.stock_bas,
        cout_des_ventes=cout_des_ventes,
        rotation_annuelle=rotation,
        jours_de_stock=jours_de_stock,
    )


def indicateurs_devis(db: Session, debut: date, fin: date) -> IndicateursDevis:
    """Taux de transformation : parmi les devis présentés au client (créés dans la
    période et sortis du brouillon), combien ont été acceptés."""
    ligne = db.execute(
        text("""
            SELECT count(*) FILTER (WHERE statut <> 'brouillon') AS emis,
                   count(*) FILTER (WHERE statut = 'accepte')    AS acceptes
            FROM devis
            WHERE (cree_le AT TIME ZONE 'Africa/Dakar')::date BETWEEN :debut AND :fin
        """),
        {"debut": debut, "fin": fin},
    ).one()
    taux = _arrondi(Decimal(ligne.acceptes) / ligne.emis * 100, UN_DIXIEME) if ligne.emis else None
    return IndicateursDevis(emis=ligne.emis, acceptes=ligne.acceptes, taux_transformation=taux)


def series_mensuelles(db: Session, fin: date, nombre: int = 12) -> list[Mois]:
    """Les `nombre` derniers mois jusqu'à celui de `fin`, mois vides compris
    (generate_series fabrique la liste des mois, LEFT JOIN y accroche les chiffres)."""
    dernier = fin.replace(day=1)
    premier = (dernier - timedelta(days=31 * (nombre - 1))).replace(day=1)
    lignes = db.execute(
        text(f"""
            WITH mois AS (
                SELECT generate_series(:premier, :dernier, interval '1 month')::date AS mois
            ),
            ventes AS (
                SELECT date_trunc('month', {JOUR_CONFIRMATION})::date AS mois,
                       sum(l.total_ht) AS ca_ht,
                       round(sum(l.total_ht - l.quantite * coalesce(l.cout_unitaire, 0)), 2)
                           AS marge_brute
                FROM commandes c JOIN lignes_commande l ON l.commande_id = c.id
                WHERE c.statut <> 'annulee' AND c.confirmee_le IS NOT NULL
                GROUP BY 1
            ),
            charges AS (
                SELECT date_trunc('month', d.date_depense)::date AS mois, sum(d.montant) AS charges
                FROM depenses d JOIN categories_depenses cd ON cd.id = d.categorie_id
                WHERE cd.charge
                GROUP BY 1
            )
            SELECT m.mois,
                   coalesce(v.ca_ht, 0)       AS ca_ht,
                   coalesce(v.marge_brute, 0) AS marge_brute,
                   coalesce(ch.charges, 0)    AS charges
            FROM mois m
            LEFT JOIN ventes v  ON v.mois = m.mois
            LEFT JOIN charges ch ON ch.mois = m.mois
            ORDER BY m.mois
        """),
        {"premier": premier, "dernier": dernier},
    ).mappings()
    return [Mois(**ligne) for ligne in lignes][-nombre:]


def top_produits(db: Session, debut: date, fin: date, limite: int = 10) -> list[TopProduit]:
    lignes = db.execute(
        text(f"""
            SELECT p.id AS produit_id, p.reference, p.nom,
                   sum(l.quantite)::int AS quantite,
                   sum(l.total_ht) AS ca_ht,
                   round(sum(l.total_ht - l.quantite * coalesce(l.cout_unitaire, 0)), 2)
                       AS marge_brute
            FROM commandes c
            JOIN lignes_commande l ON l.commande_id = c.id
            JOIN produits p ON p.id = l.produit_id
            WHERE c.statut <> 'annulee' AND c.confirmee_le IS NOT NULL
              AND {JOUR_CONFIRMATION} BETWEEN :debut AND :fin
            GROUP BY p.id
            ORDER BY ca_ht DESC, p.reference
            LIMIT :limite
        """),
        {"debut": debut, "fin": fin, "limite": limite},
    ).mappings()
    return [TopProduit(**ligne) for ligne in lignes]


def par_categorie(db: Session, debut: date, fin: date) -> list[ParCategorie]:
    """ANA-02 : CA et marge par RAYON (la catégorie racine de chaque produit)."""
    lignes = db.execute(
        text(f"""
            SELECT coalesce(r.nom, cat.nom) AS categorie,
                   sum(l.total_ht) AS ca_ht,
                   round(sum(l.total_ht - l.quantite * coalesce(l.cout_unitaire, 0)), 2)
                       AS marge_brute
            FROM commandes c
            JOIN lignes_commande l ON l.commande_id = c.id
            JOIN produits p ON p.id = l.produit_id
            JOIN categories cat ON cat.id = p.categorie_id
            LEFT JOIN categories r ON r.id = cat.parent_id
            WHERE c.statut <> 'annulee' AND c.confirmee_le IS NOT NULL
              AND {JOUR_CONFIRMATION} BETWEEN :debut AND :fin
            GROUP BY 1
            ORDER BY ca_ht DESC
        """),
        {"debut": debut, "fin": fin},
    ).mappings()
    return [ParCategorie(**ligne) for ligne in lignes]


# --- Tableau de bord complet ------------------------------------------------------------


def tableau_de_bord(db: Session, debut: date | None = None, fin: date | None = None) -> Kpi:
    p = periode(debut, fin)
    actuelle = mesures(db, p.debut, p.fin)
    precedente = mesures(db, p.precedente_debut, p.precedente_fin)
    cles = (
        "ca_ht", "marge_brute", "taux_marge", "nb_commandes", "panier_moyen",
        "encaissements", "revenus_divers", "charges", "achats_marchandises", "resultat",
    )  # fmt: skip
    return Kpi(
        periode=p,
        **{cle: comparer(actuelle[cle], precedente[cle]) for cle in cles},
        creances=creances(db, aujourd_hui()),
        stock=stock(db, actuelle["cout_des_ventes"], p.jours),
        devis=indicateurs_devis(db, p.debut, p.fin),
        mois=series_mensuelles(db, p.fin),
        top_produits=top_produits(db, p.debut, p.fin),
        par_categorie=par_categorie(db, p.debut, p.fin),
    )
