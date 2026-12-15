/** Mise en forme commune (DESIGN_SYSTEM.md §3 : « 65 000 FCFA »). */

const FORMAT_PRIX = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });

/** "65000.00" -> "65 000 FCFA". Le FCFA s'affiche sans décimales. */
export function formatPrix(montant: string): string {
  return `${FORMAT_PRIX.format(Number(montant))} FCFA`;
}

const FORMAT_DATE = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Dakar",
});

export function formatDate(iso: string): string {
  return FORMAT_DATE.format(new Date(iso));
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
