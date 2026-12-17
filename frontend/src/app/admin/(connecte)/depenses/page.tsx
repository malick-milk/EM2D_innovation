import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCaption, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatJour, formatPrix, lirePeriode, MOYENS_DEPENSE, parametre } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { BonResume, CategorieDepense, Depense, Fournisseur, ListeMontants, Page } from "@/lib/types";
import { FiltrePeriode } from "../filtre-periode";
import { FormulaireDepense } from "./formulaire-depense";
import { EnTetePage } from "@/components/en-tete-page";
import { EtatVide } from "@/components/etat-vide";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = { title: "Dépenses" };

export default function PageDepenses({ searchParams }: PageProps<"/admin/depenses">) {
  return (
    <>
      <EnTetePage
        rubrique="/admin/depenses"
        titre="Dépenses"
        description={<>Tout ce qui sort de la caisse, avec sa pièce justificative. Les achats de marchandises sont suivis à part : ils entrent dans le coût des ventes, pas dans les charges.</>}
      />
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Contenu({ searchParams }: Pick<PageProps<"/admin/depenses">, "searchParams">) {
  const params = await searchParams;
  const periode = lirePeriode(parametre(params.debut), parametre(params.fin));
  const categorie = parametre(params.categorie) ?? "";
  const recherche = new URLSearchParams({ ...periode, taille: "200" });
  if (/^\d+$/.test(categorie)) recherche.set("categorie_id", categorie);

  const [depenses, categories, fournisseurs, bons] = await Promise.all([
    apiAdminJson<ListeMontants<Depense>>(`/api/admin/depenses?${recherche}`),
    apiAdminJson<CategorieDepense[]>("/api/admin/depenses/categories"),
    apiAdminJson<Fournisseur[]>("/api/admin/fournisseurs?actifs=true"),
    apiAdminJson<Page<BonResume>>("/api/admin/bons-commande?taille=100"),
  ]);
  const bonsReglables = bons.elements.filter((b) => b.statut !== "brouillon" && b.statut !== "annule");

  return (
    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_24rem]">
      <section className="min-w-0 space-y-4">
        <FiltrePeriode debut={periode.debut} fin={periode.fin}>
          <div className="space-y-1">
            <Label htmlFor="categorie">Catégorie</Label>
            <select id="categorie" name="categorie" defaultValue={categorie} className="h-11 rounded-lg border border-input bg-white px-3">
              <option value="">Toutes</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </select>
          </div>
        </FiltrePeriode>
        <p className="text-ink-muted">
          {periode.debut || periode.fin ? "Période choisie" : "Toutes dates"} : <strong className="text-brun">{depenses.nombre}</strong>{" "}
          dépense{depenses.nombre > 1 ? "s" : ""}, <strong className="text-brun">{formatPrix(depenses.total)}</strong>
        </p>
        <div className="rounded-xl bg-white">
          <Table>
            <TableCaption className="sr-only">Dépenses de la période</TableCaption>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Libellé</TableHead>
                <TableHead>Catégorie</TableHead>
                <TableHead>Pièce</TableHead>
                <TableHead className="text-right">Montant</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {depenses.elements.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-ink-muted">
                  <EtatVide>Aucune dépense sur cette période.</EtatVide>
                </TableCell>
                </TableRow>
              )}
              {depenses.elements.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="whitespace-nowrap">{formatJour(d.date_depense)}</TableCell>
                  <TableCell>
                    <Link href={`/admin/depenses/${d.id}`} className="font-semibold hover:text-orange-700">
                      {d.libelle}
                    </Link>
                    <span className="block text-sm text-ink-muted">
                      {[d.fournisseur_nom, d.bon_commande_numero, d.moyen_paiement && MOYENS_DEPENSE[d.moyen_paiement]].filter(Boolean).join(" · ")}
                    </span>
                  </TableCell>
                  <TableCell>
                    {d.categorie_nom}
                    {!d.charge && <span className="block text-sm text-ink-muted">hors charges</span>}
                  </TableCell>
                  <TableCell>
                    {d.a_piece ? (
                      <a href={`/admin/depenses/${d.id}/piece`} target="_blank" rel="noopener" className="font-semibold text-orange-700 underline">
                        <ICONES.piece aria-hidden className="mr-1 inline size-4 align-[-0.15em]" />
                        Voir<span className="sr-only"> la pièce de « {d.libelle} »</span>
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-warning">
                        <ICONES.erreur aria-hidden className="size-4" />
                        Manquante
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap tabular-nums">{formatPrix(d.montant)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
            {depenses.nombre > 0 && (
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={4}>Total</TableCell>
                  <TableCell className="text-right font-semibold whitespace-nowrap tabular-nums">{formatPrix(depenses.total)}</TableCell>
                </TableRow>
              </TableFooter>
            )}
          </Table>
        </div>
        {depenses.nombre > depenses.elements.length && (
          <p className="text-sm text-ink-muted">
            {depenses.elements.length} premières dépenses affichées sur {depenses.nombre} : resserrez la période, ou exportez le rapport
            Excel depuis Finances.
          </p>
        )}
      </section>
      <section className="h-fit rounded-xl bg-white p-6">
        <h2 className="mb-4 text-lg font-semibold">Nouvelle dépense</h2>
        <FormulaireDepense categories={categories} fournisseurs={fournisseurs} bons={bonsReglables} />
      </section>
    </div>
  );
}
