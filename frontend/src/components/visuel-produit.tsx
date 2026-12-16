import Image from "next/image";
import { urlMedia } from "@/lib/api";
import { visuelCategorie } from "@/lib/rayons";
import type { Image as ImageProduit } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Photo du produit, ou, en attendant la vraie photo, une illustration de sa
 * catégorie (icône sur fond pastel du rayon). Jamais une case vide : c'est ce qui
 * donnait au catalogue son air inachevé.
 */
export function VisuelProduit({
  image,
  categorie,
  taille = "carte",
  priority = false,
  className,
}: {
  image: ImageProduit | null;
  categorie: string;
  taille?: "carte" | "fiche" | "vignette";
  priority?: boolean;
  className?: string;
}) {
  if (image) {
    return (
      <div className={cn("relative overflow-hidden bg-white", className)}>
        {/* unoptimized : l'image vient de l'API ; Next.js n'a pas à la retraiter */}
        <Image
          src={urlMedia(image.url)}
          alt={image.texte_alternatif}
          fill
          unoptimized
          priority={priority}
          className={cn("object-contain transition-transform duration-300 group-hover:scale-105", taille === "fiche" ? "p-8" : "p-3")}
        />
      </div>
    );
  }
  const { icone: Icone, fond, accent } = visuelCategorie(categorie);
  return (
    <div aria-hidden className={cn("relative flex items-center justify-center overflow-hidden", fond, className)}>
      {/* Deux cercles en filigrane : du relief sans image */}
      <span className="absolute -top-1/4 -right-1/4 aspect-square w-3/4 rounded-full bg-white/40" />
      <span className="absolute -bottom-1/3 -left-1/4 aspect-square w-2/3 rounded-full bg-white/30" />
      <Icone
        strokeWidth={1.25}
        className={cn(
          "relative transition-transform duration-300 group-hover:scale-110",
          accent,
          taille === "fiche" ? "size-40" : taille === "vignette" ? "size-8" : "size-20",
        )}
      />
    </div>
  );
}
