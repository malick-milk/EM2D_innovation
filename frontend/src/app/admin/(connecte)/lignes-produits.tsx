"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ICONES } from "@/lib/icones";

export type ProduitChoix = { id: number; reference: string; nom: string; stock_actuel: number };

/** Ligne déjà saisie (modification d'un devis) : les champs partent remplis. */
export type LigneInitiale = { produit_id: number; quantite: number; prix?: string; remise?: string };

/**
 * Lignes « produit + quantité (+ prix) » d'un formulaire : bon de commande ou vente
 * saisie par l'équipe. Les champs portent le même nom sur chaque ligne
 * (produit_id, quantite, prix, remise) : la Server Action les relit avec FormData.getAll().
 */
export function LignesProduits({
  produits,
  avecPrix = false,
  initial,
  montrerStock = false,
  avecRemise = false,
  aidePrix = "Prix fournisseur",
  lignesInitiales = [],
}: {
  produits: ProduitChoix[];
  avecPrix?: boolean;
  initial?: number;
  montrerStock?: boolean;
  avecRemise?: boolean;
  aidePrix?: string;
  lignesInitiales?: LigneInitiale[];
}) {
  // Chaque ligne garde une clé stable : supprimer la 2e ne mélange pas les saisies
  const depart = Math.max(1, lignesInitiales.length);
  const [cles, setCles] = useState<number[]>(() => Array.from({ length: depart }, (_, i) => i));
  const [suivante, setSuivante] = useState(depart);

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
              defaultValue={lignesInitiales[cle] ? String(lignesInitiales[cle].produit_id) : rang === 0 && initial ? String(initial) : ""}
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
            <Input id={`quantite-${cle}`} name="quantite" type="number" min={1} max={100000} defaultValue={lignesInitiales[cle]?.quantite ?? 1} required inputMode="numeric" />
          </div>
          {avecPrix && (
            <div className="w-40 space-y-1">
              <Label htmlFor={`prix-${cle}`}>Prix unitaire HT</Label>
              <Input
                id={`prix-${cle}`}
                name="prix"
                inputMode="decimal"
                placeholder={aidePrix}
                defaultValue={lignesInitiales[cle]?.prix}
              />
            </div>
          )}
          {avecRemise && (
            <div className="w-28 space-y-1">
              <Label htmlFor={`remise-${cle}`}>Remise %</Label>
              <Input
                id={`remise-${cle}`}
                name="remise"
                type="number"
                min={0}
                max={100}
                step="0.01"
                inputMode="decimal"
                defaultValue={lignesInitiales[cle]?.remise ?? "0"}
              />
            </div>
          )}
          {cles.length > 1 && (
            <Button type="button" variant="outline" onClick={() => setCles(cles.filter((c) => c !== cle))}>
              <ICONES.retirer data-icon="inline-start" aria-hidden />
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
        <ICONES.ajouter data-icon="inline-start" aria-hidden />
        Ajouter un produit
      </Button>
    </fieldset>
  );
}
