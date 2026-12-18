import { cn } from "@/lib/utils";
import type { Disponibilite as Etat } from "@/lib/types";

const LIBELLES: Record<Etat, (n: number | null) => string> = {
  en_stock: () => "En stock",
  stock_limite: (n) => `Plus que ${n} en stock`,
  rupture: () => "Rupture de stock",
};

const COULEURS: Record<Etat, string> = {
  en_stock: "text-success",
  stock_limite: "text-warning",
  rupture: "text-danger",
};

/**
 * Disponibilité d'un produit (D-022). Le sens passe par le TEXTE, la couleur
 * et la pastille ne font que le souligner (WCAG 1.4.1 : jamais la couleur seule).
 */
export function Disponibilite({
  etat,
  restant,
  className,
  compact = false,
}: {
  etat: Etat;
  restant: number | null;
  className?: string;
  /** Cartes produit sur deux colonnes (téléphone) : texte plus petit sous 640 px */
  compact?: boolean;
}) {
  return (
    <p className={cn("flex items-center gap-2 font-semibold", compact ? "text-xs sm:text-sm" : "text-sm", COULEURS[etat], className)}>
      <span aria-hidden className="size-2 shrink-0 rounded-full bg-current" />
      {LIBELLES[etat](restant)}
    </p>
  );
}
