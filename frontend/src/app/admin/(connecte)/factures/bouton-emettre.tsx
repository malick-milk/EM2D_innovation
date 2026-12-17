"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { emettreFacturesEnAttente } from "@/app/admin/actions";
import type { EtatFormulaire } from "@/lib/types";
import { ICONES } from "@/lib/icones";

/** Rattrapage : facturer les commandes livrées avant la saisie du NINEA et du RCCM. */
export function BoutonEmettre({ nombre }: { nombre: number }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire>(emettreFacturesEnAttente, {});
  return (
    <form action={action} className="space-y-3">
      <Message erreur={etat.erreur} succes={etat.succes} />
      <Button type="submit" disabled={enCours}>
        <ICONES.facture data-icon="inline-start" aria-hidden />
        Émettre {nombre > 1 ? `les ${nombre} factures` : "la facture"}
      </Button>
    </form>
  );
}
