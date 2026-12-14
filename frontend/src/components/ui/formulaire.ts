"use client";

import { type FormEvent, startTransition } from "react";

/**
 * React 19 vide un formulaire après chaque envoi par `action={...}`, même quand
 * le serveur renvoie une erreur : la personne devrait tout ressaisir.
 *
 * On garde `action={action}` (le formulaire fonctionne sans JavaScript), et l'on
 * ajoute `onSubmit={sansReinitialiser(action)}` : avec JavaScript, c'est lui qui
 * envoie, sans vider les champs.
 */
export function sansReinitialiser(action: (donnees: FormData) => void) {
  return (evenement: FormEvent<HTMLFormElement>) => {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    startTransition(() => action(donnees));
  };
}
