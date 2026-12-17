import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { formatJour, formatPrix, parametre } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { AFacturer, Facture, Page } from "@/lib/types";
import { BoutonEmettre } from "./bouton-emettre";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Factures" };

const TAILLE = 20;
const FILTRES = [
  { valeur: "", libelle: "Tous les documents" },
  { valeur: "facture", libelle: "Factures" },
  { valeur: "avoir", libelle: "Avoirs" },
] as const;

export default function ListeFactures({ searchParams }: PageProps<"/admin/factures">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/factures"
        titre="Factures"
        description={<>Émises à la livraison, numérotées sans trou. Une facture ne se modifie jamais : on l&apos;annule par un avoir.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Liste({ searchParams }: Pick<PageProps<"/admin/factures">, "searchParams">) {
  const params = await searchParams;
  const type = parametre(params.type) === "facture" || parametre(params.type) === "avoir" ? parametre(params.type)! : "";
  const q = parametre(params.q)?.trim() ?? "";
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const lien = (changements: Record<string, string>) => {
    const p = new URLSearchParams({ ...(type && { type }), ...(q && { q }), ...changements });
    for (const [cle, valeur] of [...p.entries()]) if (!valeur) p.delete(cle);
    return `/admin/factures?${p}`;
  };
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (type) recherche.set("type", type);
  if (q) recherche.set("q", q);
  const [resultats, attente, moi] = await Promise.all([
    apiAdminJson<Page<Facture>>(`/api/admin/factures?${recherche}`),
    apiAdminJson<AFacturer>("/api/admin/factures/a-emettre"),
    utilisateurConnecte(),
  ]);
  const estComptable = moi.role === "comptable" || moi.role === "administrateur";

  return (
    <>
      {attente.commandes.length > 0 && (
        <Card className="mt-6 border-warning/40">
          <CardHeader>
            <CardTitle>
              {attente.commandes.length} commande{attente.commandes.length > 1 ? "s livrées" : " livrée"} sans facture
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {attente.facturation_active ? (
              <p>La facturation est active : ces commandes peuvent être facturées maintenant.</p>
            ) : (
              <p>
                <strong>Facturation inactive.</strong> Une facture doit porter le NINEA et le RCCM de l&apos;entreprise (D-015). Dès
                qu&apos;ils sont renseignés dans la configuration du serveur (<code>ENTREPRISE_NINEA</code>, <code>ENTREPRISE_RCCM</code>
                ), ces commandes pourront être facturées.
              </p>
            )}
            <ul className="flex flex-wrap gap-2">
              {attente.commandes.map((c) => (
                <li key={c.id}>
                  <Link href={`/admin/commandes/${c.id}`} className="inline-flex min-h-11 items-center rounded-full border border-border bg-white px-4 font-mono text-sm hover:bg-orange-100">
                    {c.numero} · {formatPrix(c.total_ttc)}
                  </Link>
                </li>
              ))}
            </ul>
            {attente.facturation_active && estComptable && <BoutonEmettre nombre={attente.commandes.length} />}
          </CardContent>
        </Card>
      )}

      <nav aria-label="Filtrer par type" className="mt-6 flex flex-wrap gap-2">
        {FILTRES.map((f) => (
          <Link
            key={f.valeur || "tous"}
            href={lien({ type: f.valeur, page: "" })}
            aria-current={f.valeur === type ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
              f.valeur === type ? "border-orange-700 bg-orange-700 text-white" : "border-border bg-white hover:bg-orange-100",
            )}
          >
            {f.libelle}
          </Link>
        ))}
      </nav>
      <form className="mt-4 flex gap-2" role="search">
        {type && <input type="hidden" name="type" value={type} />}
        <label htmlFor="q" className="sr-only">
          Rechercher une facture
        </label>
        <input id="q" name="q" type="search" defaultValue={q} placeholder="FAC-…, CMD-…, client" className="min-h-11 w-full max-w-sm rounded-full border border-border bg-white px-4" />
      </form>

      <div className="mt-6 rounded-xl bg-white">
        <Table>
          <TableCaption className="sr-only">{resultats.total} documents</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Numéro</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>Commande</TableHead>
              <TableHead className="text-right">Montant</TableHead>
              <TableHead>PDF</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {resultats.elements.map((f) => (
              <TableRow key={f.id}>
                <TableCell>
                  <span className="font-mono font-semibold">{f.numero}</span>
                  {f.type_facture === "avoir" && (
                    <Badge className="ml-2 bg-orange-100 text-orange-800">Avoir de {f.facture_origine_numero}</Badge>
                  )}
                  {f.avoir_numero && (
                    <Badge variant="outline" className="ml-2">
                      Annulée par {f.avoir_numero}
                    </Badge>
                  )}
                </TableCell>
                <TableCell>{formatJour(f.date_emission)}</TableCell>
                <TableCell>{f.client_nom}</TableCell>
                <TableCell>
                  <Link href={`/admin/commandes/${f.commande_id}`} className="font-mono text-orange-700 underline-offset-4 hover:underline">
                    {f.commande_numero}
                  </Link>
                </TableCell>
                <TableCell className="text-right tabular-nums">
                  {f.type_facture === "avoir" ? "− " : ""}
                  {formatPrix(f.total_ttc)}
                </TableCell>
                <TableCell>
                  <a href={`/admin/factures/${f.id}/pdf`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center font-semibold text-orange-700 underline underline-offset-4">
                    Ouvrir<span className="sr-only"> le PDF {f.numero}</span>
                  </a>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        {resultats.elements.length === 0 && <p className="p-6 text-center">
            <EtatVide>Aucun document.</EtatVide>
          </p>}
      </div>
      <Pagination page={page} total={resultats.total} taille={TAILLE} lien={(n) => lien({ page: String(n) })} />
    </>
  );
}
