"use client";

import { useActionState } from "react";
import { Champ, Liste, Message, ZoneTexte } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { Categorie, EtatFormulaire, ProduitAdmin } from "@/lib/types";
import { enregistrerProduit } from "../../actions";

type Props = { produit?: ProduitAdmin; categories: Categorie[] };

export function FormulaireProduit({ produit, categories }: Props) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(enregistrerProduit, {});
  const racines = categories.filter((c) => c.parent_id === null);

  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-5">
      <Message erreur={etat.erreur} succes={etat.succes} />
      {produit && <input type="hidden" name="id" value={produit.id} />}

      <div className="grid gap-5 sm:grid-cols-[180px_1fr]">
        <Champ
          libelle="Référence"
          name="reference"
          defaultValue={produit?.reference}
          disabled={Boolean(produit)} // une référence ne change jamais (elle figure sur les factures)
          required
          pattern="[A-Za-z]{3}-[0-9]{4,}"
          placeholder="RES-0001"
          aide={produit ? "Non modifiable" : "3 lettres, un tiret, 4 chiffres"}
        />
        <Champ libelle="Nom" name="nom" defaultValue={produit?.nom} required maxLength={200} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <Liste libelle="Catégorie" name="categorie_id" defaultValue={produit?.categorie.id} required>
          {racines.map((r) => (
            <optgroup key={r.id} label={r.nom}>
              <option value={r.id}>{r.nom} (général)</option>
              {categories
                .filter((c) => c.parent_id === r.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nom}
                  </option>
                ))}
            </optgroup>
          ))}
        </Liste>
        <Champ libelle="Marque" name="marque" defaultValue={produit?.marque ?? ""} maxLength={200} />
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <Champ libelle="Prix de vente HT (FCFA)" name="prix_vente_ht" inputMode="decimal" defaultValue={produit ? Number(produit.prix_vente_ht) : ""} required />
        <Champ libelle="Prix d'achat (FCFA)" name="prix_achat_ref" inputMode="decimal" defaultValue={produit ? Number(produit.prix_achat_ref) : ""} aide="Interne : sert à calculer la marge" />
        <Champ libelle="TVA (%)" name="taux_tva" inputMode="decimal" defaultValue={produit ? Number(produit.taux_tva) : 0} aide="0 pour le moment (D-015)" />
      </div>

      <ZoneTexte libelle="Description" name="description" rows={6} defaultValue={produit?.description ?? ""} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Champ libelle="Seuil d'alerte de stock" name="seuil_alerte" type="number" min={0} defaultValue={produit?.seuil_alerte ?? 5} />
        <label className="flex items-center gap-3 self-end pb-2">
          <input type="checkbox" name="publie" defaultChecked={produit?.publie} className="size-5 accent-orange-700" />
          <span className="font-semibold">Publié sur la boutique</span>
        </label>
      </div>

      <button type="submit" disabled={enCours} className={classesBouton("primaire")}>
        {enCours ? "Enregistrement…" : produit ? "Enregistrer les modifications" : "Créer le produit"}
      </button>
    </form>
  );
}
