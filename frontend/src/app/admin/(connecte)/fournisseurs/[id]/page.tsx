import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErreurApi } from "@/lib/api";
import { formatPrix } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { Fournisseur, Tarif } from "@/lib/types";
import { enregistrerFournisseur } from "../../../actions";
import { FormulaireAction } from "../../formulaire-action";
import { ChampsFournisseur } from "../champs-fournisseur";
import { LienRetour } from "@/components/lien-retour";

export const metadata: Metadata = { title: "Fournisseur" };

export default function PageFournisseur({ params }: PageProps<"/admin/fournisseurs/[id]">) {
  return (
    <>
      <LienRetour href="/admin/fournisseurs">Fournisseurs</LienRetour>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/admin/fournisseurs/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let fournisseur: Fournisseur;
  try {
    fournisseur = await apiAdminJson<Fournisseur>(`/api/admin/fournisseurs/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const [tarifs, moi] = await Promise.all([apiAdminJson<Tarif[]>(`/api/admin/fournisseurs/${id}/tarifs`), utilisateurConnecte()]);
  const peutSaisir = moi.role === "gestionnaire" || moi.role === "administrateur";

  return (
    <>
      <h1 className="mt-2 text-2xl font-bold">{fournisseur.nom}</h1>
      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_420px]">
        <section className="rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Produits et prix d&apos;achat</h2>
          {tarifs.length === 0 ? (
            <p className="mt-3 text-ink-muted">Aucun prix enregistré. Ajoutez-les depuis la fiche de chaque produit.</p>
          ) : (
            <Table className="mt-4">
              <TableHeader>
                <TableRow>
                  <TableHead>Produit</TableHead>
                  <TableHead>Réf. fournisseur</TableHead>
                  <TableHead className="text-right">Prix HT</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tarifs.map((t) => (
                  <TableRow key={t.produit_id}>
                    <TableCell>
                      <Link href={`/admin/produits/${t.produit_id}`} className="font-semibold hover:text-orange-700">
                        {t.produit_nom}
                      </Link>
                      {t.fournisseur_principal && <span className="ml-2 text-sm text-success">Principal</span>}
                    </TableCell>
                    <TableCell className="font-mono text-sm">{t.reference_fournisseur ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPrix(t.prix_achat)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Link href={`/admin/achats?fournisseur=${fournisseur.id}`} className="mt-4 inline-block font-semibold text-orange-700 underline underline-offset-4">
            Voir ses bons de commande
          </Link>
        </section>
        {peutSaisir && (
          <section className="h-fit rounded-xl bg-white p-6">
            <h2 className="text-lg font-semibold">Modifier</h2>
            <FormulaireAction action={enregistrerFournisseur} bouton="Enregistrer" className="mt-4 space-y-4">
              <ChampsFournisseur fournisseur={fournisseur} />
            </FormulaireAction>
          </section>
        )}
      </div>
    </>
  );
}
