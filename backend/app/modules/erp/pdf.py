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
from app.core.sequences import DAKAR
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


# --- Étape 5 : devis et rapport de gestion -----------------------------------------------


class _Page(FPDF):
    """Document EM2D sans facture derrière (devis, rapport) : logo, pied de page."""

    def __init__(self, vendeur: dict, titre: str, quand: datetime) -> None:
        super().__init__(format="A4")
        self.vendeur = vendeur
        self.set_margins(15, 15, 15)
        self.set_auto_page_break(auto=True, margin=22)
        self.set_title(_t(titre))
        self.set_author(_t(vendeur["nom"]))
        self.set_creation_date(quand)

    def footer(self) -> None:
        self.set_y(-15)
        self.set_draw_color(*FILET)
        self.line(15, self.get_y(), 195, self.get_y())
        self.set_font("Helvetica", size=7.5)
        self.set_text_color(*GRIS)
        legal = [self.vendeur["nom"]]
        # Avant l'obtention du NINEA et du RCCM, un devis reste possible : on
        # n'imprime que ce qui existe (une facture, elle, attend ces numéros, D-021)
        if self.vendeur.get("ninea"):
            legal.append(f"NINEA {self.vendeur['ninea']}")
        if self.vendeur.get("rccm"):
            legal.append(f"RCCM {self.vendeur['rccm']}")
        self.cell(150, 8, _t(" · ".join(legal)))
        self.cell(30, 8, f"Page {self.page_no()}/{{nb}}", align="R")


def _entete(pdf: FPDF, titre: str, infos: list[str]) -> None:
    _logo(pdf, 15, 15)
    pdf.set_xy(110, 14)
    pdf.set_font("Helvetica", "B", 20)
    pdf.set_text_color(*BRUN)
    pdf.cell(85, 9, _t(titre.upper()), align="R", new_x=XPos.LEFT, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", size=9.5)
    for ligne in infos:
        pdf.set_x(110)
        pdf.cell(85, 5, _t(ligne), align="R", new_x=XPos.LEFT, new_y=YPos.NEXT)


def _tableau(pdf: FPDF, entetes: list[str], lignes: list[list[str]], largeurs, alignements):
    pdf.set_font("Helvetica", size=9)
    pdf.set_draw_color(*FILET)
    pdf.set_text_color(*BRUN)
    pdf.set_fill_color(*FOND)
    with pdf.table(
        cell_fill_color=FOND,
        cell_fill_mode="ROWS",
        col_widths=largeurs,
        text_align=alignements,
        headings_style=FontFace(emphasis="BOLD", color=(255, 255, 255), fill_color=BRUN),
        line_height=6.5,
        borders_layout="HORIZONTAL_LINES",
        padding=1.5,
    ) as tableau:
        tableau.row([_t(e) for e in entetes])
        for ligne in lignes:
            tableau.row([_t(c) for c in ligne])


def _ligne_total(pdf: FPDF, libelle: str, montant: Decimal, fort: bool = False) -> None:
    pdf.set_x(115)
    if fort:
        pdf.set_fill_color(*BRUN)
        pdf.set_text_color(255, 255, 255)
        pdf.set_font("Helvetica", "B", 11)
        pdf.cell(45, 9, _t(f"  {libelle}"), fill=True)
        pdf.cell(35, 9, fcfa(montant) + "  ", align="R", fill=True,
                 new_x=XPos.LMARGIN, new_y=YPos.NEXT)  # fmt: skip
        pdf.set_text_color(*BRUN)
        return
    pdf.set_font("Helvetica", size=9.5)
    pdf.cell(45, 6, _t(libelle))
    pdf.cell(35, 6, fcfa(montant), align="R", new_x=XPos.LMARGIN, new_y=YPos.NEXT)


def generer_devis(devis, vendeur: dict) -> bytes:
    """PDF d'un devis. Fabriqué à la demande, comme une facture : rien n'est stocké."""
    pdf = _Page(vendeur, f"Devis {devis.numero}", devis.cree_le)
    pdf.add_page()
    _entete(
        pdf,
        "Devis",
        [
            f"N° {devis.numero}",
            f"Date : {devis.cree_le.astimezone(DAKAR):%d/%m/%Y}",
            f"Valable jusqu'au : {devis.valide_jusqu_au:%d/%m/%Y}",
        ],
    )
    client = devis.client
    adresse = ", ".join(p for p in (client.adresse, client.ville) if p)
    bas_vendeur = _bloc(
        pdf, 15, 44, "Vendeur",
        [vendeur["nom"], vendeur["adresse"],
         vendeur["telephone"] and f"Tél. {vendeur['telephone']}", vendeur["email"]],
    )  # fmt: skip
    bas_client = _bloc(
        pdf, 110, 44, "Client",
        [client.raison_sociale or client.nom,
         client.raison_sociale and f"À l'attention de {client.nom}",
         client.ninea and f"NINEA : {client.ninea}", adresse,
         client.telephone and f"Tél. {telephone_lisible(client.telephone)}", client.email],
    )  # fmt: skip
    pdf.set_y(max(bas_vendeur, bas_client) + 6)

    remise = any(ligne.remise_pct > 0 for ligne in devis.lignes)
    entetes = (
        ["Désignation", "Qté", "Prix unit. HT"]
        + (["Remise"] if remise else [])
        + ["TVA", "Total HT"]
    )
    lignes = [
        [ligne.libelle, _quantite(ligne.quantite), fcfa(ligne.prix_unitaire_ht)]
        + ([f"{ligne.remise_pct.normalize():f} %"] if remise else [])
        + [f"{ligne.taux_tva.normalize():f} %", fcfa(ligne.total_ht)]
        for ligne in devis.lignes
    ]
    largeurs = (74, 12, 28, 18, 14, 34) if remise else (88, 14, 30, 14, 34)
    alignements = ("LEFT",) + ("RIGHT",) * (len(largeurs) - 1)
    _tableau(pdf, entetes, lignes, largeurs, alignements)

    pdf.ln(4)
    _ligne_total(pdf, "Sous-total HT", devis.sous_total_ht)
    _ligne_total(pdf, "TVA", devis.total_tva)
    _ligne_total(pdf, "Total TTC", devis.total_ttc, fort=True)

    pdf.ln(6)
    pdf.set_font("Helvetica", size=9.5)
    pdf.multi_cell(
        180, 5.5,
        _t(f"Arrêté le présent devis à la somme de : {montant_en_lettres(devis.total_ttc)}."),
        new_x=XPos.LMARGIN, new_y=YPos.NEXT,
    )  # fmt: skip
    pdf.ln(2)
    pdf.set_font("Helvetica", "I", 8.5)
    pdf.set_text_color(*GRIS)
    mentions = [
        "Ce devis n'est pas une facture. Les frais de livraison éventuels sont calculés "
        "à la commande, selon la zone.",
        "Prix garantis jusqu'à la date de validité ; disponibilité confirmée à la commande.",
    ]
    if devis.notes:
        mentions.insert(0, devis.notes)
    for mention in mentions:
        pdf.multi_cell(180, 5, _t(mention), new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(8)
    pdf.set_text_color(*BRUN)
    pdf.set_font("Helvetica", size=9.5)
    pdf.cell(180, 6, _t("Bon pour accord (date, nom et signature du client) :"))
    return bytes(pdf.output())
