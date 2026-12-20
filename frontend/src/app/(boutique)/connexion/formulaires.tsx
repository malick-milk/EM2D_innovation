"use client";

import { useActionState } from "react";
import { ChampTexte } from "@/components/champ-shadcn";
import { Button } from "@/components/ui/button";
import { Message } from "@/components/ui/champ";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { EtatFormulaire } from "@/lib/types";
import { connecterClient, creerCompte } from "./actions";

export function FormulaireConnexion({ suite }: { suite?: string }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(connecterClient, {});
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-4" noValidate>
      <Message erreur={etat.erreur} />
      <input type="hidden" name="suite" value={suite ?? ""} />
      <ChampTexte nom="email" libelle="E-mail" type="email" autoComplete="email" required />
      <ChampTexte nom="mot_de_passe" libelle="Mot de passe" type="password" autoComplete="current-password" required />
      <Button type="submit" disabled={enCours} className="w-full">
        {enCours ? "Connexion…" : "Se connecter"}
      </Button>
    </form>
  );
}

export function FormulaireInscription({ suite }: { suite?: string }) {
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(creerCompte, {});
  const erreurs = etat.champs ?? {};
  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-4" noValidate>
      <Message erreur={etat.erreur} />
      <input type="hidden" name="suite" value={suite ?? ""} />
      <ChampTexte nom="nom_complet" libelle="Nom complet" autoComplete="name" required erreur={erreurs.nom_complet} />
      <ChampTexte nom="email" libelle="E-mail" type="email" autoComplete="email" required erreur={erreurs.email} />
      <ChampTexte nom="telephone" libelle="Téléphone (facultatif)" type="tel" autoComplete="tel" placeholder="77 123 45 67" />
      <ChampTexte
        nom="mot_de_passe"
        libelle="Mot de passe"
        type="password"
        autoComplete="new-password"
        required
        minLength={12}
        erreur={erreurs.mot_de_passe}
        aide="12 caractères minimum, sans votre nom. Une courte phrase, facile à retenir, vaut mieux que « Motdepasse1! »."
      />
      <label className="flex items-start gap-3">
        <input type="checkbox" name="consentement_marketing" className="mt-0.5 size-5 shrink-0 accent-orange-700" />
        <span className="text-sm">J&apos;accepte de recevoir les offres d&apos;EM2D Innovation (facultatif).</span>
      </label>
      <Button type="submit" disabled={enCours} className="w-full">
        {enCours ? "Création…" : "Créer mon compte"}
      </Button>
    </form>
  );
}
