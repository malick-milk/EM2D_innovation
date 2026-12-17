import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatJour, formatPrix, LIBELLES_DEVIS, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { DevisResume, Page } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BadgeDevis } from "./badge-devis";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES } from "@/lib/icones";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Devis" };

const TAILLE = 20;
const FILTRES = ["", "brouillon", "envoye", "accepte", "refuse", "expire"] as const;
type Filtre = (typeof FILTRES)[number];

export default function PageDevis({ searchParams }: PageProps<"/admin/devis">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/devis"
        titre="Devis"
        description={<>Une proposition chiffrée, valable jusqu&apos;à une date. Acceptée, elle devient une commande aux prix du devis.</>}
        actions={
          <Link href="/admin/devis/nouveau" className={buttonVariants()}>
            <ICONES.ajouter data-icon="inline-start" aria-hidden />
            Nouveau devis
          </Link>
        }
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Liste({ searchParams }: Pick<PageProps<"/admin/devis">, "searchParams">) {
  const params = await searchParams;
  const brut = parametre(params.statut) ?? "";
  const filtre: Filtre = (FILTRES as readonly string[]).includes(brut) ? (brut as Filtre) : "";
  const q = (parametre(params.q) ?? "").slice(0, 100);
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (filtre) recherche.set("statut", filtre);
  if (q) recherche.set("q", q);
  const devis = await apiAdminJson<Page<DevisResume>>(`/api/admin/devis?${recherche}`);
  const lien = (f: string, n = 1) =>
    `/admin/devis?${new URLSearchParams({ ...(f && { statut: f }), ...(q && { q }), ...(n > 1 && { page: String(n) }) })}`;

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <nav aria-label="Filtrer par état" className="flex flex-wrap gap-2">
          {FILTRES.map((f) => (
            <Link
              key={f || "tous"}
              href={lien(f)}
              aria-current={f === filtre ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center rounded-full border px-4 text-sm font-semibold",
                f === filtre ? "border-orange-700 bg-orange-700 text-white" : "border-border bg-white hover:bg-orange-100",
              )}
            >
              {f ? LIBELLES_DEVIS[f] : "Tous"}
            </Link>
          ))}
        </nav>
        {/* Formulaire GET : la recherche reste dans l'URL (partageable, bouton « retour ») */}
        <form role="search" className="flex w-full gap-2 sm:w-auto">
          {filtre && <input type="hidden" name="statut" value={filtre} />}
          <label htmlFor="q" className="sr-only">
            Rechercher un devis
          </label>
          <Input id="q" name="q" defaultValue={q} placeholder="Numéro ou client" className="min-w-0 flex-1 sm:w-56" />
          <button type="submit" className={buttonVariants({ variant: "outline" })}>
            <ICONES.rechercher data-icon="inline-start" aria-hidden />
            Rechercher
          </button>
        </form>
      </div>
      <div className="mt-6 rounded-xl bg-white">
        <Table>
          <TableCaption className="sr-only">{devis.total} devis</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Numéro</TableHead>
              <TableHead>Client</TableHead>
              <TableHead>État</TableHead>
              <TableHead>Valable jusqu&apos;au</TableHead>
              <TableHead className="text-right">Total TTC</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {devis.elements.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-ink-muted">
                  <EtatVide>Aucun devis.</EtatVide>
                </TableCell>
              </TableRow>
            )}
            {devis.elements.map((d) => (
              <TableRow key={d.id}>
                <TableCell>
                  <Link href={`/admin/devis/${d.id}`} className="font-mono font-semibold hover:text-orange-700">
                    {d.numero}
                  </Link>
                </TableCell>
                <TableCell>{d.client_nom}</TableCell>
                <TableCell>
                  <BadgeDevis statut={d.statut} />
                  {d.commande_numero && (
                    <span className="ml-2 inline-flex items-center gap-1 font-mono text-sm text-ink-muted">
                      <ICONES.convertir aria-hidden className="size-3.5" />
                      {d.commande_numero}
                    </span>
                  )}
                </TableCell>
                <TableCell>{formatJour(d.valide_jusqu_au)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(d.total_ttc)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} total={devis.total} taille={TAILLE} lien={(n) => lien(filtre, n)} />
    </>
  );
}
