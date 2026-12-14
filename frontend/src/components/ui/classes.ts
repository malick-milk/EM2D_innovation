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
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-6 font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu disabled:cursor-not-allowed disabled:opacity-60";

const VARIANTES_BOUTON = {
  primaire: "bg-bleu text-white hover:bg-bleu-700",
  secondaire: "border border-border bg-white text-navy hover:bg-ciel-100",
  promo: "bg-terracotta text-white hover:bg-terracotta-700",
  danger: "bg-danger text-white hover:opacity-90",
  discret: "text-bleu underline underline-offset-4 hover:text-bleu-700 px-0 min-h-0",
} as const;

export type VarianteBouton = keyof typeof VARIANTES_BOUTON;

export function classesBouton(variante: VarianteBouton = "primaire", petit = false): string {
  return cn(BASE_BOUTON, VARIANTES_BOUTON[variante], petit && "min-h-9 px-4 text-sm");
}

export const CLASSES_CHAMP =
  "mt-1 block w-full rounded-lg border border-border bg-white px-3 py-2 text-navy placeholder:text-ink-muted focus:border-bleu focus:outline-2 focus:outline-bleu/30 aria-invalid:border-danger";

export const CLASSES_LIBELLE = "block text-sm font-semibold text-navy";
