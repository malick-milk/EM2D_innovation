"use client";

import { useFormStatus } from "react-dom";
import { modifierQuantite } from "@/app/(boutique)/panier/actions";
import { ICONES } from "@/lib/icones";

type Props = { produitId: number; nom: string; quantite: number; max: number };

/**
 * Sélecteur de quantité « − 2 + » d'une ligne du panier.
 *
 * Astuce HTML : les deux boutons sont des `type="submit"` qui portent chacun
 * name="quantite" et une valeur différente. Le navigateur n'envoie QUE la valeur du
 * bouton cliqué : un clic sur « + » envoie quantite=3, sur « − » quantite=1. Pas de
 * bouton « Mettre à jour », et cela marche même sans JavaScript.
 * À 1, le « − » devient une corbeille : passer à 0, c'est retirer la ligne.
 */
export function QuantitePanier({ produitId, nom, quantite, max }: Props) {
  return (
    <form action={modifierQuantite}>
      <input type="hidden" name="produit_id" value={produitId} />
      <Boutons nom={nom} quantite={quantite} max={max} />
    </form>
  );
}

// useFormStatus doit être appelé DANS le <form> : d'où ce sous-composant.
function Boutons({ nom, quantite, max }: Omit<Props, "produitId">) {
  const { pending } = useFormStatus();
  const bouton =
    "flex size-11 items-center justify-center text-brun transition-colors hover:bg-sable-100 focus-visible:relative focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-40";
  return (
    <div
      role="group"
      aria-label={`Quantité de ${nom}`}
      aria-busy={pending}
      className={`inline-flex items-center overflow-hidden rounded-full border border-trait bg-white ${pending ? "opacity-60" : ""}`}
    >
      <button
        type="submit"
        name="quantite"
        value={quantite - 1}
        disabled={pending}
        aria-label={quantite === 1 ? `Retirer ${nom} du panier` : "Diminuer la quantité"}
        className={bouton}
      >
        {quantite === 1 ? <ICONES.supprimer aria-hidden className="size-4 text-danger" /> : <ICONES.moins aria-hidden className="size-4" />}
      </button>
      {/* aria-live : le lecteur d'écran annonce la nouvelle quantité après le clic */}
      <output aria-live="polite" className="min-w-8 text-center font-semibold tabular-nums">
        {quantite}
      </output>
      <button
        type="submit"
        name="quantite"
        value={quantite + 1}
        disabled={pending || quantite >= max}
        aria-label="Augmenter la quantité"
        className={bouton}
      >
        <ICONES.ajouter aria-hidden className="size-4" />
      </button>
    </div>
  );
}
