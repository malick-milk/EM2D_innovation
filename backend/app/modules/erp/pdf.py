"""PDF d'une facture ou d'un avoir, avec fpdf2 (bibliothèque en pur Python).

Le PDF est FABRIQUÉ À LA DEMANDE à partir de la ligne `factures` et des lignes de la
commande, toutes deux figées par la base. On ne stocke donc aucun fichier : deux
téléchargements donnent le même document.

Ce que le PDF n'imprime PAS : l'état des paiements. Il change dans le temps (acompte,
puis solde), alors qu'une facture émise ne change jamais.

Police : Helvetica, intégrée à tout lecteur PDF. Elle ne connaît que l'alphabet
latin-1 (é, à, ç, « », ² oui ; ’ … – non) : `_t()` remplace les rares caractères hors
de cet alphabet avant l'écriture.
"""

from datetime import UTC, datetime, time
from decimal import ROUND_HALF_UP, Decimal

from fpdf import FPDF
from fpdf.enums import XPos, YPos
from fpdf.fonts import FontFace

from app.core.montant_lettres import montant_en_lettres
from app.modules.erp.models import Facture

# Couleurs de la marque (D-024, DESIGN_SYSTEM §2), en RVB
BRUN = (43, 30, 23)  # #2b1e17 : texte et bandeaux
ORANGE_700 = (185, 59, 21)  # #b93b15 : sous-titre du logo, titre d'un avoir (lisible)
ORANGE = (228, 87, 46)  # #e4572e : carré du logo (décor)
GRIS = (107, 90, 78)  # #6b5a4e : texte secondaire
FILET = (230, 220, 205)  # #e6dccd
FOND = (251, 246, 238)  # #fbf6ee : crème, une ligne sur deux

REMPLACEMENTS = str.maketrans(
    {
        "’": "'",
        "‘": "'",
        "“": '"',
        "”": '"',
        "–": "-",
        "—": "-",
        "…": "...",
        " ": " ",
        "œ": "oe",
        "Œ": "OE",
        "€": "EUR",
    }
)


def _t(texte: str | None) -> str:
    """Texte prêt pour Helvetica (latin-1) ; un caractère inconnu devient « ? »."""
    propre = (texte or "").translate(REMPLACEMENTS)
    return propre.encode("latin-1", "replace").decode("latin-1")


def fcfa(montant: Decimal) -> str:
    """84100 -> « 84 100 FCFA ». Espace insécable : le montant ne se coupe jamais."""
    entier = int(montant.quantize(Decimal("1"), rounding=ROUND_HALF_UP))
    return f"{entier:,}".replace(",", "\xa0") + "\xa0FCFA"


def telephone_lisible(numero: str | None) -> str | None:
    """+221775551234 -> « +221 77 555 12 34 » (numéros sénégalais) ; autres : inchangés."""
    if numero and numero.startswith("+221") and len(numero) == 13:
        n = numero[4:]
        return f"+221 {n[:2]} {n[2:5]} {n[5:7]} {n[7:]}"
    return numero


def _quantite(valeur: Decimal) -> str:
    return f"{valeur.normalize():f}"


class _Document(FPDF):
    def __init__(self, facture: Facture) -> None:
        super().__init__(format="A4")
        self.facture = facture
        self.set_margins(15, 15, 15)
        self.set_auto_page_break(auto=True, margin=22)
        vendeur = facture.vendeur_snapshot
        self.set_title(_t(f"{self.titre()} {facture.numero}"))
        self.set_author(_t(vendeur["nom"]))
        # Date du PDF = date d'émission : le fichier ne « rajeunit » pas à chaque téléchargement
        self.set_creation_date(datetime.combine(facture.date_emission, time(12), UTC))

    def titre(self) -> str:
        return "Avoir" if self.facture.type_facture == "avoir" else "Facture"

    def footer(self) -> None:  # appelé par fpdf2 en bas de chaque page
        vendeur = self.facture.vendeur_snapshot
        self.set_y(-15)
        self.set_draw_color(*FILET)
        self.line(15, self.get_y(), 195, self.get_y())
        self.set_font("Helvetica", size=7.5)
        self.set_text_color(*GRIS)
        legal = f"{vendeur['nom']} · NINEA {vendeur['ninea']} · RCCM {vendeur['rccm']}"
        self.cell(150, 8, _t(legal))
        self.cell(30, 8, f"Page {self.page_no()}/{{nb}}", align="R")


def _logo(pdf: FPDF, x: float, y: float) -> None:
    """Le logo EM²D (D-020, couleurs D-024) redessiné avec les formes de base du PDF."""
    pdf.set_xy(x, y)
    pdf.set_font("Helvetica", "B", 24)
    pdf.set_text_color(*BRUN)
    largeur_em = pdf.get_string_width("EM")
    pdf.cell(largeur_em, 10, "EM")
    cote = 4.4  # 0,42 x la taille du mot (24 pt ~ 10,5 mm de corps)
    carre_x = x + largeur_em + 0.9
    pdf.set_fill_color(*ORANGE)
    pdf.rect(carre_x, y + 1.3, cote, cote, style="F", round_corners=True, corner_radius=1)
    pdf.set_font("Helvetica", "B", 9)
    pdf.set_text_color(255, 255, 255)
    pdf.set_xy(carre_x, y + 1.3)
    pdf.cell(cote, cote, "2", align="C")
    pdf.set_font("Helvetica", "B", 24)
    pdf.set_text_color(*BRUN)
    pdf.set_xy(carre_x + cote + 0.7, y)
    pdf.cell(pdf.get_string_width("D"), 10, "D")
    pdf.set_xy(x, y + 9.5)
    pdf.set_font("Helvetica", "B", 6.5)
    pdf.set_text_color(*ORANGE_700)
    pdf.set_char_spacing(2.2)
    pdf.cell(40, 3, "INNOVATION")
    pdf.set_char_spacing(0)


def _bloc(pdf: FPDF, x: float, y: float, titre: str, lignes: list[str]) -> float:
    pdf.set_xy(x, y)
    pdf.set_font("Helvetica", "B", 8)
    pdf.set_text_color(*GRIS)
    pdf.cell(85, 5, _t(titre.upper()), new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_text_color(*BRUN)
    for i, ligne in enumerate(texte for texte in lignes if texte):
        pdf.set_font("Helvetica", "B" if i == 0 else "", 10 if i == 0 else 9)
        pdf.set_x(x)
        pdf.multi_cell(85, 4.8, _t(ligne), new_x=XPos.LEFT, new_y=YPos.NEXT)
    return pdf.get_y()


def generer(facture: Facture) -> bytes:
    pdf = _Document(facture)
    pdf.add_page()
    vendeur, client, commande = facture.vendeur_snapshot, facture.client_snapshot, facture.commande

    # --- En-tête : logo à gauche, type et numéro à droite ---------------------------
    _logo(pdf, 15, 15)
    pdf.set_xy(110, 14)
    pdf.set_font("Helvetica", "B", 20)
    pdf.set_text_color(*(ORANGE_700 if facture.type_facture == "avoir" else BRUN))
    pdf.cell(85, 9, pdf.titre().upper(), align="R", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", size=9.5)
    pdf.set_text_color(*BRUN)
    infos = [
        f"N° {facture.numero}",
        f"Date : {facture.date_emission:%d/%m/%Y}",
        f"Commande : {commande.numero}",
    ]
    if facture.date_echeance:
        infos.append(f"Échéance : {facture.date_echeance:%d/%m/%Y}")
    for ligne in infos:
        pdf.set_x(110)
        pdf.cell(85, 5, _t(ligne), align="R", new_x=XPos.LEFT, new_y=YPos.NEXT)

    # --- Vendeur et client --------------------------------------------------------
    haut = 44
    bas_vendeur = _bloc(
        pdf,
        15,
        haut,
        "Vendeur",
        [
            vendeur["nom"],
            vendeur["adresse"],
            vendeur["telephone"] and f"Tél. {vendeur['telephone']}",
            vendeur["email"],
            f"NINEA : {vendeur['ninea']}",
            f"RCCM : {vendeur['rccm']}",
        ],
    )
    nom_client = client.get("raison_sociale") or client["nom"]
    adresse = ", ".join(p for p in (client.get("adresse"), client.get("ville")) if p)
    bas_client = _bloc(
        pdf,
        110,
        haut,
        "Facturé à",
        [
            nom_client,
            client.get("raison_sociale") and f"À l'attention de {client['nom']}",
            client.get("ninea") and f"NINEA : {client['ninea']}",
            adresse,
            client.get("telephone") and f"Tél. {telephone_lisible(client['telephone'])}",
            client.get("email"),
        ],
    )
    pdf.set_y(max(bas_vendeur, bas_client) + 6)

    if facture.type_facture == "avoir":
        origine = facture.facture_origine
        pdf.set_fill_color(252, 232, 223)  # orange-100
        pdf.set_text_color(*BRUN)
        pdf.set_font("Helvetica", size=9.5)
        pdf.multi_cell(
            180,
            5.5,
            _t(
                f"Avoir annulant la facture {origine.numero} du "
                f"{origine.date_emission:%d/%m/%Y}. Motif : {facture.motif}"
            ),
            fill=True,
            padding=2,
            new_x=XPos.LMARGIN,
            new_y=YPos.NEXT,
        )
        pdf.ln(4)

    # --- Lignes ---------------------------------------------------------------------
    pdf.set_font("Helvetica", size=9)
    pdf.set_draw_color(*FILET)
    pdf.set_text_color(*BRUN)
    # Le remplissage est un état du document : on le fixe ici, sinon l'orange
    # du logo déborderait sur les lignes.
    pdf.set_fill_color(*FOND)
    with pdf.table(
        cell_fill_color=FOND,
        cell_fill_mode="ROWS",  # une ligne sur deux en gris clair : lecture plus facile
        col_widths=(88, 14, 30, 14, 34),
        text_align=("LEFT", "RIGHT", "RIGHT", "RIGHT", "RIGHT"),
        headings_style=FontFace(emphasis="BOLD", color=(255, 255, 255), fill_color=BRUN),
        line_height=6.5,
        borders_layout="HORIZONTAL_LINES",
        padding=1.5,
    ) as tableau:
        tableau.row(["Désignation", "Qté", "Prix unit. HT", "TVA", "Total HT"])
        for ligne in commande.lignes:
            tableau.row(
                [
                    _t(ligne.libelle),
                    _quantite(ligne.quantite),
                    fcfa(ligne.prix_unitaire_ht),
                    f"{ligne.taux_tva.normalize():f} %",
                    fcfa(ligne.total_ht),
                ]
            )

    # --- Totaux ---------------------------------------------------------------------
    pdf.ln(4)
    totaux = [
        ("Sous-total HT", facture.sous_total_ht),
        ("TVA", facture.total_tva),
        ("Livraison", facture.frais_livraison),
    ]
    for libelle, montant in totaux:
        pdf.set_x(115)
        pdf.set_font("Helvetica", size=9.5)
        pdf.cell(45, 6, libelle)
        pdf.cell(35, 6, fcfa(montant), align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_x(115)
    pdf.set_fill_color(*BRUN)
    pdf.set_text_color(255, 255, 255)
    pdf.set_font("Helvetica", "B", 11)
    pdf.cell(45, 9, "  Total TTC", fill=True)
    pdf.cell(
        35,
        9,
        fcfa(facture.total_ttc) + "  ",
        align="R",
        fill=True,
        new_x=XPos.LMARGIN,
        new_y=YPos.NEXT,
    )

    # --- Montant en lettres et mentions -----------------------------------------
    pdf.ln(6)
    pdf.set_text_color(*BRUN)
    pdf.set_font("Helvetica", size=9.5)
    verbe = (
        "Arrêté le présent avoir"
        if facture.type_facture == "avoir"
        else ("Arrêtée la présente facture")
    )
    phrase = f"{verbe} à la somme de : {montant_en_lettres(facture.total_ttc)}."
    pdf.multi_cell(180, 5.5, _t(phrase), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    if vendeur.get("mention_tva"):
        pdf.ln(2)
        pdf.set_font("Helvetica", "I", 8.5)
        pdf.set_text_color(*GRIS)
        pdf.multi_cell(180, 5, _t(vendeur["mention_tva"]), new_x=XPos.LMARGIN, new_y=YPos.NEXT)

    return bytes(pdf.output())
