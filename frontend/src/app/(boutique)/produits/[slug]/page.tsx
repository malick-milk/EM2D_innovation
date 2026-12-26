import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ICONES } from "@/lib/icones";
import { AjouterAuPanier } from "@/components/ajouter-au-panier";
import { BarreAchatMobile } from "@/components/barre-achat-mobile";
import { CarteProduit } from "@/components/carte-produit";
import { Disponibilite } from "@/components/disponibilite";
import { BadgeEtatPortable, CaracteristiquesPortable } from "@/components/fiche-portable";
import { VisuelProduit } from "@/components/visuel-produit";
import { lireCategories, lireProduit, rechercherProduitsSiPossible, urlMedia } from "@/lib/api";
import { formatPrix } from "@/lib/format";
import type { Categorie } from "@/lib/types";

type Params = PageProps<"/produits/[slug]">["params"];

// Titre de l'onglet et aperçu sur les réseaux sociaux (SEO)
export async function generateMetadata({ params }: PageProps<"/produits/[slug]">): Promise<Metadata> {
  const produit = await lireProduit((await params).slug);
  if (!produit) return { title: "Produit introuvable" };
  return { title: produit.nom, description: produit.description?.slice(0, 160) };
}

export default function PageProduit({ params }: PageProps<"/produits/[slug]">) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-6 sm:px-6 sm:py-10">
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

      <div className="mt-4 grid gap-6 sm:mt-6 lg:grid-cols-2 lg:gap-10">
        <div>
          <VisuelProduit
            image={principale ?? null}
            categorie={produit.categorie.slug}
            taille="fiche"
            priority
            className="aspect-[4/3] rounded-2xl border border-border lg:aspect-square"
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
          <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{produit.nom}</h1>
          {produit.fiche_portable && <BadgeEtatPortable fiche={produit.fiche_portable} />}

          <div id="zone-achat" className="mt-5 rounded-2xl border border-border bg-white p-5 sm:mt-6 sm:p-6">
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

          {produit.fiche_portable && <CaracteristiquesPortable fiche={produit.fiche_portable} />}

          {produit.description && (
            <section className="mt-8">
              <h2 className="text-xl font-semibold">Description</h2>
              <p className="mt-3 leading-relaxed whitespace-pre-line">{produit.description}</p>
            </section>
          )}
        </div>
      </div>

      <Suspense fallback={null}>
        {/* Le rayon entier (Réseaux) plutôt que la sous-catégorie (Routeurs) : une
            sous-catégorie ne compte souvent qu'un ou deux produits. */}
        <ProduitsSimilaires rayon={parent ?? produit.categorie} exclure={produit.id} />
      </Suspense>

      {produit.disponibilite !== "rupture" && (
        <BarreAchatMobile produitId={produit.id} nom={produit.nom} prix={formatPrix(produit.prix_ttc)} cible="zone-achat" />
      )}
    </>
  );
}

/**
 * « Dans le même rayon » : si ce produit ne convient pas, le client voit d'autres
 * choix sans revenir à la liste. Section secondaire : si l'API ne répond pas, elle
 * disparaît au lieu de casser la fiche (variante « SiPossible »).
 */
async function ProduitsSimilaires({ rayon, exclure }: { rayon: Categorie; exclure: number }) {
  // 5 demandés : le produit affiché peut en faire partie, il en restera 4
  const page = await rechercherProduitsSiPossible({ categorie: rayon.slug, disponible: true, taille: 5 });
  const similaires = (page?.elements ?? []).filter((p) => p.id !== exclure).slice(0, 4);
  if (similaires.length === 0) return null;
  return (
    <section aria-labelledby="titre-similaires" className="mt-12 border-t border-border pt-8">
      <div className="flex items-end justify-between gap-4">
        <h2 id="titre-similaires" className="text-xl font-bold sm:text-2xl">
          Dans le rayon {rayon.nom}
        </h2>
        <Link href={`/boutique?categorie=${rayon.slug}`} className="flex items-center gap-1 text-sm font-semibold text-orange-700 hover:underline">
          Tout voir
          <ICONES.voirPlus aria-hidden className="size-4" />
        </Link>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {similaires.map((p) => (
          <CarteProduit key={p.id} produit={p} />
        ))}
      </div>
    </section>
  );
}
