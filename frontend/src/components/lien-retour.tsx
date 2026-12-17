import Link from "next/link";
import type { ReactNode } from "react";
import { ICONES } from "@/lib/icones";

/** Lien « retour » en haut d'une page de détail : flèche Lucide + nom de la liste. */
export function LienRetour({ href, children }: { href: string; children: ReactNode }) {
  const Icone = ICONES.retour;
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-orange-700 underline-offset-4 hover:underline"
    >
      <Icone aria-hidden className="size-4" />
      {children}
    </Link>
  );
}
