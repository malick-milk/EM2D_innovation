import { ChampTexte } from "@/components/champ-shadcn";
import { Label } from "@/components/ui/label";
import { aujourdhuiDakar, MOYENS_DEPENSE } from "@/lib/format";
import type { BonResume, CategorieDepense, Depense, Fournisseur } from "@/lib/types";
import { enregistrerDepense } from "../../actions-gestion";
import { FormulaireAction } from "../formulaire-action";

const SELECT = "h-11 w-full rounded-lg border border-input bg-white px-3";

/** Saisie ou correction d'une dépense, avec sa pièce justificative facultative. */
export function FormulaireDepense({
  categories,
  fournisseurs,
  bons,
  depense,
}: {
  categories: CategorieDepense[];
  fournisseurs: Fournisseur[];
  bons: BonResume[];
  depense?: Depense;
}) {
  return (
    <FormulaireAction action={enregistrerDepense} viderApresSucces={!depense} bouton={depense ? "Enregistrer les modifications" : "Enregistrer la dépense"}>
      {depense && <input type="hidden" name="id" value={depense.id} />}
      <div className="space-y-1">
        <Label htmlFor="categorie_id">Catégorie</Label>
        <select id="categorie_id" name="categorie_id" required defaultValue={depense?.categorie_id ?? ""} className={SELECT}>
          <option value="">Choisir…</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nom}
              {c.charge ? "" : " (hors charges)"}
            </option>
          ))}
        </select>
      </div>
      <ChampTexte nom="libelle" libelle="Libellé" required minLength={3} maxLength={200} defaultValue={depense?.libelle} placeholder="Facture Senelec novembre" />
      <div className="grid gap-4 sm:grid-cols-2">
        <ChampTexte nom="montant" libelle="Montant TTC (FCFA)" required inputMode="decimal" defaultValue={depense?.montant} />
        <ChampTexte nom="date_depense" libelle="Date" type="date" required max={aujourdhuiDakar()} defaultValue={depense?.date_depense ?? aujourdhuiDakar()} />
      </div>
      <div className="space-y-1">
        <Label htmlFor="moyen_paiement">Payé par</Label>
        <select id="moyen_paiement" name="moyen_paiement" defaultValue={depense?.moyen_paiement ?? ""} className={SELECT}>
          <option value="">Non précisé</option>
          {Object.entries(MOYENS_DEPENSE).map(([valeur, libelle]) => (
            <option key={valeur} value={valeur}>
              {libelle}
            </option>
          ))}
        </select>
      </div>
      <details className="rounded-lg border border-border p-3" open={Boolean(depense?.fournisseur_id || depense?.bon_commande_id)}>
        <summary className="min-h-11 cursor-pointer content-center font-semibold">Fournisseur ou bon de commande (facultatif)</summary>
        <div className="mt-3 space-y-4">
          <div className="space-y-1">
            <Label htmlFor="bon_commande_id">Bon de commande réglé</Label>
            <select id="bon_commande_id" name="bon_commande_id" defaultValue={depense?.bon_commande_id ?? ""} className={SELECT}>
              <option value="">Aucun</option>
              {bons.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.numero} · {b.fournisseur_nom}
                </option>
              ))}
            </select>
            <p className="text-sm text-ink-muted">Le fournisseur est alors déduit du bon.</p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="fournisseur_id">Fournisseur</Label>
            <select id="fournisseur_id" name="fournisseur_id" defaultValue={depense?.fournisseur_id ?? ""} className={SELECT}>
              <option value="">Aucun</option>
              {fournisseurs.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.nom}
                </option>
              ))}
            </select>
          </div>
        </div>
      </details>
      <ChampTexte
        nom="piece"
        libelle={depense?.a_piece ? "Remplacer la pièce justificative" : "Pièce justificative"}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        aide="Facture ou reçu : PDF, JPEG, PNG ou WebP, 5 Mo maximum. Une photo prise au téléphone suffit."
      />
    </FormulaireAction>
  );
}
