import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BarreTri } from "@/components/barre-tri";
import { CarteProduit } from "@/components/carte-produit";
import { Pagination } from "@/components/pagination";
import { cn } from "@/components/ui/classes";
import { lireCategories, rechercherProduits } from "@/lib/api";
import { TRIS, triParDefaut, type Tri } from "@/lib/tris";
import { parametre } from "@/lib/format";
import { visuelCategorie } from "@/lib/rayons";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = { title: "Boutique" };

const TAILLE = 12;

type Recherche = PageProps<"/boutique">["searchParams"];

export default function Boutique({ searchParams }: PageProps<"/boutique">) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6">
      {/* Les paramètres d'URL ne sont connus qu'à la requête : tout ce qui en dépend
          s'affiche sous <Suspense>, le reste de la page part tout de suite (D-008). */}
      <Suspense fallback={<p className="text-ink-muted">Chargement du catalogue…</p>}>
        <Resultats searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Resultats({ searchParams }: { searchParams: Recherche }) {
  const params = await searchParams;
  const q = parametre(params.q)?.trim() || undefined;
  const categorie = parametre(params.categorie) || undefined;
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  // Une valeur inconnue dans l'URL (lien ancien, faute de frappe) retombe sur le tri
  // par défaut au lieu de provoquer une erreur 422 de l'API.
  const triDemande = parametre(params.tri);
  const defaut = triParDefaut(q);
  const tri: Tri =
    triDemande && triDemande in TRIS && (q || triDemande !== "pertinence") ? (triDemande as Tri) : defaut;
  const disponible = parametre(params.disponible) === "true";

  const [categories, resultats] = await Promise.all([
    lireCategories(),
    rechercherProduits({ q, categorie, tri, disponible, page, taille: TAILLE }),
  ]);
  const active = categories.find((c) => c.slug === categorie);
  const racines = categories.filter((c) => c.parent_id === null);
  // Pastilles mobiles : les rayons, puis les sous-catégories du rayon consulté
  const rayonActif = active && (active.parent_id ?? active.id);
  const pastilles = racines.flatMap((r) => [r, ...(r.id === rayonActif ? categories.filter((c) => c.parent_id === r.id) : [])]);

  const lien = (changements: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const valeurs = { q, categorie, tri: tri === defaut ? undefined : tri, disponible: disponible ? "true" : undefined, ...changements };
    for (const [cle, valeur] of Object.entries(valeurs)) if (valeur) p.set(cle, String(valeur));
    return `/boutique${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      {/* Sur mobile, une longue colonne de liens repousserait les produits hors de
          l'écran : on montre une rangée de pastilles qui défile horizontalement. */}
      <nav aria-label="Rayons" className="-mx-4 overflow-x-auto px-4 lg:hidden">
        <ul className="flex gap-2 whitespace-nowrap">
          <li>
            <Link href={lien({ categorie: undefined, page: undefined })} className={cn("inline-flex min-h-10 items-center rounded-full border border-border bg-white px-4 text-sm", !categorie && "border-brun bg-brun text-white")}>
              Tout
            </Link>
          </li>
          {pastilles.map((c) => (
            <li key={c.id}>
              <Link
                href={lien({ categorie: c.slug, page: undefined })}
                aria-current={c.slug === categorie ? "page" : undefined}
                className={cn("inline-flex min-h-10 items-center rounded-full border border-border bg-white px-4 text-sm", c.slug === categorie && "border-brun bg-brun text-white")}
              >
                {c.nom}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <aside aria-label="Filtrer par catégorie" className="hidden self-start rounded-2xl border border-border bg-white p-4 lg:block">
        <h2 className="font-semibold">Catégories</h2>
        <ul className="mt-3 space-y-1">
          <li>
            <Link href={lien({ categorie: undefined, page: undefined })} className={cn("block rounded-lg px-3 py-2 hover:bg-orange-100", !categorie && "bg-orange-100 font-semibold text-orange-700")}>
              Toutes
            </Link>
          </li>
          {racines.map((r) => (
            <li key={r.id}>
              <Link
                href={lien({ categorie: r.slug, page: undefined })}
                aria-current={r.slug === categorie ? "page" : undefined}
                className={cn("flex items-center gap-2 rounded-lg px-3 py-2 font-medium hover:bg-orange-100", r.slug === categorie && "bg-orange-100 font-semibold text-orange-700")}
              >
                <IconeRayon slug={r.slug} />
                {r.nom}
              </Link>
              <ul className="ml-3 border-l border-border pl-2">
                {categories
                  .filter((c) => c.parent_id === r.id)
                  .map((c) => (
                    <li key={c.id}>
                      <Link
                        href={lien({ categorie: c.slug, page: undefined })}
                        aria-current={c.slug === categorie ? "page" : undefined}
                        className={cn("block rounded-lg px-3 py-1 text-sm hover:bg-orange-100", c.slug === categorie && "bg-orange-100 font-semibold text-orange-700")}
                      >
                        {c.nom}
                      </Link>
                    </li>
                  ))}
              </ul>
            </li>
          ))}
        </ul>
      </aside>

      <section>
        <h1 className="text-2xl font-bold">
          {q ? `Résultats pour « ${q} »` : (active?.nom ?? "Tous nos produits")}
        </h1>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <p className="text-ink-muted" aria-live="polite">
            {resultats.total} produit{resultats.total > 1 ? "s" : ""}
            {resultats.approchee && ` proche${resultats.total > 1 ? "s" : ""}`}
            {disponible && " en stock"}
          </p>
          <BarreTri q={q} categorie={categorie} tri={tri} disponible={disponible} />
        </div>
        {resultats.approchee && q && (
          // Recherche approchée (D-030) : on montre des produits qui RESSEMBLENT à la
          // recherche, il faut le dire, sinon le client croit à une erreur du site.
          <p className="mt-6 flex items-start gap-3 rounded-xl bg-sable-100 p-4 text-sm">
            <ICONES.rechercheApprochee aria-hidden className="mt-0.5 size-5 shrink-0 text-orange-700" />
            <span>
              Aucun produit ne correspond exactement à <strong>« {q} »</strong>. Voici les plus proches : vérifiez
              l&apos;orthographe, ou <Link href="/contact" className="text-orange-700 underline">demandez-nous</Link> si
              vous ne trouvez pas.
            </span>
          </p>
        )}
        {resultats.elements.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-border bg-white p-8">
            <p className="font-semibold">Aucun produit ne correspond.</p>
            {disponible && (
              <p className="mt-2">
                <Link href={lien({ disponible: undefined, page: undefined })} className="text-orange-700 underline">
                  Voir aussi les produits en rupture
                </Link>{" "}
                : nous pouvons les réapprovisionner.
              </p>
            )}
            <p className="mt-2 text-ink-muted">
              Essayez un autre mot, ou <Link href="/contact" className="text-orange-700 underline">demandez-nous</Link> : nous pouvons commander le matériel.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
            {resultats.elements.map((p) => (
              <CarteProduit key={p.id} produit={p} />
            ))}
          </div>
        )}
        <Pagination page={page} total={resultats.total} taille={TAILLE} lien={(n) => lien({ page: n })} />
      </section>
    </div>
  );
}

function IconeRayon({ slug }: { slug: string }) {
  const { icone: Icone, accent } = visuelCategorie(slug);
  return <Icone aria-hidden className={cn("size-4", accent)} />;
}
