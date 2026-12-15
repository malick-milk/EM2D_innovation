import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AjouterAuPanier } from "@/components/ajouter-au-panier";
import { Disponibilite } from "@/components/disponibilite";
import { lireProduit, urlMedia } from "@/lib/api";
import { formatPrix } from "@/lib/format";

type Params = PageProps<"/produits/[slug]">["params"];

// Titre de l'onglet et aperçu sur les réseaux sociaux (SEO)
export async function generateMetadata({ params }: PageProps<"/produits/[slug]">): Promise<Metadata> {
  const produit = await lireProduit((await params).slug);
  if (!produit) return { title: "Produit introuvable" };
  return { title: produit.nom, description: produit.description?.slice(0, 160) };
}

export default function PageProduit({ params }: PageProps<"/produits/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-6 py-10">
      <Suspense fallback={<p className="text-ink-muted">Chargement du produit…</p>}>
        <FicheProduit params={params} />
      </Suspense>
    </div>
  );
}

async function FicheProduit({ params }: { params: Params }) {
  const produit = await lireProduit((await params).slug);
  if (!produit) notFound(); // affiche not-found.tsx avec un code 404

  const [principale, ...autres] = produit.images;
  return (
    <>
      <nav aria-label="Fil d'Ariane" className="text-sm text-ink-muted">
        <Link href="/boutique" className="hover:text-bleu">
          Boutique
        </Link>{" "}
        ›{" "}
        <Link href={`/boutique?categorie=${produit.categorie.slug}`} className="hover:text-bleu">
          {produit.categorie.nom}
        </Link>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div>
          <div className="relative aspect-square overflow-hidden rounded-xl bg-cream">
            {principale ? (
              <Image src={urlMedia(principale.url)} alt={principale.texte_alternatif} fill unoptimized priority className="object-contain p-6" />
            ) : (
              <div className="flex h-full items-center justify-center text-7xl font-bold text-sand" aria-hidden>
                {produit.nom.slice(0, 1)}
              </div>
            )}
          </div>
          {autres.length > 0 && (
            <ul className="mt-4 grid grid-cols-4 gap-3">
              {autres.map((image) => (
                <li key={image.id} className="relative aspect-square overflow-hidden rounded-lg bg-cream">
                  <Image src={urlMedia(image.url)} alt={image.texte_alternatif} fill unoptimized className="object-contain p-2" />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <p className="text-sm text-ink-muted">
            {produit.marque && <>{produit.marque} · </>}Réf. {produit.reference}
          </p>
          <h1 className="mt-2 text-3xl font-bold">{produit.nom}</h1>
          <p className="mt-6 text-3xl font-semibold tabular-nums">{formatPrix(produit.prix_ttc)}</p>
          {Number(produit.taux_tva) > 0 && <p className="text-sm text-ink-muted">TTC, dont TVA {Number(produit.taux_tva)} %</p>}

          <div className="mt-8 rounded-xl bg-white p-6">
            <Disponibilite etat={produit.disponibilite} restant={produit.stock_restant} className="mb-4 text-base" />
            {produit.disponibilite === "rupture" ? (
              // D-022 : on ne vend pas ce qu'on n'a pas. Le bouton disparaît, le contact reste.
              <p>
                Ce produit est momentanément indisponible.{" "}
                <Link
                  href={`/contact?produit=${encodeURIComponent(produit.reference)}`}
                  className="font-semibold text-bleu underline underline-offset-4"
                >
                  Demandez-nous sa date de retour
                </Link>
                .
              </p>
            ) : (
              <AjouterAuPanier produitId={produit.id} max={produit.stock_restant ?? 99} />
            )}
            <p className="mt-4 text-sm text-ink-muted">
              Une question sur ce produit ?{" "}
              <Link href={`/contact?produit=${encodeURIComponent(produit.reference)}`} className="font-semibold text-bleu underline underline-offset-4">
                Contactez-nous
              </Link>
            </p>
          </div>

          {produit.description && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold">Description</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line">{produit.description}</p>
            </section>
          )}
        </div>
      </div>
    </>
  );
}
