"use client";

import { useActionState } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { sansReinitialiser } from "@/components/ui/formulaire";
import { emettreAvoir } from "@/app/admin/actions";
import type { EtatFormulaire } from "@/lib/types";

/** Annuler une facture par un avoir (comptable). Une facture ne se modifie jamais. */
export function FormulaireAvoir({ factureId, numero }: { factureId: number; numero: string }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(emettreAvoir, {});
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!confirm(`Émettre un avoir qui annule la facture ${numero} ? Ce document est définitif.`)) {
          e.preventDefault();
          return;
        }
        sansReinitialiser(action)(e);
      }}
      className="space-y-3"
      noValidate
    >
      <Message erreur={etat.erreur} succes={etat.succes} />
      <input type="hidden" name="facture_id" value={factureId} />
      <ChampTexte
        nom="motif"
        id={`motif-${factureId}`}
        libelle="Motif de l'avoir"
        aide="Imprimé sur l'avoir : retour d'article, erreur de facturation…"
        minLength={3}
        maxLength={500}
        required
      />
      <Button type="submit" variant="outline" disabled={enCours}>
        Émettre un avoir
      </Button>
    </form>
  );
}
