"use client";

import { useActionState } from "react";
import { Champ, Message } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { EtatFormulaire } from "@/lib/types";
import { verifierCode } from "../../actions";

export function FormulaireCode() {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(verifierCode, {});
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-5">
      <Message erreur={etat.erreur} />
      {/* one-time-code : le téléphone propose le code reçu ; pas de type="number" (zéros en tête) */}
      <Champ
        libelle="Code"
        name="code"
        autoComplete="one-time-code"
        inputMode="text"
        autoCapitalize="characters"
        spellCheck={false}
        maxLength={20}
        required
        autoFocus
      />
      <button type="submit" disabled={enCours} className={`${classesBouton("primaire")} w-full`}>
        {enCours ? "Vérification…" : "Valider"}
      </button>
    </form>
  );
}
