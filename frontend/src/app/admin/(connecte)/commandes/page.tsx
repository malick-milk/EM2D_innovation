import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BadgeStatut } from "@/components/commande";
import { Pagination } from "@/components/pagination";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatDate, formatPrix, LIBELLES_STATUT, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { CommandeResume, Page, StatutCommande } from "@/lib/types";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES } from "@/lib/icones";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Commandes" };

const TAILLE = 20;
const FILTRES: (StatutCommande | "")[] = ["", "en_attente", "confirmee", "preparee", "expediee", "livree", "annulee"];

export default function ListeCommandes({ searchParams }: PageProps<"/admin/commandes">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/commandes"
        titre="Commandes"
        actions={
          <Link href="/admin/commandes/nouvelle" className={buttonVariants()}>
            <ICONES.ajouter data-icon="inline-start" aria-hidden />
            Saisir une vente
          </Link>
        }
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Liste({ searchParams }: Pick<PageProps<"/admin/commandes">, "searchParams">) {
  const params = await searchParams;
  const statut = (parametre(params.statut) ?? "") as StatutCommande | "";
  const q = parametre(params.q)?.trim() ?? "";
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const lien = (changements: Record<string, string>) => {
    const p = new URLSearchParams({ ...(statut && { statut }), ...(q && { q }), ...changements });
    for (const [cle, valeur] of [...p.entries()]) if (!valeur) p.delete(cle);
    return `/admin/commandes?${p}`;
  };
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (statut) recherche.set("statut", statut);
  if (q) recherche.set("q", q);
  const [resultats, compteurs] = await Promise.all([
    apiAdminJson<Page<CommandeResume>>(`/api/admin/commandes?${recherche}`),
    apiAdminJson<Record<string, number>>("/api/admin/commandes/compteurs"),
  ]);

  return (
    <>
      <nav aria-label="Filtrer par statut" className="mt-6 flex flex-wrap gap-2">
        {FILTRES.map((f) => (
          <Link
            key={f || "toutes"}
            href={lien({ statut: f, page: "" })}
            aria-current={f === statut ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
              f === statut ? "border-orange-700 bg-orange-700 text-white" : "border-border bg-white hover:bg-orange-100",
            )}
          >
            {f ? LIBELLES_STATUT[f] : "Toutes"}
            {f && compteurs[f] ? <span className="ml-2 tabular-nums">({compteurs[f]})</span> : null}
          </Link>
        ))}
      </nav>
      <form className="mt-4 flex gap-2" role="search">
        {statut && <input type="hidden" name="statut" value={statut} />}
        <label htmlFor="q" className="sr-only">
          Numéro de commande
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="CMD-2026-…" className="min-h-11 w-full max-w-xs rounded-full border border-border bg-white px-4" />
      </form>

      <div className="mt-6 rounded-xl bg-white">
        <Table>
          <TableCaption className="sr-only">{resultats.total} commandes</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Numéro</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead className="text-right">Articles</TableHead>
              <TableHead className="text-right">Total TTC</TableHead>
              <TableHead>Statut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resultats.elements.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link href={`/admin/commandes/${c.id}`} className="font-mono font-semibold text-orange-700 underline-offset-4 hover:underline">
                    {c.numero}
                  </Link>
                </TableCell>
                <TableCell>{formatDate(c.cree_le)}</TableCell>
                <TableCell>
                  <Link href={`/admin/clients/${c.client_id}`} className="hover:underline">
                    {c.client_nom}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">{c.nombre_articles}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(c.total_ttc)}</TableCell>
                <TableCell>
                  <BadgeStatut statut={c.statut} />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {resultats.elements.length === 0 && <p className="p-6 text-center">
            <EtatVide>Aucune commande.</EtatVide>
          </p>}
      </div>
      <Pagination page={page} total={resultats.total} taille={TAILLE} lien={(n) => lien({ page: String(n) })} />
    </>
  );
}
