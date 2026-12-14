import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CarteProduit } from "@/components/carte-produit";
import { Pagination } from "@/components/pagination";
import { cn } from "@/components/ui/classes";
import { lireCategories, rechercherProduits } from "@/lib/api";
import { parametre } from "@/lib/format";

export const metadata: Metadata = { title: "Boutique" };

const TAILLE = 12;

type Recherche = PageProps<"/boutique">["searchParams"];

export default function Boutique({ searchParams }: PageProps<"/boutique">) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-6 py-10">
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

  const [categories, resultats] = await Promise.all([
    lireCategories(),
    rechercherProduits({ q, categorie, page, taille: TAILLE }),
  ]);
  const active = categories.find((c) => c.slug === categorie);
  const racines = categories.filter((c) => c.parent_id === null);

  const lien = (changements: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const valeurs = { q, categorie, ...changements };
    for (const [cle, valeur] of Object.entries(valeurs)) if (valeur) p.set(cle, String(valeur));
    return `/boutique${p.size ? `?${p}` : ""}`;
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
      <aside aria-label="Filtrer par catégorie">
        <h2 className="font-semibold">Catégories</h2>
        <ul className="mt-3 space-y-1">
          <li>
            <Link href={lien({ categorie: undefined, page: undefined })} className={cn("block rounded-lg px-3 py-2 hover:bg-ciel-100", !categorie && "bg-white font-semibold")}>
              Toutes
            </Link>
          </li>
          {racines.map((r) => (
            <li key={r.id}>
              <Link
                href={lien({ categorie: r.slug, page: undefined })}
                aria-current={r.slug === categorie ? "page" : undefined}
                className={cn("block rounded-lg px-3 py-2 hover:bg-ciel-100", r.slug === categorie && "bg-white font-semibold")}
              >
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
                        className={cn("block rounded-lg px-3 py-1 text-sm hover:bg-ciel-100", c.slug === categorie && "bg-white font-semibold")}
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
        <p className="mt-1 text-ink-muted" aria-live="polite">
          {resultats.total} produit{resultats.total > 1 ? "s" : ""}
        </p>
        {resultats.elements.length === 0 ? (
          <div className="mt-8 rounded-xl bg-white p-8">
            <p className="font-semibold">Aucun produit ne correspond.</p>
            <p className="mt-2 text-ink-muted">
              Essayez un autre mot, ou <Link href="/contact" className="text-bleu underline">demandez-nous</Link> : nous pouvons commander le matériel.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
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
