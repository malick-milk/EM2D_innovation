"use client";

import type { LucideIcon } from "lucide-react";
import { type ReactNode, useActionState, useEffect, useRef } from "react";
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
  viderApresSucces = false,
  icone: Icone,
  children,
}: {
  action: Action;
  bouton: string;
  enCours?: string;
  variante?: "default" | "outline" | "destructive";
  className?: string;
  /** Formulaire de saisie en série (nouvelle dépense…) : vidé une fois enregistré, pour ne pas l'envoyer deux fois. */
  viderApresSucces?: boolean;
  /** Icône Lucide du bouton (ICONES.envoyer…), placée avant le libellé. */
  icone?: LucideIcon;
  children?: ReactNode;
}) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(serveur, {});
  const formulaire = useRef<HTMLFormElement>(null);
  useEffect(() => {
    // `etat` est un nouvel objet à chaque réponse : l'effet repasse après chaque succès
    if (viderApresSucces && etat.succes) formulaire.current?.reset();
  }, [etat, viderApresSucces]);
  return (
    <form ref={formulaire} action={action} onSubmit={sansReinitialiser(action)} className={className}>
      <Message erreur={etat.erreur} succes={etat.succes} />
      {children}
      <Button type="submit" disabled={enCours} variant={variante}>
        {Icone && <Icone data-icon="inline-start" aria-hidden />}
        {enCours ? libelleEnCours : bouton}
      </Button>
    </form>
  );
}
