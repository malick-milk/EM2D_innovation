import Link from "next/link";
import { AjoutRapide } from "@/components/ajout-rapide";
import { Disponibilite } from "@/components/disponibilite";
import { VisuelProduit } from "@/components/visuel-produit";
import { formatMontant } from "@/lib/format";
import type { ProduitResume } from "@/lib/types";

/**
 * Carte produit de la boutique (DESIGN_SYSTEM §5), sur le modèle des grands sites
 * marchands : grand visuel, nom sur deux lignes, prix bien visible, disponibilité,
 * bouton panier. Toute la carte est cliquable ; le bouton panier reste à part.
 */
export function CarteProduit({ produit }: { produit: ProduitResume }) {
  const disponible = produit.disponibilite !== "rupture";
  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-transparent bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-border hover:shadow-[0_8px_24px_rgba(43,30,23,0.10)]">
      <VisuelProduit image={produit.image} categorie={produit.categorie.slug} className="aspect-[4/3]" />
      {/* Deux cartes par ligne sur téléphone : marges et textes resserrés sous 640 px */}
      <div className="flex flex-1 flex-col p-3 sm:p-4">
        <p className="truncate text-[0.6875rem] font-semibold tracking-wide text-ink-muted uppercase sm:text-xs">
          {produit.marque ?? produit.categorie.nom}
        </p>
        <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm leading-snug font-semibold sm:min-h-[2.75rem] sm:text-base">
          {/* Le lien couvre toute la carte (after:absolute) mais reste un seul lien pour les lecteurs d'écran */}
          <Link href={`/produits/${produit.slug}`} className="after:absolute after:inset-0 group-hover:text-orange-700">
            {produit.nom}
          </Link>
        </h3>
        <Disponibilite etat={produit.disponibilite} restant={produit.stock_restant} className="mt-2" compact />
        <div className="mt-auto flex items-end justify-between gap-2 pt-3 sm:pt-4">
          <p className="leading-tight font-bold tabular-nums">
            <span className="text-base sm:text-xl">{formatMontant(produit.prix_ttc)}</span>
            <span className="ml-1 text-xs font-semibold text-ink-muted">FCFA{Number(produit.taux_tva) > 0 && " TTC"}</span>
          </p>
          {disponible && <AjoutRapide produitId={produit.id} nom={produit.nom} />}
        </div>
      </div>
    </article>
  );
}
