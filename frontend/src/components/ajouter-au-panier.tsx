"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ajouterAuPanier } from "@/app/(boutique)/panier/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { EtatFormulaire } from "@/lib/types";
import { TexteEtat } from "@/components/ui/texte-etat";

/** `max` : plafond de quantité (« plus que N » en stock), 99 sinon. */
export function AjouterAuPanier({ produitId, max = 99 }: { produitId: number; max?: number }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(ajouterAuPanier, {});
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="produit_id" value={produitId} />
      <div className="flex items-end gap-3">
        <div className="w-24">
          <Label htmlFor="quantite" className="mb-1">
            Quantité
          </Label>
          <Input id="quantite" name="quantite" type="number" inputMode="numeric" min={1} max={max} defaultValue={1} />
        </div>
        <Button type="submit" disabled={enCours} className="flex-1">
          {enCours ? "Ajout…" : "Ajouter au panier"}
        </Button>
      </div>
      <div aria-live="polite">
        {etat.succes && (
          <TexteEtat type="succes">
            {etat.succes}{" "}
            <Link href="/panier" className="ml-2 text-orange-700 underline underline-offset-4">
              Voir le panier
            </Link>
          </TexteEtat>
        )}
        {etat.erreur && (
          <TexteEtat type="erreur" role="alert">{etat.erreur}</TexteEtat>
        )}
      </div>
    </form>
  );
}
