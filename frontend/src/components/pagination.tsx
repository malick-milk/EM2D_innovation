import Link from "next/link";
import { classesBouton } from "@/components/ui/classes";
import { ICONES } from "@/lib/icones";

type Props = { page: number; total: number; taille: number; lien: (page: number) => string };

export function Pagination({ page, total, taille, lien }: Props) {
  const pages = Math.max(1, Math.ceil(total / taille));
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4">
      {page > 1 && (
        <Link href={lien(page - 1)} className={classesBouton("secondaire", true)}>
          <ICONES.precedent aria-hidden className="size-4" />
          Précédente
        </Link>
      )}
      <span className="text-sm text-ink-muted">
        Page {page} sur {pages}
      </span>
      {page < pages && (
        <Link href={lien(page + 1)} className={classesBouton("secondaire", true)}>
          Suivante
          <ICONES.suivant aria-hidden className="size-4" />
        </Link>
      )}
    </nav>
  );
}
