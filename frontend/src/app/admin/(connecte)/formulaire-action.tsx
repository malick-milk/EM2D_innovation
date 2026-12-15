"use client";

import { type ReactNode, useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { EtatFormulaire } from "@/lib/types";

type Action = (etat: EtatFormulaire, donnees: FormData) => Promise<EtatFormulaire>;

/**
 * Formulaire générique du back-office : une Server Action, son message de retour,
 * un bouton qui se désactive pendant l'envoi. Les champs sont passés en enfants.
 */
export function FormulaireAction({
  action: serveur,
  bouton,
  enCours: libelleEnCours = "Enregistrement…",
  variante = "default",
  className = "space-y-4",
  children,
}: {
  action: Action;
  bouton: string;
  enCours?: string;
  variante?: "default" | "outline" | "destructive";
  className?: string;
  children?: ReactNode;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(serveur, {});
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className={className}>
      <Message erreur={etat.erreur} succes={etat.succes} />
      {children}
      <Button type="submit" disabled={enCours} variant={variante}>
        {enCours ? libelleEnCours : bouton}
      </Button>
    </form>
  );
}
