/**
 * Briques communes des tableaux de bord (Finances, Audience) : même tuile, même
 * flèche d'évolution, mêmes barres. Un indicateur se lit de la même façon partout.
 */
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { aujourdhuiDakar, formatEvolution, formatPrix } from "@/lib/format";
import { ICONES } from "@/lib/icones";
import type { Comparaison } from "@/lib/types";
import { cn } from "@/lib/utils";

export type Format = "fcfa" | "entier" | "pourcent" | "decimal";

const DECIMAL = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });

/** Une valeur de l'API (texte décimal) dans le format demandé. */
export function formater(valeur: string | number, format: Format): string {
  const n = Number(valeur);
  switch (format) {
    case "fcfa":
      return formatPrix(String(valeur));
    case "entier":
      return Math.round(n).toLocaleString("fr-FR");
    case "pourcent":
      return `${DECIMAL.format(n)} %`;
    case "decimal":
      return DECIMAL.format(n);
  }
}

/** Raccourcis de période, calculés sur la date du jour à Dakar. */
function raccourcis(): { libelle: string; debut: string; fin: string }[] {
  const jour = aujourdhuiDakar();
  const [a, m, j] = jour.split("-").map(Number);
  const iso = (annee: number, mois: number, d: number) => new Date(Date.UTC(annee, mois - 1, d)).toISOString().slice(0, 10);
  return [
    { libelle: "7 derniers jours", debut: iso(a, m, j - 6), fin: jour },
    { libelle: "30 derniers jours", debut: iso(a, m, j - 29), fin: jour },
    { libelle: "Ce mois", debut: iso(a, m, 1), fin: jour },
    { libelle: "Mois dernier", debut: iso(a, m - 1, 1), fin: iso(a, m, 0) }, // jour 0 = dernier jour du mois d'avant
    { libelle: "Cette année", debut: iso(a, 1, 1), fin: jour },
    { libelle: "12 derniers mois", debut: iso(a, m - 11, 1), fin: jour },
  ];
}

/** Liens « 7 derniers jours », « Ce mois »… : la période reste dans l'URL. */
export function RaccourcisPeriode({ base, debut, fin }: { base: string; debut: string; fin: string }) {
  return (
    <nav aria-label="Périodes rapides" className="mt-3 flex flex-wrap gap-2">
      {raccourcis().map((r) => {
        const actif = r.debut === debut && r.fin === fin;
        return (
          <Link
            key={r.libelle}
            href={`${base}?${new URLSearchParams({ debut: r.debut, fin: r.fin })}`}
            aria-current={actif ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
              actif ? "border-orange-700 bg-orange-700 text-white" : "border-border bg-white hover:bg-orange-100",
            )}
          >
            {r.libelle}
          </Link>
        );
      })}
    </nav>
  );
}

/** Variation vs période précédente : flèche + signe + couleur (jamais la couleur seule). */
export function Evolution({ c, hausseMauvaise = false, neutre = false, sombre = false }: { c: Comparaison; hausseMauvaise?: boolean; neutre?: boolean; sombre?: boolean }) {
  if (c.evolution_pct === null) {
    return <p className={cn("text-sm", sombre ? "text-white/70" : "text-ink-muted")}>Pas de comparaison (période précédente à 0)</p>;
  }
  const n = Number(c.evolution_pct);
  const Fleche = n > 0 ? ICONES.hausse : n < 0 ? ICONES.baisse : ICONES.stable;
  const bon = n === 0 || neutre ? null : (n > 0) !== hausseMauvaise;
  const couleur = bon === null ? (sombre ? "text-white/80" : "text-ink-muted") : bon ? (sombre ? "text-white" : "text-success") : sombre ? "text-orange-clair" : "text-danger";
  return (
    <p className={cn("text-sm font-semibold", couleur)}>
      <Fleche aria-hidden className="mr-0.5 inline size-4 align-[-0.2em]" />
      {formatEvolution(c.evolution_pct)} <span className={cn("font-normal", sombre ? "text-white/70" : "text-ink-muted")}>vs période précédente</span>
    </p>
  );
}

export function Tuile({
  libelle,
  icone: Icone,
  c,
  detail,
  format = "fcfa",
  hausseMauvaise = false,
  neutre = false,
}: {
  libelle: string;
  icone: LucideIcon;
  c: Comparaison;
  detail?: string;
  format?: Format;
  hausseMauvaise?: boolean;
  neutre?: boolean;
}) {
  return (
    <li className="rounded-xl bg-white p-5">
      <p className="flex items-center justify-between gap-2 text-sm text-ink-muted">
        {libelle}
        <span aria-hidden className="grid size-8 place-items-center rounded-lg bg-sable-100 text-orange-700">
          <Icone className="size-4" />
        </span>
      </p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{formater(c.valeur, format)}</p>
      <Evolution c={c} hausseMauvaise={hausseMauvaise} neutre={neutre} />
      {detail && <p className="mt-1 text-sm text-ink-muted">{detail}</p>}
    </li>
  );
}

/** Barres horizontales (une seule série : une seule couleur), valeur au bout. */
export function Barres({
  lignes,
  vide,
  garderZeros = false,
  format = "fcfa",
  echelle,
}: {
  lignes: { nom: string; valeur: number; detail: string; alerte?: boolean; icone?: LucideIcon }[];
  vide?: string;
  garderZeros?: boolean;
  format?: Format;
  /** Valeur d'une barre pleine. Par défaut la plus grande valeur ; 100 pour des parts d'un tout. */
  echelle?: number;
}) {
  const affichees = garderZeros ? lignes : lignes.filter((l) => l.valeur > 0);
  if (affichees.length === 0) return <p className="mt-4 text-ink-muted">{vide}</p>;
  const max = echelle ?? Math.max(...affichees.map((l) => l.valeur), 1);
  return (
    <ul className="mt-4 space-y-3">
      {affichees.map(({ nom, valeur, detail, alerte, icone: Icone }) => (
        <li key={nom}>
          <div className="flex justify-between gap-3 text-sm">
            <span className="flex items-center gap-2 font-semibold">
              {Icone && <Icone aria-hidden className="size-4 text-ink-muted" />}
              {nom}
              {alerte && valeur > 0 && (
                <span className="ml-2 inline-flex items-center gap-1 font-semibold text-danger">
                  <ICONES.erreur aria-hidden className="size-4" />à relancer
                </span>
              )}
            </span>
            <span className="text-right text-ink-muted">{detail}</span>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <div className="h-3 flex-1 rounded-r bg-sable-100">
              {valeur > 0 && <div className="h-3 rounded-r bg-serie-1" style={{ width: `${Math.max(1, (valeur / max) * 100)}%` }} />}
            </div>
            <span className="w-20 shrink-0 text-right text-sm font-semibold whitespace-nowrap tabular-nums sm:w-28">{formater(valeur, format)}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
