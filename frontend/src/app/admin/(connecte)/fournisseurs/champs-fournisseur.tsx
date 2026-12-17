import { ChampTexte } from "@/components/champ-shadcn";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Fournisseur } from "@/lib/types";

/** Champs d'un fournisseur, communs à la création et à la modification. */
export function ChampsFournisseur({ fournisseur }: { fournisseur?: Fournisseur }) {
  const f = fournisseur;
  return (
    <>
      {f && <input type="hidden" name="id" value={f.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <ChampTexte nom="nom" libelle="Nom" defaultValue={f?.nom} required maxLength={200} />
        <ChampTexte nom="contact" libelle="Personne à contacter" defaultValue={f?.contact ?? ""} />
        <ChampTexte nom="telephone" libelle="Téléphone" type="tel" defaultValue={f?.telephone ?? ""} />
        <ChampTexte nom="email" libelle="E-mail" type="email" defaultValue={f?.email ?? ""} />
        <ChampTexte nom="pays" libelle="Pays" defaultValue={f?.pays ?? "Sénégal"} />
        <ChampTexte
          nom="delai_moyen_jours"
          libelle="Délai moyen (jours)"
          type="number"
          min={0}
          max={365}
          defaultValue={f?.delai_moyen_jours ?? ""}
        />
      </div>
      <ChampTexte nom="adresse" libelle="Adresse" defaultValue={f?.adresse ?? ""} />
      <div className="space-y-1">
        <Label htmlFor="notes">Notes</Label>
        <Textarea id="notes" name="notes" defaultValue={f?.notes ?? ""} rows={3} />
      </div>
      {f && (
        <label className="flex min-h-11 items-center gap-3">
          <input type="checkbox" name="actif" defaultChecked={f.actif} className="size-5 accent-orange-700" />
          Fournisseur actif (proposé dans les bons de commande)
        </label>
      )}
    </>
  );
}
