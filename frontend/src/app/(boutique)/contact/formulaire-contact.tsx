"use client";

import { useActionState } from "react";
import { Champ, Liste, Message, ZoneTexte } from "@/components/ui/champ";
import { classesBouton } from "@/components/ui/classes";
import { sansReinitialiser } from "@/components/ui/formulaire";
import type { EtatFormulaire } from "@/lib/types";
import { envoyerMessage } from "./actions";
import type { Sujet } from "./sujets";
import { TexteEtat } from "@/components/ui/texte-etat";

export function FormulaireContact({ produit, sujet }: { produit?: string; sujet?: Sujet }) {
  // useActionState : appelle la Server Action et garde son dernier résultat (erreurs, succès)
  const [etat, action, enCours] = useActionState<EtatFormulaire, FormData>(envoyerMessage, {});
  const erreurs = etat.champs ?? {};

  if (etat.succes) return <Message succes={etat.succes} />;

  return (
    <form action={action} onSubmit={sansReinitialiser(action)} className="space-y-5" noValidate>
      <Message erreur={etat.erreur} />
      <Champ libelle="Nom complet" name="nom" autoComplete="name" required erreur={erreurs.nom} />
      <div className="grid gap-5 sm:grid-cols-2">
        <Champ libelle="E-mail" name="email" type="email" autoComplete="email" erreur={erreurs.email} />
        <Champ libelle="Téléphone" name="telephone" type="tel" autoComplete="tel" placeholder="77 123 45 67" aide="E-mail ou téléphone : l'un des deux suffit." />
      </div>
      <Liste libelle="Sujet" name="sujet" defaultValue={produit ? "produit" : (sujet ?? "autre")}>
        <option value="produit">Un produit</option>
        <option value="commande">Une commande</option>
        <option value="entreprise">Un besoin d&apos;entreprise (devis, réseau)</option>
        <option value="autre">Autre</option>
      </Liste>
      <ZoneTexte
        libelle="Message"
        name="message"
        rows={6}
        required
        erreur={erreurs.message}
        defaultValue={produit ? `Bonjour, je suis intéressé(e) par le produit ${produit}.` : undefined}
      />
      {/* Piège à robots : invisible pour un humain, ignoré par les lecteurs d'écran */}
      <div className="hidden" aria-hidden>
        <label htmlFor="site_web">Ne pas remplir</label>
        <input id="site_web" name="site_web" tabIndex={-1} autoComplete="off" />
      </div>
      <div>
        <label className="flex items-start gap-3">
          <input type="checkbox" name="consentement" className="mt-1 size-5 accent-orange-700" aria-describedby={erreurs.consentement ? "consentement-erreur" : undefined} />
          <span>J&apos;accepte qu&apos;EM2D Innovation utilise ces informations pour me répondre.</span>
        </label>
        {erreurs.consentement && (
          <TexteEtat type="erreur" id="consentement-erreur" className="mt-1 text-sm">{erreurs.consentement}</TexteEtat>
        )}
      </div>
      <button type="submit" disabled={enCours} className={classesBouton("primaire")}>
        {enCours ? "Envoi…" : "Envoyer le message"}
      </button>
    </form>
  );
}
