import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import { ErreurApi } from "@/lib/api";
import { formatDate, formatPrix } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { BonResume, CategorieDepense, Depense, Fournisseur, Page } from "@/lib/types";
import { supprimerDepense } from "../../../actions-gestion";
import { FormulaireDepense } from "../formulaire-depense";
import { LienRetour } from "@/components/lien-retour";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = { title: "Dépense" };

export default function PageDepense({ params }: PageProps<"/admin/depenses/[id]">) {
  return (
    <>
      <LienRetour href="/admin/depenses">Dépenses</LienRetour>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/admin/depenses/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let depense: Depense;
  try {
    depense = await apiAdminJson<Depense>(`/api/admin/depenses/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const [categories, fournisseurs, bons] = await Promise.all([
    apiAdminJson<CategorieDepense[]>("/api/admin/depenses/categories"),
    apiAdminJson<Fournisseur[]>("/api/admin/fournisseurs?actifs=true"),
    apiAdminJson<Page<BonResume>>("/api/admin/bons-commande?taille=100"),
  ]);
  return (
    <>
      <h1 className="mt-2 text-2xl font-bold">{depense.libelle}</h1>
      <p className="mt-1 text-ink-muted">
        {formatPrix(depense.montant)} · {depense.categorie_nom} · saisie le {formatDate(depense.cree_le)}
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section className="rounded-xl bg-white p-6">
          <h2 className="mb-4 text-lg font-semibold">Corriger</h2>
          <FormulaireDepense
            categories={categories}
            fournisseurs={fournisseurs}
            bons={bons.elements.filter((b) => b.statut !== "brouillon" && b.statut !== "annule")}
            depense={depense}
          />
        </section>
        <aside className="h-fit space-y-4 rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Pièce justificative</h2>
          {depense.a_piece ? (
            <a href={`/admin/depenses/${depense.id}/piece`} target="_blank" rel="noopener" className="font-semibold text-orange-700 underline">
              <ICONES.piece aria-hidden className="mr-1.5 inline size-4 align-[-0.15em]" />
              Ouvrir la pièce
            </a>
          ) : (
            <p className="text-warning">Aucune pièce : ajoutez la facture ou le reçu avec le formulaire.</p>
          )}
          <form action={supprimerDepense} className="border-t border-border pt-4">
            <input type="hidden" name="id" value={depense.id} />
            <p className="mb-3 text-sm text-ink-muted">Saisie en double ou par erreur ? La suppression est tracée dans le journal d&apos;audit.</p>
            <Button type="submit" variant="destructive">
              <ICONES.supprimer data-icon="inline-start" aria-hidden />
            Supprimer la dépense
            </Button>
          </form>
        </aside>
      </div>
    </>
  );
}
