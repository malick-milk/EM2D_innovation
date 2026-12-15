"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type ProduitChoix = { id: number; reference: string; nom: string; stock_actuel: number };

/**
 * Lignes « produit + quantité (+ prix) » d'un formulaire : bon de commande ou vente
 * saisie par l'équipe. Les champs portent le même nom sur chaque ligne
 * (produit_id, quantite, prix) : la Server Action les relit avec FormData.getAll().
 */
export function LignesProduits({
  produits,
  avecPrix = false,
  initial,
  montrerStock = false,
}: {
  produits: ProduitChoix[];
  avecPrix?: boolean;
  initial?: number;
  montrerStock?: boolean;
}) {
  // Chaque ligne garde une clé stable : supprimer la 2e ne mélange pas les saisies
  const [cles, setCles] = useState<number[]>([0]);
  const [suivante, setSuivante] = useState(1);

  return (
    <fieldset className="space-y-3">
      <legend className="mb-2 font-semibold">Produits</legend>
      {cles.map((cle, rang) => (
        <div key={cle} className="flex flex-wrap items-end gap-3 rounded-lg border border-border p-3">
          <div className="min-w-56 flex-1 space-y-1">
            <Label htmlFor={`produit-${cle}`}>Produit {rang + 1}</Label>
            <select
              id={`produit-${cle}`}
              name="produit_id"
              defaultValue={rang === 0 && initial ? String(initial) : ""}
              required={rang === 0}
              className="h-11 w-full rounded-lg border border-input bg-white px-3"
            >
              <option value="">Choisir…</option>
              {produits.map((p) => (
                <option key={p.id} value={p.id} disabled={montrerStock && p.stock_actuel === 0}>
                  {p.reference} · {p.nom}
                  {montrerStock ? ` (${p.stock_actuel === 0 ? "rupture" : `${p.stock_actuel} en stock`})` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="w-24 space-y-1">
            <Label htmlFor={`quantite-${cle}`}>Quantité</Label>
            <Input id={`quantite-${cle}`} name="quantite" type="number" min={1} max={100000} defaultValue={1} required inputMode="numeric" />
          </div>
          {avecPrix && (
            <div className="w-40 space-y-1">
              <Label htmlFor={`prix-${cle}`}>Prix unitaire HT</Label>
              <Input id={`prix-${cle}`} name="prix" inputMode="decimal" placeholder="Prix fournisseur" />
            </div>
          )}
          {cles.length > 1 && (
            <Button type="button" variant="outline" onClick={() => setCles(cles.filter((c) => c !== cle))}>
              Retirer<span className="sr-only"> le produit {rang + 1}</span>
            </Button>
          )}
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        onClick={() => {
          setCles([...cles, suivante]);
          setSuivante(suivante + 1);
        }}
      >
        + Ajouter un produit
      </Button>
    </fieldset>
  );
}
