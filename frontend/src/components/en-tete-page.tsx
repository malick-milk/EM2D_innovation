import type { ReactNode } from "react";
import { ICONES_RUBRIQUES, type Rubrique } from "@/lib/icones";

/**
 * En-tête des pages du back-office : l'icône de la rubrique (la même que dans le
 * menu), le titre, une phrase d'explication et les actions principales à droite.
 */
export function EnTetePage({
  rubrique,
  titre,
  description,
  actions,
}: {
  rubrique: Rubrique;
  titre: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  const Icone = ICONES_RUBRIQUES[rubrique];
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-100 text-orange-700">
          <Icone className="size-5" />
        </span>
        <div className="min-w-0">
          <h1 className="text-2xl font-bold">{titre}</h1>
          {description && <p className="mt-0.5 max-w-3xl text-ink-muted">{description}</p>}
        </div>
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
