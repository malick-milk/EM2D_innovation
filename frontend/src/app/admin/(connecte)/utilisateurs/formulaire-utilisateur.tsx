"use client";

import { useActionState } from "react";
import { Champ, Liste, Message } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import type { EtatFormulaire } from "@/lib/types";
import { creerUtilisateur } from "../../actions";

export function FormulaireUtilisateur() {
  // Formulaire vidé après envoi : voulu, pour ne pas laisser un mot de passe affiché
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(creerUtilisateur, {});
  return (
    <form action={action} className="space-y-4">
      <Message erreur={etat.erreur} succes={etat.succes} />
      <Champ libelle="Nom complet" name="nom_complet" required minLength={2} />
      <Champ libelle="E-mail" name="email" type="email" required autoComplete="off" />
      <Champ libelle="Mot de passe provisoire" name="mot_de_passe" type="password" required minLength={12} autoComplete="new-password" aide="12 caractères minimum. Une phrase est plus sûre qu'un mot compliqué." />
      <Liste libelle="Rôle" name="role" defaultValue="gestionnaire">
        <option value="gestionnaire">Gestionnaire : catalogue et messages</option>
        <option value="comptable">Comptable : lecture du catalogue (finances à l&apos;étape 5)</option>
        <option value="administrateur">Administrateur : tous les droits</option>
      </Liste>
      <button type="submit" disabled={enCours} className={classesBouton("primaire")}>
        {enCours ? "Création…" : "Créer le compte"}
      </button>
    </form>
  );
}
