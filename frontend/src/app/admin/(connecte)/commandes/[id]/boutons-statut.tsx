"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { ACTIONS_STATUT } from "@/lib/format";
import type { EtatFormulaire, StatutCommande } from "@/lib/types";
import { changerStatutCommande } from "@/app/admin/actions";

/** Un bouton par statut autorisé : la machine à états vient de l'API (statuts_suivants). */
export function BoutonsStatut({ id, suivants }: { id: number; suivants: StatutCommande[] }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(changerStatutCommande, {});
  if (suivants.length === 0) return <p className="text-ink-muted">Commande terminée : plus aucun changement possible.</p>;
  return (
    <div className="space-y-3">
      <Message erreur={etat.erreur} />
      <div className="flex flex-wrap gap-3">
        {suivants.map((statut) => (
          <form
            key={statut}
            action={action}
            onSubmit={(e) => {
              if (statut === "annulee" && !confirm("Annuler cette commande ? Ce choix est définitif.")) e.preventDefault();
            }}
          >
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="statut" value={statut} />
            <Button type="submit" variant={statut === "annulee" ? "destructive" : "default"} disabled={enCours}>
              {ACTIONS_STATUT[statut]}
            </Button>
          </form>
        ))}
      </div>
    </div>
  );
}
