"""Rapports de gestion (ERP-09) : classeur Excel et PDF d'une période.

L'Excel est fait pour être retravaillé (filtres, tableaux croisés) : une feuille par
sujet, une ligne par fait, des nombres et pas du texte. pandas lit le résultat des
requêtes SQL dans des « DataFrame » (des tableaux), puis les écrit avec openpyxl.

Le PDF est fait pour être lu ou envoyé tel quel (associé, banque) : la synthèse et
les tableaux principaux.
"""

from datetime import UTC, datetime
from decimal import Decimal
from io import BytesIO

import pandas as pd
from fpdf.enums import XPos, YPos
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.modules.erp import indicateurs, pdf
from app.modules.erp.schemas_gestion import Kpi

BRUN_HEX = "2B1E17"
FORMAT_FCFA = '#,##0 "FCFA"'
FORMAT_POURCENT = '0.0" %"'

# Libellés de la synthèse, dans l'ordre de lecture : (clé du KPI, libellé, unité)
SYNTHESE = [
    ("ca_ht", "Chiffre d'affaires HT", "fcfa"),
    ("marge_brute", "Marge brute", "fcfa"),
    ("taux_marge", "Taux de marge", "pct"),
    ("nb_commandes", "Commandes", "nombre"),
    ("panier_moyen", "Panier moyen HT", "fcfa"),
    ("encaissements", "Encaissements (TTC)", "fcfa"),
    ("revenus_divers", "Revenus divers", "fcfa"),
    ("charges", "Charges", "fcfa"),
    ("achats_marchandises", "Achats de marchandises", "fcfa"),
    ("resultat", "Résultat estimé", "fcfa"),
]


# --- Données ------------------------------------------------------------------------------


def _lire(db: Session, requete: str, **params) -> pd.DataFrame:
    """Le résultat d'une requête SQL, directement en DataFrame."""
    return pd.read_sql(text(requete), db.connection(), params=params)


def _feuilles(db: Session, kpi: Kpi) -> dict[str, pd.DataFrame]:
    p = kpi.periode
    jour_conf = indicateurs.JOUR_CONFIRMATION
    synthese = pd.DataFrame(
        [
            {
                "Indicateur": libelle,
                "Période": getattr(kpi, cle).valeur,
                "Période précédente": getattr(kpi, cle).precedente,
                "Évolution (%)": getattr(kpi, cle).evolution_pct,
            }
            for cle, libelle, _ in SYNTHESE
        ]
    )
    mois = pd.DataFrame([m.model_dump() for m in kpi.mois]).rename(
        columns={
            "mois": "Mois",
            "ca_ht": "CA HT",
            "marge_brute": "Marge brute",
            "charges": "Charges",
        }
    )
    ventes = _lire(
        db,
        f"""
        SELECT {jour_conf} AS "Date", c.numero AS "Commande",
               coalesce(cl.raison_sociale, cl.nom) AS "Client", c.canal AS "Canal",
               p.reference AS "Référence", l.libelle AS "Produit",
               l.quantite::int AS "Quantité", l.prix_unitaire_ht AS "Prix unitaire HT",
               l.remise_pct AS "Remise (%)", l.total_ht AS "Total HT",
               l.cout_unitaire AS "Coût unitaire",
               round(l.total_ht - l.quantite * coalesce(l.cout_unitaire, 0), 2) AS "Marge"
        FROM commandes c
        JOIN lignes_commande l ON l.commande_id = c.id
        JOIN produits p ON p.id = l.produit_id
        JOIN clients cl ON cl.id = c.client_id
        WHERE c.statut <> 'annulee' AND c.confirmee_le IS NOT NULL
          AND {jour_conf} BETWEEN :debut AND :fin
        ORDER BY 1, c.numero, l.id
        """,
        debut=p.debut,
        fin=p.fin,
    )
    revenus = _lire(
        db,
        """
        SELECT date_revenu AS "Date", origine AS "Origine", reference AS "Référence",
               montant AS "Montant"
        FROM v_revenus WHERE date_revenu BETWEEN :debut AND :fin ORDER BY 1, 3
        """,
        debut=p.debut,
        fin=p.fin,
    )
    depenses = _lire(
        db,
        """
        SELECT d.date_depense AS "Date", cd.nom AS "Catégorie",
               CASE WHEN cd.charge THEN 'oui' ELSE 'non' END AS "Charge",
               d.libelle AS "Libellé", f.nom AS "Fournisseur", b.numero AS "Bon de commande",
               d.moyen_paiement AS "Moyen", d.montant AS "Montant",
               CASE WHEN d.piece_justificative IS NULL THEN 'non' ELSE 'oui' END AS "Pièce"
        FROM depenses d
        JOIN categories_depenses cd ON cd.id = d.categorie_id
        LEFT JOIN fournisseurs f ON f.id = d.fournisseur_id
        LEFT JOIN bons_commande_fournisseur b ON b.id = d.bon_commande_id
        WHERE d.date_depense BETWEEN :debut AND :fin
        ORDER BY 1, d.id
        """,
        debut=p.debut,
        fin=p.fin,
    )
    creances = _lire(
        db,
        """
        SELECT v.numero AS "Commande", coalesce(cl.raison_sociale, cl.nom) AS "Client",
               cl.telephone AS "Téléphone",
               (v.livree_le AT TIME ZONE 'Africa/Dakar')::date AS "Livrée le",
               current_date - (v.livree_le AT TIME ZONE 'Africa/Dakar')::date AS "Jours",
               v.total_ttc AS "Total TTC", v.paye AS "Payé", v.reste AS "Reste à payer"
        FROM v_creances v JOIN clients cl ON cl.id = v.client_id
        ORDER BY v.livree_le
        """,
    )
    stock = _lire(
        db,
        """
        SELECT reference AS "Référence", nom AS "Produit", stock_actuel AS "Stock",
               seuil_alerte AS "Seuil d'alerte", prix_achat_ref AS "Coût moyen",
               stock_actuel * prix_achat_ref AS "Valeur"
        FROM produits WHERE actif ORDER BY "Valeur" DESC, reference
        """,
    )
    top = pd.DataFrame([t.model_dump(exclude={"produit_id"}) for t in kpi.top_produits]).rename(
        columns={"reference": "Référence", "nom": "Produit", "quantite": "Quantité",
                 "ca_ht": "CA HT", "marge_brute": "Marge brute"}
    )  # fmt: skip
    rayons = pd.DataFrame([r.model_dump() for r in kpi.par_categorie]).rename(
        columns={"categorie": "Rayon", "ca_ht": "CA HT", "marge_brute": "Marge brute"}
    )
    return {
        "Synthèse": synthese,
        "Par mois": mois,
        "Ventes": ventes,
        "Par rayon": rayons,
        "Top produits": top,
        "Encaissements et revenus": revenus,
        "Dépenses": depenses,
        "Créances": creances,
        "Stock": stock,
    }


# --- Excel ----------------------------------------------------------------------------------

COLONNES_FCFA = {
    "Période", "Période précédente", "CA HT", "Marge brute", "Charges", "Prix unitaire HT",
    "Total HT", "Coût unitaire", "Marge", "Montant", "Total TTC", "Payé", "Reste à payer",
    "Coût moyen", "Valeur",
}  # fmt: skip


def _mettre_en_forme(feuille, df: pd.DataFrame, unites: list[str] | None = None) -> None:
    entete = Font(bold=True, color="FFFFFF")
    fond = PatternFill("solid", fgColor=BRUN_HEX)
    for cellule in feuille[1]:
        cellule.font, cellule.fill = entete, fond
        cellule.alignment = Alignment(vertical="center", wrap_text=True)
    feuille.freeze_panes = "A2"  # l'en-tête reste visible au défilement
    feuille.auto_filter.ref = feuille.dimensions
    for i, nom in enumerate(df.columns, start=1):
        lettre = get_column_letter(i)
        largeur = max([len(str(nom))] + [len(str(v)) for v in df[nom].head(200)]) + 2
        feuille.column_dimensions[lettre].width = min(max(largeur, 10), 45)
        if nom in COLONNES_FCFA:
            for (cellule,) in feuille.iter_rows(min_row=2, min_col=i, max_col=i):
                cellule.number_format = FORMAT_FCFA
        elif "(%)" in str(nom):
            for (cellule,) in feuille.iter_rows(min_row=2, min_col=i, max_col=i):
                cellule.number_format = FORMAT_POURCENT
        elif nom in ("Date", "Mois", "Livrée le"):
            for (cellule,) in feuille.iter_rows(min_row=2, min_col=i, max_col=i):
                cellule.number_format = "dd/mm/yyyy" if nom != "Mois" else "mm/yyyy"
    if unites:  # synthèse : chaque ligne a son unité (FCFA, %, nombre)
        for rang, unite in enumerate(unites, start=2):
            fmt = {"fcfa": FORMAT_FCFA, "pct": FORMAT_POURCENT, "nombre": "0"}[unite]
            for colonne in (2, 3):
                feuille.cell(rang, colonne).number_format = fmt


def excel(db: Session, kpi: Kpi) -> bytes:
    # Deux `with` imbriqués, refermés dans l'ordre inverse de leur ouverture : le classeur
    # d'abord (il écrit ses dernières données dans le tampon), puis le tampon. Le contenu
    # est lu AVANT la fermeture du tampon : après, getvalue() lèverait ValueError.
    with BytesIO() as tampon:
        with pd.ExcelWriter(tampon, engine="openpyxl") as classeur:
            for nom, df in _feuilles(db, kpi).items():
                df.to_excel(classeur, sheet_name=nom, index=False)
                unites = [u for _, _, u in SYNTHESE] if nom == "Synthèse" else None
                _mettre_en_forme(classeur.sheets[nom], df, unites)
            classeur.book.properties.title = (
                f"Rapport EM2D Innovation du {kpi.periode.debut:%d/%m/%Y}"
                f" au {kpi.periode.fin:%d/%m/%Y}"
            )
        return tampon.getvalue()


# --- PDF ------------------------------------------------------------------------------------


def _valeur(unite: str, valeur: Decimal | None) -> str:
    if valeur is None:
        return "-"
    if unite == "fcfa":
        return pdf.fcfa(valeur)
    if unite == "pct":
        return f"{valeur:.1f} %".replace(".", ",")
    return f"{int(valeur)}"


def _evolution(valeur: Decimal | None) -> str:
    if valeur is None:
        return "-"
    return (f"+{valeur:.1f} %" if valeur > 0 else f"{valeur:.1f} %").replace(".", ",")


def _titre(document, texte: str) -> None:
    # Un titre ne reste jamais seul en bas de page : il faut la place d'un tableau
    if document.get_y() > document.h - 60:
        document.add_page()
    else:
        document.ln(5)
    document.set_font("Helvetica", "B", 12)
    document.set_text_color(*pdf.BRUN)
    document.cell(180, 8, pdf._t(texte), new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def rapport_pdf(db: Session, kpi: Kpi, vendeur: dict) -> bytes:
    p = kpi.periode
    document = pdf._Page(vendeur, "Rapport de gestion", datetime.now(UTC))
    document.add_page()
    pdf._entete(
        document,
        "Rapport",
        [
            "Rapport de gestion",
            f"Du {p.debut:%d/%m/%Y} au {p.fin:%d/%m/%Y} ({p.jours} jours)",
            f"Comparé au {p.precedente_debut:%d/%m/%Y} - {p.precedente_fin:%d/%m/%Y}",
        ],
    )
    document.set_y(42)
    _titre(document, "Synthèse")
    pdf._tableau(
        document,
        ["Indicateur", "Période", "Précédente", "Évolution"],
        [
            [
                libelle,
                _valeur(u, getattr(kpi, c).valeur),
                _valeur(u, getattr(kpi, c).precedente),
                _evolution(getattr(kpi, c).evolution_pct),
            ]
            for c, libelle, u in SYNTHESE
        ],  # fmt: skip
        (70, 40, 40, 30),
        ("LEFT", "RIGHT", "RIGHT", "RIGHT"),
    )
    document.set_font("Helvetica", "I", 8)
    document.set_text_color(*pdf.GRIS)
    document.multi_cell(
        180, 4.5,
        pdf._t("Résultat estimé = marge brute + revenus divers - charges. Estimation de "
               "gestion : ni amortissements ni impôts. Encaissements en TTC, le reste en HT."),
        new_x=XPos.LMARGIN, new_y=YPos.NEXT,
    )  # fmt: skip

    s = kpi.stock
    _titre(document, "Stock, créances et devis")
    pdf._tableau(
        document,
        ["Indicateur", "Valeur"],
        [
            ["Valeur du stock (coût moyen)", pdf.fcfa(s.valeur)],
            ["Produits en rupture / sous le seuil", f"{s.ruptures} / {s.stock_bas}"],
            [
                "Rotation annuelle du stock",
                "-"
                if s.rotation_annuelle is None
                else f"{s.rotation_annuelle:.1f} fois".replace(".", ","),
            ],
            [
                "Jours de stock",
                "-" if s.jours_de_stock is None else f"{int(s.jours_de_stock)} jours",
            ],
            [
                "Créances clients (livré, non payé)",
                f"{pdf.fcfa(kpi.creances.total)} ({kpi.creances.nombre} commande(s))",
            ],
            *[
                [f"   dont {t.tranche.replace('plus-90', 'plus de 90')} jours", pdf.fcfa(t.montant)]
                for t in kpi.creances.tranches
                if t.nombre
            ],
            ["Devis émis / acceptés", f"{kpi.devis.emis} / {kpi.devis.acceptes}"],
        ],  # fmt: skip
        (110, 70),
        ("LEFT", "RIGHT"),
    )

    if kpi.par_categorie:
        _titre(document, "Ventes par rayon")
        pdf._tableau(
            document,
            ["Rayon", "CA HT", "Marge brute"],
            [[r.categorie, pdf.fcfa(r.ca_ht), pdf.fcfa(r.marge_brute)] for r in kpi.par_categorie],
            (90, 45, 45),
            ("LEFT", "RIGHT", "RIGHT"),
        )
    if kpi.top_produits:
        _titre(document, "Produits les plus vendus")
        pdf._tableau(
            document,
            ["Produit", "Qté", "CA HT", "Marge"],
            [
                [t.nom, str(t.quantite), pdf.fcfa(t.ca_ht), pdf.fcfa(t.marge_brute)]
                for t in kpi.top_produits
            ],  # fmt: skip
            (90, 16, 37, 37),
            ("LEFT", "RIGHT", "RIGHT", "RIGHT"),
        )
    _titre(document, "Douze derniers mois")
    pdf._tableau(
        document,
        ["Mois", "CA HT", "Marge brute", "Charges"],
        [
            [f"{m.mois:%m/%Y}", pdf.fcfa(m.ca_ht), pdf.fcfa(m.marge_brute), pdf.fcfa(m.charges)]
            for m in kpi.mois
        ],  # fmt: skip
        (45, 45, 45, 45),
        ("LEFT", "RIGHT", "RIGHT", "RIGHT"),
    )
    return bytes(document.output())
