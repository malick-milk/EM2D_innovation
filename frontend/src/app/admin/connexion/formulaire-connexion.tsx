"use client";

import { useActionState } from "react";
import { Champ, Message } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { EtatFormulaire } from "@/lib/types";
import { seConnecter } from "../actions";

export function FormulaireConnexion() {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(seConnecter, {});
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-5">
      <Message erreur={etat.erreur} />
      <Champ libelle="E-mail" name="email" type="email" autoComplete="username" required />
      <Champ libelle="Mot de passe" name="mot_de_passe" type="password" autoComplete="current-password" required />
      <button type="submit" disabled={enCours} className={`${classesBouton("primaire")} w-full`}>
        {enCours ? "Connexion…" : "Se connecter"}
      </button>
    </form>
  );
}
