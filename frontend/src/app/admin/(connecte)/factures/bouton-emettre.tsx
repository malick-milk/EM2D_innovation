"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { emettreFacturesEnAttente } from "@/app/admin/actions";
import type { EtatFormulaire } from "@/lib/types";

/** Rattrapage : facturer les commandes livrées avant la saisie du NINEA et du RCCM. */
export function BoutonEmettre({ nombre }: { nombre: number }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire>(emettreFacturesEnAttente, {});
  return (
    <form action={action} className="space-y-3">
      <Message erreur={etat.erreur} succes={etat.succes} />
      <Button type="submit" disabled={enCours}>
        Émettre {nombre > 1 ? `les ${nombre} factures` : "la facture"}
      </Button>
    </form>
  );
}
