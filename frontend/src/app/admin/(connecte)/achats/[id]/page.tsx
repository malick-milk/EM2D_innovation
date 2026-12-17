import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ErreurApi } from "@/lib/api";
import { formatDate, formatJour, formatPrix } from "@/lib/format";
import { apiAdminJson, utilisateurConnecte } from "@/lib/session";
import type { BonDetail } from "@/lib/types";
import { actionBon, receptionnerBon } from "../../../actions";
import { FormulaireAction } from "../../formulaire-action";
import { BadgeBon } from "../badge-bon";
import { LienRetour } from "@/components/lien-retour";
import { ICONES } from "@/lib/icones";

export const metadata: Metadata = { title: "Bon de commande" };

export default function PageBon({ params }: PageProps<"/admin/achats/[id]">) {
  return (
    <>
      <LienRetour href="/admin/achats">Achats</LienRetour>
      <Suspense fallback={<p className="mt-6 text-ink-muted">Chargement…</p>}>
        <Contenu params={params} />
      </Suspense>
    </>
  );
}

async function Contenu({ params }: Pick<PageProps<"/admin/achats/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  let bon: BonDetail;
  try {
    bon = await apiAdminJson<BonDetail>(`/api/admin/bons-commande/${id}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) notFound();
    throw erreur;
  }
  const moi = await utilisateurConnecte();
  const peutSaisir = moi.role === "gestionnaire" || moi.role === "administrateur";
  const aRecevoir = bon.statut === "envoye" || bon.statut === "partiellement_recu";

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold">{bon.numero}</h1>
        <BadgeBon statut={bon.statut} />
      </div>
      <p className="mt-1 text-ink-muted">
        {bon.fournisseur_nom} · créé le {formatDate(bon.cree_le)}
        {bon.date_commande && <> · envoyé le {formatJour(bon.date_commande)}</>}
        {bon.date_livraison_prevue && <> · livraison prévue le {formatJour(bon.date_livraison_prevue)}</>}
      </p>
      {bon.notes && <p className="mt-2 whitespace-pre-line">{bon.notes}</p>}

      <section className="mt-6 rounded-xl bg-white p-6">
        <h2 className="sr-only">Lignes</h2>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Produit</TableHead>
              <TableHead className="text-right">Commandé</TableHead>
              <TableHead className="text-right">Reçu</TableHead>
              <TableHead className="text-right">Prix HT</TableHead>
              <TableHead className="text-right">Total HT</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bon.lignes.map((l) => (
              <TableRow key={l.id}>
                <TableCell>
                  <Link href={`/admin/produits/${l.produit_id}`} className="font-semibold hover:text-orange-700">
                    {l.produit_nom}
                  </Link>
                  <span className="block font-mono text-sm text-ink-muted">{l.produit_reference}</span>
                </TableCell>
                <TableCell className="text-right tabular-nums">{l.quantite_commandee}</TableCell>
                <TableCell className="text-right tabular-nums">{l.quantite_recue}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(l.prix_achat_unitaire)}</TableCell>
                <TableCell className="text-right tabular-nums">{formatPrix(l.total_ht)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={4}>Total HT</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{formatPrix(bon.total_ht)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </section>

      {peutSaisir && aRecevoir && (
        <section className="mt-6 rounded-xl bg-white p-6">
          <h2 className="text-lg font-semibold">Réception</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Comptez ce qui est arrivé. Une livraison partielle est normale : le reste restera attendu. Un surplus se saisit comme un
            ajustement motivé.
          </p>
          <FormulaireAction action={receptionnerBon} bouton="Entrer en stock" icone={ICONES.succes} className="mt-4 space-y-4">
            <input type="hidden" name="id" value={bon.id} />
            <ul className="space-y-3">
              {bon.lignes
                .filter((l) => l.reste_a_recevoir > 0)
                .map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-3">
                    <input type="hidden" name="ligne_id" value={l.id} />
                    <label htmlFor={`recu-${l.id}`} className="min-w-56 flex-1">
                      {l.produit_nom} <span className="text-ink-muted">(reste {l.reste_a_recevoir})</span>
                    </label>
                    <Input
                      id={`recu-${l.id}`}
                      name="quantite"
                      type="number"
                      min={0}
                      max={l.reste_a_recevoir}
                      defaultValue={l.reste_a_recevoir}
                      inputMode="numeric"
                      className="w-28"
                    />
                  </li>
                ))}
            </ul>
          </FormulaireAction>
        </section>
      )}

      {peutSaisir && (bon.statut === "brouillon" || bon.statut === "envoye") && (
        <section className="mt-6 flex flex-wrap gap-4 rounded-xl bg-white p-6">
          {bon.statut === "brouillon" && (
            <FormulaireAction action={actionBon} bouton="Marquer comme envoyé au fournisseur" icone={ICONES.envoyer}>
              <input type="hidden" name="id" value={bon.id} />
              <input type="hidden" name="action" value="envoyer" />
            </FormulaireAction>
          )}
          <FormulaireAction action={actionBon} bouton="Annuler ce bon" variante="destructive" icone={ICONES.refuse}>
            <input type="hidden" name="id" value={bon.id} />
            <input type="hidden" name="action" value="annuler" />
          </FormulaireAction>
        </section>
      )}
    </>
  );
}
