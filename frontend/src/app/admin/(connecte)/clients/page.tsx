import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Client, Page } from "@/lib/types";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Clients" };

const TAILLE = 20;

export default function ListeClients({ searchParams }: PageProps<"/admin/clients">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/clients"
        titre="Clients"
        description={<>Une fiche par client, qu&apos;il commande avec ou sans compte.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Liste({ searchParams }: Pick<PageProps<"/admin/clients">, "searchParams">) {
  const params = await searchParams;
  const q = parametre(params.q)?.trim() ?? "";
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (q) recherche.set("q", q);
  const resultats = await apiAdminJson<Page<Client>>(`/api/admin/clients?${recherche}`);

  return (
    <>
      <form className="mt-6 flex gap-2" role="search">
        <label htmlFor="q" className="sr-only">
          Rechercher un client
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="Nom, e-mail, téléphone…" className="min-h-11 w-full max-w-sm rounded-full border border-border bg-white px-4" />
      </form>
      <div className="mt-6 rounded-xl bg-white">
        <Table>
          <TableCaption className="sr-only">{resultats.total} clients</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Client</TableHead>
              <TableHead>Contact</TableHead>
              <TableHead>Ville</TableHead>
              <TableHead className="text-right">Commandes</TableHead>
              <TableHead>Depuis</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resultats.elements.map((c) => (
              <TableRow key={c.id}>
                <TableCell>
                  <Link href={`/admin/clients/${c.id}`} className="font-semibold text-orange-700 underline-offset-4 hover:underline">
                    {c.raison_sociale ?? c.nom}
                  </Link>
                  <span className="ml-2 inline-flex gap-1">
                    {c.type_client === "entreprise" && <Badge variant="secondary">Entreprise</Badge>}
                    {c.a_un_compte && <Badge variant="outline">Compte</Badge>}
                  </span>
                </TableCell>
                <TableCell>
                  {c.email && <span className="block">{c.email}</span>}
                  {c.telephone && <span className="block text-ink-muted">{c.telephone}</span>}
                </TableCell>
                <TableCell>{c.ville ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{c.nombre_commandes}</TableCell>
                <TableCell>{formatDate(c.cree_le)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {resultats.elements.length === 0 && <p className="p-6 text-center">
            <EtatVide>Aucun client.</EtatVide>
          </p>}
      </div>
      <Pagination page={page} total={resultats.total} taille={TAILLE} lien={(n) => `/admin/clients?${new URLSearchParams({ ...(q && { q }), page: String(n) })}`} />
    </>
  );
}
