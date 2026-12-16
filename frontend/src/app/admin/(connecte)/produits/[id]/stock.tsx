import Link from "next/link";
import { ChampTexte } from "@/components/champ-shadcn";
import { Label } from "@/components/ui/label";
import { formatDate, formatPrix, LIBELLES_MOUVEMENT, MOUVEMENTS_MANUELS, quantiteSignee } from "@/lib/format";
import { apiAdminJson } from "@/lib/session";
import type { Fournisseur, Mouvement, Page, ProduitAdmin, Tarif } from "@/lib/types";
import { definirTarif, enregistrerMouvement, retirerTarif } from "../../../actions";
import { FormulaireAction } from "../../formulaire-action";

/** Carte « Stock » de la fiche produit : état, saisie d'un mouvement, historique. */
export async function CarteStock({ produit, peutSaisir }: { produit: ProduitAdmin; peutSaisir: boolean }) {
  const historique = await apiAdminJson<Page<Mouvement>>(`/api/admin/produits/${produit.id}/mouvements?taille=10`);
  const alerte = produit.stock_actuel <= produit.seuil_alerte;
  return (
    <section className="rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">Stock</h2>
      <p className={`mt-2 text-3xl font-bold tabular-nums ${produit.stock_actuel === 0 ? "text-danger" : alerte ? "text-warning" : ""}`}>
        {produit.stock_actuel}
      </p>
      <p className="text-sm text-ink-muted">
        Seuil d&apos;alerte : {produit.seuil_alerte} · coût moyen HT : {formatPrix(produit.prix_achat_ref)}
        {produit.stock_actuel === 0 ? " · affiché « Rupture de stock » en boutique" : ""}
      </p>

      {peutSaisir && historique.total === 0 && (
        <p className="mt-4 rounded-lg bg-orange-100 p-3 text-sm">
          Pas encore de stock initial.{" "}
          <Link href="/admin/stock" className="font-semibold text-orange-700 underline">
            Saisir l&apos;inventaire initial
          </Link>
        </p>
      )}

      {peutSaisir && historique.total > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-orange-700">Saisir un mouvement</summary>
          <FormulaireAction action={enregistrerMouvement} bouton="Enregistrer le mouvement" className="mt-2 space-y-3">
            <input type="hidden" name="produit_id" value={produit.id} />
            <div className="space-y-1">
              <Label htmlFor="type-mouvement">Type</Label>
              <select id="type-mouvement" name="type" className="h-11 w-full rounded-lg border border-input bg-white px-3">
                {Object.entries(MOUVEMENTS_MANUELS).map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </select>
            </div>
            <ChampTexte
              nom="quantite"
              id="quantite-mouvement"
              libelle="Quantité"
              type="number"
              required
              aide="Ajustement : négatif pour retirer (casse, perte), positif pour ajouter."
            />
            <ChampTexte nom="motif" id="motif-mouvement" libelle="Motif" required minLength={3} aide="Obligatoire : il reste dans l'historique." />
          </FormulaireAction>
        </details>
      )}

      {historique.total > 0 && (
        <>
          <h3 className="mt-6 font-semibold">Derniers mouvements</h3>
          <ul className="mt-2 divide-y divide-border text-sm">
            {historique.elements.map((m) => (
              <li key={m.id} className="py-2">
                <p className="flex justify-between gap-2">
                  <span className="font-semibold">{LIBELLES_MOUVEMENT[m.type]}</span>
                  <span className={`tabular-nums ${m.quantite < 0 ? "text-danger" : "text-success"}`}>
                    {quantiteSignee(m.quantite)} → {m.stock_apres}
                  </span>
                </p>
                <p className="text-ink-muted">
                  {formatDate(m.cree_le)} · {m.motif}
                  {m.auteur_nom && <> · {m.auteur_nom}</>}
                </p>
              </li>
            ))}
          </ul>
          {historique.total > historique.elements.length && (
            <p className="mt-2 text-sm text-ink-muted">{historique.total} mouvements au total.</p>
          )}
        </>
      )}
    </section>
  );
}

/** Prix d'achat chez chaque fournisseur (ERP-02). */
export async function CarteTarifs({ produit, peutSaisir }: { produit: ProduitAdmin; peutSaisir: boolean }) {
  const [tarifs, fournisseurs] = await Promise.all([
    apiAdminJson<Tarif[]>(`/api/admin/produits/${produit.id}/tarifs`),
    apiAdminJson<Fournisseur[]>("/api/admin/fournisseurs?actifs=true"),
  ]);
  return (
    <section className="rounded-xl bg-white p-6">
      <h2 className="text-lg font-semibold">Fournisseurs</h2>
      {tarifs.length === 0 ? (
        <p className="mt-2 text-sm text-ink-muted">Aucun prix d&apos;achat enregistré.</p>
      ) : (
        <ul className="mt-2 divide-y divide-border">
          {tarifs.map((t) => (
            <li key={t.fournisseur_id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>
                <Link href={`/admin/fournisseurs/${t.fournisseur_id}`} className="font-semibold hover:text-orange-700">
                  {t.fournisseur_nom}
                </Link>
                {t.fournisseur_principal && <span className="ml-2 text-sm text-success">Principal</span>}
              </span>
              <span className="flex items-center gap-3">
                <span className="tabular-nums">{formatPrix(t.prix_achat)}</span>
                {peutSaisir && (
                  <form action={retirerTarif}>
                    <input type="hidden" name="produit_id" value={produit.id} />
                    <input type="hidden" name="fournisseur_id" value={t.fournisseur_id} />
                    <button type="submit" className="min-h-11 text-sm text-danger underline">
                      Retirer<span className="sr-only"> {t.fournisseur_nom}</span>
                    </button>
                  </form>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {peutSaisir && fournisseurs.length > 0 && (
        <details className="mt-4">
          <summary className="min-h-11 cursor-pointer py-2 font-semibold text-orange-700">Ajouter ou modifier un prix</summary>
          <FormulaireAction action={definirTarif} bouton="Enregistrer le prix" className="mt-2 space-y-3">
            <input type="hidden" name="produit_id" value={produit.id} />
            <div className="space-y-1">
              <Label htmlFor="tarif-fournisseur">Fournisseur</Label>
              <select id="tarif-fournisseur" name="fournisseur_id" className="h-11 w-full rounded-lg border border-input bg-white px-3">
                {fournisseurs.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.nom}
                  </option>
                ))}
              </select>
            </div>
            <ChampTexte nom="prix_achat" id="tarif-prix" libelle="Prix d'achat HT (FCFA)" inputMode="decimal" required />
            <ChampTexte nom="reference_fournisseur" id="tarif-ref" libelle="Référence chez le fournisseur" />
            <label className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name="fournisseur_principal" className="size-5 accent-orange-700" />
              Fournisseur principal de ce produit
            </label>
          </FormulaireAction>
        </details>
      )}
    </section>
  );
}
