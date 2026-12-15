import Image from "next/image";
import Link from "next/link";
import { Disponibilite } from "@/components/disponibilite";
import { urlMedia } from "@/lib/api";
import { formatPrix } from "@/lib/format";
import type { ProduitResume } from "@/lib/types";

/** Carte produit de la boutique (DESIGN_SYSTEM.md §5). */
export function CarteProduit({ produit }: { produit: ProduitResume }) {
  return (
    <article className="group relative flex flex-col rounded-xl bg-white p-4 transition-shadow hover:shadow-[0_4px_16px_rgba(11,31,58,0.08)]">
      <div className="relative aspect-[4/3] overflow-hidden rounded-lg bg-cream">
        {produit.image ? (
          // unoptimized : l'image vient de l'API ; Next.js n'a pas à la retraiter
          <Image
            src={urlMedia(produit.image.url)}
            alt={produit.image.texte_alternatif}
            fill
            unoptimized
            className="object-contain p-2"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-4xl font-bold text-sand" aria-hidden>
            {produit.nom.slice(0, 1)}
          </div>
        )}
      </div>
      <p className="mt-3 text-sm text-ink-muted">{produit.categorie.nom}</p>
      <h3 className="mt-1 font-semibold">
        {/* Le lien couvre toute la carte (after:absolute) mais reste un seul lien pour les lecteurs d'écran */}
        <Link href={`/produits/${produit.slug}`} className="after:absolute after:inset-0 after:rounded-xl hover:text-bleu">
          {produit.nom}
        </Link>
      </h3>
      {produit.marque && <p className="text-sm text-ink-muted">{produit.marque}</p>}
      <p className="mt-auto pt-3 text-lg font-semibold tabular-nums">{formatPrix(produit.prix_ttc)}</p>
      <Disponibilite etat={produit.disponibilite} restant={produit.stock_restant} className="mt-1" />
    </article>
  );
}
