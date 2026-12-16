/**
 * Classes Tailwind partagées (DESIGN_SYSTEM.md §5).
 *
 * Même principe que Shadcn/UI : un composant = des classes Tailwind et des
 * « variantes ». Pour les nouveaux écrans,
 * préférer les composants shadcn (button.tsx, input.tsx…). classesBouton reste
 * utile pour styler un <Link> comme un bouton dans le code existant.
 */

import { cn } from "@/lib/utils";

/*
 * cn vient de shadcn : il ignore les valeurs vides ET résout les conflits Tailwind.
 * cn("px-6", "px-4") -> "px-4" (la dernière gagne), là où une simple concaténation
 * laisserait les deux classes et le résultat dépendrait de l'ordre dans le CSS.
 */
export { cn };

const BASE_BOUTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTES_BOUTON = {
  primaire: "bg-orange-700 text-white hover:bg-orange-800",
  secondaire: "border border-border bg-white text-brun hover:bg-orange-100",
  promo: "bg-orange-700 text-white hover:bg-orange-800",
  danger: "bg-danger text-white hover:opacity-90",
  discret: "text-orange-700 underline underline-offset-4 hover:text-orange-800 px-0 min-h-0",
} as const;

export type VarianteBouton = keyof typeof VARIANTES_BOUTON;

export function classesBouton(variante: VarianteBouton = "primaire", petit = false): string {
  return cn(BASE_BOUTON, VARIANTES_BOUTON[variante], petit && "min-h-9 px-4 text-sm");
}

export const CLASSES_CHAMP =
  "mt-1 block w-full rounded-lg border border-trait bg-white px-3 py-2 text-brun placeholder:text-ink-muted focus:border-orange-700 focus:outline-2 focus:outline-orange-700/30 aria-invalid:border-danger";

export const CLASSES_LIBELLE = "block text-sm font-semibold text-brun";
