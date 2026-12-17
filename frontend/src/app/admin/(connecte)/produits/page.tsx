import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { classesBouton, cn } from "@/components/ui/classes";
import { formatPrix, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Page, ProduitAdmin } from "@/lib/types";
import { Statut } from "./statut";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES } from "@/lib/icones";
import { buttonVariants } from "@/components/ui/button";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Produits" };

const TAILLE = 20;

export default function ListeProduits({ searchParams }: PageProps<"/admin/produits">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/produits"
        titre="Produits"
        actions={
          <Link href="/admin/produits/nouveau" className={buttonVariants()}>
            <ICONES.ajouter data-icon="inline-start" aria-hidden />
            Nouveau produit
          </Link>
        }
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Tableau searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Tableau({ searchParams }: { searchParams: PageProps<"/admin/produits">["searchParams"] }) {
  const params = await searchParams;
  const q = parametre(params.q)?.trim() ?? "";
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (q) recherche.set("q", q);
  const resultats = await apiAdminJson<Page<ProduitAdmin>>(`/api/admin/produits?${recherche}`);

  return (
    <>
      <form className="mt-6 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Nom, marque…" className="min-h-11 w-full max-w-sm rounded-full border border-border bg-white px-4" />
        <button type="submit" className={classesBouton("secondaire")}>
          <ICONES.rechercher data-icon="inline-start" aria-hidden />
          Rechercher
        </button>
      </form>

      <div className="mt-6 overflow-x-auto rounded-xl bg-white">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{resultats.total} produits</caption>
          <thead className="border-b border-border text-ink-muted">
            <tr>
              <th scope="col" className="px-4 py-3">Référence</th>
              <th scope="col" className="px-4 py-3">Nom</th>
              <th scope="col" className="px-4 py-3">Catégorie</th>
              <th scope="col" className="px-4 py-3 text-right">Prix HT</th>
              <th scope="col" className="px-4 py-3 text-right">Marge HT</th>
              <th scope="col" className="px-4 py-3">Statut</th>
            </tr>
          </thead>
          <tbody>
            {resultats.elements.map((p, i) => (
              <tr key={p.id} className={cn("border-b border-border last:border-0", i % 2 === 1 && "bg-creme")}>
                <td className="px-4 py-3 font-mono">{p.reference}</td>
                <td className="px-4 py-3">
                  <Link href={`/admin/produits/${p.id}`} className="font-semibold text-orange-700 underline-offset-4 hover:underline">
                    {p.nom}
                  </Link>
                </td>
                <td className="px-4 py-3">{p.categorie.nom}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatPrix(p.prix_vente_ht)}</td>
                <td className="px-4 py-3 text-right tabular-nums">{formatPrix(p.marge_ht)}</td>
                <td className="px-4 py-3">
                  <Statut produit={p} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {resultats.elements.length === 0 && <p className="p-6 text-center">
            <EtatVide>Aucun produit.</EtatVide>
          </p>}
      </div>
      <Pagination page={page} total={resultats.total} taille={TAILLE} lien={(n) => `/admin/produits?${new URLSearchParams({ ...(q && { q }), page: String(n) })}`} />
    </>
  );
}
