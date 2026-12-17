import type { ComponentProps } from "react";
import { ICONES } from "@/lib/icones";
import { cn } from "@/lib/utils";

/**
 * Texte d'erreur ou de succès précédé de son icône Lucide (cercle « ! » ou coche).
 * La couleur ne porte jamais seule le sens : l'icône et le mot le disent aussi.
 */
export function TexteEtat({ type, className, children, ...props }: { type: "erreur" | "succes" } & ComponentProps<"p">) {
  const Icone = type === "erreur" ? ICONES.erreur : ICONES.succes;
  return (
    <p className={cn("flex items-start gap-1.5 font-semibold", type === "erreur" ? "text-danger" : "text-success", className)} {...props}>
      <Icone aria-hidden className="mt-[0.2em] size-[1.1em] shrink-0" />
      <span>{children}</span>
    </p>
  );
}
