"use client";

import { useActionState } from "react";
import { ajouterAuPanier } from "@/app/(boutique)/panier/actions";
import type { EtatFormulaire } from "@/lib/types";
import { ICONES } from "@/lib/icones";

/** Bouton « panier » d'une carte produit : ajoute 1 article sans quitter la liste. */
export function AjoutRapide({ produitId, nom }: { produitId: number; nom: string }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(ajouterAuPanier, {});
  const ajoute = Boolean(etat.succes) && !enCours;
  return (
    // relative z-10 : au-dessus du lien qui couvre toute la carte
    <form action={action} className="relative z-10">
      <input type="hidden" name="produit_id" value={produitId} />
      <input type="hidden" name="quantite" value={1} />
      <button
        type="submit"
        disabled={enCours}
        aria-label={`Ajouter ${nom} au panier`}
        className="flex size-11 items-center justify-center rounded-full bg-orange-700 text-white transition-colors hover:bg-orange-800 disabled:opacity-60"
      >
        {ajoute ? <ICONES.ajoute aria-hidden className="size-5" /> : <ICONES.panierAchat aria-hidden className="size-5" />}
      </button>
      <span aria-live="polite" className="sr-only">
        {etat.succes ?? etat.erreur ?? ""}
      </span>
    </form>
  );
}
