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
