import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ICONES } from "@/lib/icones";
import { AjouterAuPanier } from "@/components/ajouter-au-panier";
import { Disponibilite } from "@/components/disponibilite";
import { VisuelProduit } from "@/components/visuel-produit";
import { lireCategories, lireProduit, urlMedia } from "@/lib/api";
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
  const [produit, categories] = await Promise.all([lireProduit((await params).slug), lireCategories()]);
  if (!produit) notFound(); // affiche not-found.tsx avec un code 404

  const [principale, ...autres] = produit.images;
  // Fil d'Ariane complet : Accueil › Rayon › Catégorie (le rayon est le parent)
  const parent = categories.find((c) => c.id === produit.categorie.parent_id);
  return (
    <>
      <nav aria-label="Fil d'Ariane" className="text-sm text-ink-muted">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li>
            <Link href="/" className="hover:text-orange-700 hover:underline">
              Accueil
            </Link>
          </li>
          {parent && (
            <li className="flex items-center gap-2">
              <ICONES.suivant aria-hidden className="size-3.5" />
              <Link href={`/boutique?categorie=${parent.slug}`} className="hover:text-orange-700 hover:underline">
                {parent.nom}
              </Link>
            </li>
          )}
          <li className="flex items-center gap-2">
            <ICONES.suivant aria-hidden className="size-3.5" />
            <Link href={`/boutique?categorie=${produit.categorie.slug}`} className="hover:text-orange-700 hover:underline">
              {produit.categorie.nom}
            </Link>
          </li>
        </ol>
      </nav>

      <div className="mt-6 grid gap-10 lg:grid-cols-2">
        <div>
          <VisuelProduit
            image={principale ?? null}
            categorie={produit.categorie.slug}
            taille="fiche"
            priority
            className="aspect-square rounded-2xl border border-border"
          />
          {autres.length > 0 && (
            <ul className="mt-4 grid grid-cols-4 gap-3">
              {autres.map((image) => (
                <li key={image.id} className="relative aspect-square overflow-hidden rounded-lg border border-border bg-white">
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

          <div className="mt-6 rounded-2xl border border-border bg-white p-6">
            <p className="text-3xl font-bold tabular-nums">{formatPrix(produit.prix_ttc)}</p>
            {Number(produit.taux_tva) > 0 && <p className="text-sm text-ink-muted">TTC, dont TVA {Number(produit.taux_tva)} %</p>}
            <hr className="my-5 border-border" />
            <Disponibilite etat={produit.disponibilite} restant={produit.stock_restant} className="mb-4 text-base" />
            {produit.disponibilite === "rupture" ? (
              // D-022 : on ne vend pas ce qu'on n'a pas. Le bouton disparaît, le contact reste.
              <p>
                Ce produit est momentanément indisponible.{" "}
                <Link
                  href={`/contact?produit=${encodeURIComponent(produit.reference)}`}
                  className="font-semibold text-orange-700 underline underline-offset-4"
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
              <Link href={`/contact?produit=${encodeURIComponent(produit.reference)}`} className="font-semibold text-orange-700 underline underline-offset-4">
                Contactez-nous
              </Link>
            </p>
          </div>

          <ul aria-label="Nos engagements" className="mt-4 grid gap-3 rounded-2xl bg-white p-5 text-sm sm:grid-cols-2">
            {[
              { icone: ICONES.livraison, texte: "Livraison à Dakar et dans les régions" },
              { icone: ICONES.paiement, texte: "Paiement à la livraison, Wave ou Orange Money" },
              { icone: ICONES.conseil, texte: "Conseil avant et après l'achat" },
              { icone: ICONES.suivi, texte: "Commande suivie dans votre compte" },
            ].map(({ icone: Icone, texte }) => (
              <li key={texte} className="flex items-center gap-3">
                <Icone aria-hidden className="size-5 shrink-0 text-orange-700" />
                {texte}
              </li>
            ))}
          </ul>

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
