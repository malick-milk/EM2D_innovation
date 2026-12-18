"""Indicateurs d'audience (D-029).

Définitions, à connaître pour lire le tableau de bord :
- **Visite** : un visiteur un jour donné. L'empreinte du visiteur change chaque jour
  (collecte.py), donc la même personne revenue trois jours compte pour 3 visites.
  C'est voulu : on ne peut pas, et on ne veut pas, la reconnaître d'un jour à l'autre.
- **Pages vues** : chaque affichage d'une page de la boutique.
- **Source** d'une visite : celle de sa PREMIÈRE page (d'où vient le client ce jour-là).
- **Rebond** : visite d'une seule page.
- **Conversion** : part des visites qui se terminent par une commande passée en ligne.

Comme pour les finances, c'est PostgreSQL qui compte ; dates et heures de Dakar.
"""

from datetime import date, datetime, time, timedelta
from decimal import Decimal

from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.sequences import DAKAR
from app.modules.audience.schemas import (
    Audience,
    EtapeEntonnoir,
    Jour,
    LigneAppareil,
    LigneHeure,
    LigneProduit,
    LigneRecherche,
    LigneReferent,
    LigneSource,
)
from app.modules.erp.indicateurs import _arrondi, comparer, periode

UN_DIXIEME = Decimal("0.1")

# Les événements de la période. Bornes en horodatages (et non « ::date BETWEEN ») :
# PostgreSQL peut alors utiliser l'index BRIN sur cree_le.
EVENEMENTS = """
    ev AS (
        SELECT v.*, (v.cree_le AT TIME ZONE 'Africa/Dakar')::date AS jour
        FROM visites v
        WHERE v.cree_le >= :depuis AND v.cree_le < :jusqua
    )
"""

# Une ligne par visite (jour, visiteur), avec ce qu'elle a fait.
VISITES = """
    visites_jour AS (
        SELECT jour, visiteur,
               count(*) FILTER (WHERE evenement = 'vue')                AS pages,
               bool_or(evenement = 'vue' AND type_page = 'produit')     AS a_vu_produit,
               bool_or(evenement = 'ajout_panier')                      AS a_ajoute,
               bool_or(evenement = 'vue' AND type_page = 'commande')    AS a_ouvert_commande,
               bool_or(evenement = 'commande')                          AS a_commande,
               -- la première source « extérieure » de la journée : d'où vient le client
               coalesce((array_agg(source ORDER BY cree_le)
                         FILTER (WHERE source <> 'interne'))[1], 'direct') AS source,
               (array_agg(appareil ORDER BY cree_le))[1]                  AS appareil
        FROM ev
        GROUP BY jour, visiteur
    )
"""


def _bornes(debut: date, fin: date) -> dict[str, datetime]:
    """[début 00:00, lendemain de fin 00:00[ à l'heure de Dakar."""
    return {
        "depuis": datetime.combine(debut, time(), DAKAR),
        "jusqua": datetime.combine(fin + timedelta(days=1), time(), DAKAR),
    }


def _pourcentage(partie: int, total: int) -> Decimal:
    return _arrondi(Decimal(partie) * 100 / total, UN_DIXIEME) if total else Decimal(0)


def totaux(db: Session, debut: date, fin: date) -> dict[str, int]:
    ligne = db.execute(
        text(f"""
            WITH {EVENEMENTS}, {VISITES}
            SELECT count(*)                                  AS visites,
                   coalesce(sum(pages), 0)                   AS pages_vues,
                   count(*) FILTER (WHERE a_ajoute)          AS avec_ajout,
                   count(*) FILTER (WHERE a_commande)        AS avec_commande,
                   count(*) FILTER (WHERE pages = 1)         AS rebonds,
                   count(*) FILTER (WHERE pages >= 1)        AS avec_page
            FROM visites_jour
        """),
        _bornes(debut, fin),
    ).one()
    return dict(ligne._mapping)


def tableau_de_bord(db: Session, debut: date | None = None, fin: date | None = None) -> Audience:
    p = periode(debut, fin)
    bornes = _bornes(p.debut, p.fin)
    actuel = totaux(db, p.debut, p.fin)
    avant = totaux(db, p.precedente_debut, p.precedente_fin)

    def ratio(t: dict[str, int], cle: str) -> Decimal:
        return _pourcentage(t[cle], t["visites"])

    def par_visite(t: dict[str, int]) -> Decimal:
        if not t["visites"]:
            return Decimal(0)
        return _arrondi(Decimal(t["pages_vues"]) / t["visites"], UN_DIXIEME)

    def requete(sql: str, **autres) -> list:
        return list(db.execute(text(f"WITH {EVENEMENTS}, {VISITES} {sql}"), {**bornes, **autres}))

    jours = requete(
        """
        , par_jour AS (SELECT jour, count(*) AS visites, sum(pages) AS pages_vues
                       FROM visites_jour GROUP BY jour)
        SELECT j::date AS jour, coalesce(pj.visites, 0) AS visites,
               coalesce(pj.pages_vues, 0) AS pages_vues
        FROM generate_series(CAST(:debut AS date), CAST(:fin AS date), interval '1 day') AS j
        LEFT JOIN par_jour pj ON pj.jour = j::date
        ORDER BY j
        """,
        debut=p.debut,
        fin=p.fin,
    )
    entonnoir = requete("""
        SELECT count(*)                                   AS visite,
               count(*) FILTER (WHERE a_vu_produit)       AS produit,
               count(*) FILTER (WHERE a_ajoute)           AS panier,
               count(*) FILTER (WHERE a_ouvert_commande)  AS commande_page,
               count(*) FILTER (WHERE a_commande)         AS commande
        FROM visites_jour
    """)[0]._mapping
    sources = requete("""
        SELECT source, count(*) AS visites, count(*) FILTER (WHERE a_commande) AS commandes
        FROM visites_jour GROUP BY source ORDER BY visites DESC
    """)
    referents = requete("""
        SELECT referent, min(source) AS source, count(DISTINCT (jour, visiteur)) AS visites
        FROM ev WHERE referent IS NOT NULL
        GROUP BY referent ORDER BY visites DESC, referent LIMIT 10
    """)
    appareils = requete("""
        SELECT appareil, count(*) AS visites, count(*) FILTER (WHERE a_commande) AS commandes
        FROM visites_jour GROUP BY appareil ORDER BY visites DESC
    """)
    heures = requete("""
        , par_heure AS (
            SELECT extract(hour FROM cree_le AT TIME ZONE 'Africa/Dakar')::int AS heure,
                   count(*) AS pages_vues
            FROM ev WHERE evenement = 'vue' GROUP BY 1
        )
        SELECT h AS heure, coalesce(ph.pages_vues, 0) AS pages_vues
        FROM generate_series(0, 23) AS h LEFT JOIN par_heure ph ON ph.heure = h
        ORDER BY h
    """)
    produits = requete("""
        SELECT ev.produit_id, pr.nom, pr.reference,
               count(*) FILTER (WHERE evenement = 'vue')                              AS vues,
               count(DISTINCT (jour, visiteur)) FILTER (WHERE evenement = 'vue')      AS visites,
               count(*) FILTER (WHERE evenement = 'ajout_panier')                     AS ajouts
        FROM ev JOIN produits pr ON pr.id = ev.produit_id
        GROUP BY ev.produit_id, pr.nom, pr.reference
        ORDER BY vues DESC, ajouts DESC LIMIT 10
    """)
    # Une recherche = un terme ; « resultats » = nombre trouvé lors de la DERNIÈRE fois
    # (le catalogue a pu changer depuis la première).
    recherches_sql = """
        , termes AS (
            SELECT recherche, count(*) AS nombre,
                   (array_agg(resultats ORDER BY cree_le DESC))[1] AS resultats
            FROM ev WHERE recherche IS NOT NULL AND evenement = 'vue'
            GROUP BY recherche
        )
        SELECT recherche, nombre, coalesce(resultats, 0) AS resultats FROM termes
    """
    recherches = requete(recherches_sql + " ORDER BY nombre DESC, recherche LIMIT 10")
    sans_resultat = requete(
        recherches_sql + " WHERE resultats = 0 ORDER BY nombre DESC, recherche LIMIT 10"
    )

    return Audience(
        periode=p,
        visites=comparer(Decimal(actuel["visites"]), Decimal(avant["visites"])),
        pages_vues=comparer(Decimal(actuel["pages_vues"]), Decimal(avant["pages_vues"])),
        pages_par_visite=comparer(par_visite(actuel), par_visite(avant)),
        taux_ajout_panier=comparer(ratio(actuel, "avec_ajout"), ratio(avant, "avec_ajout")),
        taux_conversion=comparer(ratio(actuel, "avec_commande"), ratio(avant, "avec_commande")),
        taux_rebond=(
            _pourcentage(actuel["rebonds"], actuel["avec_page"]) if actuel["avec_page"] else None
        ),
        jours=[Jour.model_validate(r._mapping) for r in jours],
        entonnoir=[EtapeEntonnoir(etape=e, visites=entonnoir[e]) for e in entonnoir.keys()],
        sources=[LigneSource.model_validate(r._mapping) for r in sources],
        referents=[LigneReferent.model_validate(r._mapping) for r in referents],
        appareils=[LigneAppareil.model_validate(r._mapping) for r in appareils],
        heures=[LigneHeure.model_validate(r._mapping) for r in heures],
        produits=[LigneProduit.model_validate(r._mapping) for r in produits],
        recherches=[LigneRecherche.model_validate(r._mapping) for r in recherches],
        recherches_sans_resultat=[LigneRecherche.model_validate(r._mapping) for r in sans_resultat],
    )
