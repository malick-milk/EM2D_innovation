import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Pagination } from "@/components/pagination";
import { buttonVariants } from "@/components/ui/button";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatJour, formatPrix, LIBELLES_BON, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { BonResume, Page, StatutBon } from "@/lib/types";
import { cn } from "@/lib/utils";
import { BadgeBon } from "./badge-bon";
import { EnTetePage } from "@/components/en-tete-page";
import { ICONES } from "@/lib/icones";
import { EtatVide } from "@/components/etat-vide";

export const metadata: Metadata = { title: "Achats" };

const TAILLE = 20;
const FILTRES = ["", "en_cours", "brouillon", "recu", "annule"] as const;
const LIBELLES_FILTRE: Record<(typeof FILTRES)[number], string> = {
  "": "Tous",
  en_cours: "En attente de livraison",
  brouillon: LIBELLES_BON.brouillon,
  recu: LIBELLES_BON.recu,
  annule: LIBELLES_BON.annule,
};

export default function PageAchats({ searchParams }: PageProps<"/admin/achats">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/achats"
        titre="Bons de commande fournisseur"
        actions={
          <Link href="/admin/achats/nouveau" className={buttonVariants()}>
            <ICONES.ajouter data-icon="inline-start" aria-hidden />
            Nouveau bon
          </Link>
        }
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Liste searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Liste({ searchParams }: Pick<PageProps<"/admin/achats">, "searchParams">) {
  const params = await searchParams;
  const brut = parametre(params.en_cours) ? "en_cours" : (parametre(params.statut) ?? "");
  const filtre = (FILTRES as readonly string[]).includes(brut) ? (brut as (typeof FILTRES)[number]) : "";
  const fournisseur = parametre(params.fournisseur) ?? "";
  const page = Math.max(1, Number(parametre(params.page)) || 1);
  const recherche = new URLSearchParams({ page: String(page), taille: String(TAILLE) });
  if (filtre === "en_cours") recherche.set("en_cours", "true");
  else if (filtre) recherche.set("statut", filtre);
  if (/^\d+$/.test(fournisseur)) recherche.set("fournisseur_id", fournisseur);
  const bons = await apiAdminJson<Page<BonResume>>(`/api/admin/bons-commande?${recherche}`);
  const lien = (f: string, n = 1) =>
    `/admin/achats?${new URLSearchParams({ ...(f === "en_cours" ? { en_cours: "1" } : f ? { statut: f } : {}), ...(n > 1 && { page: String(n) }) })}`;

  return (
    <>
      <nav aria-label="Filtrer par état" className="mt-6 flex flex-wrap gap-2">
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
            {LIBELLES_FILTRE[f]}
          </Link>
        ))}
      </nav>
      <div className="mt-6 rounded-xl bg-white">
        <Table>
          <TableCaption className="sr-only">{bons.total} bons de commande</TableCaption>
          <TableHeader>
            <TableRow>
              <TableHead>Numéro</TableHead>
              <TableHead>Fournisseur</TableHead>
              <TableHead>État</TableHead>
              <TableHead>Livraison prévue</TableHead>
              <TableHead className="text-right">Total HT</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bons.elements.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-center text-ink-muted">
                  <EtatVide>Aucun bon de commande.</EtatVide>
                </TableCell>
              </TableRow>
            )}
            {bons.elements.map((b) => (
              <TableRow key={b.id}>
                <TableCell>
                  <Link href={`/admin/achats/${b.id}`} className="font-mono font-semibold hover:text-orange-700">
                    {b.numero}
                  </Link>
                </TableCell>
                <TableCell>{b.fournisseur_nom}</TableCell>
                <TableCell>
                  <BadgeBon statut={b.statut as StatutBon} />
                </TableCell>
                <TableCell>{b.date_livraison_prevue ? formatJour(b.date_livraison_prevue) : "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(b.total_ht)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <Pagination page={page} total={bons.total} taille={TAILLE} lien={(n) => lien(filtre, n)} />
    </>
  );
}
