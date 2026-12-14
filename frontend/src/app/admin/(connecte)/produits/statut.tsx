import type { ProduitAdmin } from "@/lib/types";

export function Statut({ produit }: { produit: ProduitAdmin }) {
  // Toujours un mot, jamais une pastille de couleur seule (DESIGN_SYSTEM §2.4)
  if (!produit.actif) return <span className="rounded-md bg-surface px-2 py-0.5 font-semibold text-ink-muted">Archivé</span>;
  if (!produit.publie) return <span className="rounded-md bg-sand px-2 py-0.5 font-semibold">Brouillon</span>;
  return <span className="rounded-md bg-success px-2 py-0.5 font-semibold text-white">Publié</span>;
}
