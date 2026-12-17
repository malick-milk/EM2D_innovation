import type { ReactNode } from "react";
import { ICONES } from "@/lib/icones";

/** Liste sans élément : une icône discrète et une phrase, jamais une case blanche. */
export function EtatVide({ children }: { children: ReactNode }) {
  const Icone = ICONES.vide;
  return (
    <span className="flex flex-col items-center gap-2 py-6 text-ink-muted">
      <Icone aria-hidden strokeWidth={1.5} className="size-8 text-trait" />
      {children}
    </span>
  );
}
