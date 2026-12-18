/** Mise en forme commune (DESIGN_SYSTEM.md §3 : « 65 000 FCFA »). */

const FORMAT_PRIX = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** "65000.00" -> "65 000 FCFA". Le FCFA s'affiche sans décimales. */
export function formatPrix(montant: string): string {
  return `${formatMontant(montant)} FCFA`;
}

/** "65000.00" -> "65 000" : le montant seul, quand « FCFA » est affiché à part (plus petit). */
export function formatMontant(montant: string): string {
  return FORMAT_PRIX.format(Number(montant));
}

const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Dakar",
});

export function formatDate(iso: string): string {
  return FORMAT_DATE.format(new Date(iso));
}

/** "2026-12-15" (date sans heure, ex. date d'une facture) -> "15 déc. 2026". */
export function formatJour(jour: string): string {
  const [annee, mois, date] = jour.split("-").map(Number);
  // Midi UTC : la date ne peut pas glisser d'un jour, quel que soit le fuseau du serveur
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeZone: "Africa/Dakar" }).format(
    new Date(Date.UTC(annee, mois - 1, date, 12)),
  );
}

/** Lecture d'un paramètre d'URL qui peut être absent, unique ou répété. */
export function parametre(valeur: string | string[] | undefined): string | undefined {
  return Array.isArray(valeur) ? valeur[0] : valeur;
}

/** Libellés des statuts de commande, tels que le client et l'équipe les lisent. */
export const LIBELLES_STATUT = {
  en_attente: "En attente de confirmation",
  confirmee: "Confirmée",
  preparee: "En préparation",
  expediee: "En livraison",
  livree: "Livrée",
  annulee: "Annulée",
} as const;

/** Libellé du BOUTON qui fait passer à ce statut (back-office). */
export const ACTIONS_STATUT = {
  en_attente: "Remettre en attente",
  confirmee: "Confirmer la commande",
  preparee: "Marquer « en préparation »",
  expediee: "Remettre au livreur",
  livree: "Marquer comme livrée",
  annulee: "Annuler la commande",
} as const;

/** Étapes affichées dans la frise de suivi (l'annulation est un cas à part). */
export const ETAPES_COMMANDE = ["en_attente", "confirmee", "preparee", "expediee", "livree"] as const;

/** "Dakar", frais 2000, seuil 300000 -> "2 000 FCFA · offerte dès 300 000 FCFA". */
export function descriptionZone(zone: { frais: string; seuil_gratuite: string | null; delai_jours: number }): string {
  const frais = Number(zone.frais) === 0 ? "Livraison offerte" : formatPrix(zone.frais);
  const seuil = zone.seuil_gratuite ? ` · offerte dès ${formatPrix(zone.seuil_gratuite)}` : "";
  const delai = zone.delai_jours <= 1 ? "24 h" : `${zone.delai_jours} jours`;
  return `${frais}${seuil} · ${delai}`;
}

/** État du paiement d'une commande (résumé calculé par l'API). */
export const LIBELLES_PAIEMENT = {
  non_paye: "Non payée",
  partiel: "Payée en partie",
  paye: "Payée",
  rembourse: "Remboursée",
} as const;

/** Moyens de paiement, tels que l'équipe et le client les lisent. */
export const MOYENS_PAIEMENT = {
  especes_livraison: "Espèces à la livraison",
  wave: "Wave",
  orange_money: "Orange Money",
  virement: "Virement",
  cheque: "Chèque",
  carte: "Carte bancaire",
} as const;

// --- Étape 4 : stock et achats ------------------------------------------------------

export const LIBELLES_MOUVEMENT = {
  stock_initial: "Stock initial",
  entree_achat: "Réception fournisseur",
  sortie_vente: "Vente",
  annulation_vente: "Vente annulée",
  ajustement: "Ajustement",
  retour_client: "Retour client",
  retour_fournisseur: "Retour fournisseur",
} as const;

/** Mouvements saisis à la main (les autres naissent d'une vente ou d'un achat). */
export const MOUVEMENTS_MANUELS = {
  ajustement: "Ajustement (+ ou −), motif obligatoire",
  retour_client: "Retour client (remise en stock)",
  retour_fournisseur: "Retour fournisseur (sortie)",
} as const;

export const LIBELLES_BON = {
  brouillon: "Brouillon",
  envoye: "Envoyé",
  partiellement_recu: "Reçu en partie",
  recu: "Reçu",
  annule: "Annulé",
} as const;

/** "+5" / "−3" : le signe d'une quantité, avec le vrai signe moins typographique. */
export function quantiteSignee(n: number): string {
  return n > 0 ? `+${n}` : `−${Math.abs(n)}`;
}

// --- Étape 5 : gestion -------------------------------------------------------------

export const LIBELLES_DEVIS = {
  brouillon: "Brouillon",
  envoye: "Envoyé",
  accepte: "Accepté",
  refuse: "Refusé",
  expire: "Expiré",
} as const;

export const MOYENS_DEPENSE = {
  especes: "Espèces",
  wave: "Wave",
  orange_money: "Orange Money",
  carte: "Carte bancaire",
  virement: "Virement",
  cheque: "Chèque",
} as const;

export const NATURES_REVENU = {
  subvention: "Subvention",
  apport: "Apport de l'exploitant",
  exceptionnel: "Produit exceptionnel",
  autre: "Autre",
} as const;

export const LIBELLES_TRANCHE = {
  "0-30": "0 à 30 jours",
  "31-60": "31 à 60 jours",
  "61-90": "61 à 90 jours",
  "plus-90": "Plus de 90 jours",
} as const;

/** Date du jour à Dakar au format AAAA-MM-JJ (valeur d'un <input type="date">). */
export function aujourdhuiDakar(): string {
  // en-CA écrit les dates « 2026-12-17 » : exactement le format ISO attendu
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Dakar" }).format(new Date());
}

/** Une période valide d'URL (?debut=…&fin=…), sinon rien : l'API prend alors le mois en cours. */
export function lirePeriode(debut?: string, fin?: string): { debut?: string; fin?: string } {
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  return {
    ...(debut && iso.test(debut) && { debut }),
    ...(fin && iso.test(fin) && { fin }),
  };
}

/** "12.5" -> "+12,5 %", "-3" -> "−3 %". */
export function formatEvolution(pct: string): string {
  const n = Number(pct);
  const texte = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(Math.abs(n));
  return `${n > 0 ? "+" : n < 0 ? "−" : ""}${texte} %`;
}
