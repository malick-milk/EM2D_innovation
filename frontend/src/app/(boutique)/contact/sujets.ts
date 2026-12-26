/**
 * Sujets du formulaire de contact : les mêmes que le Literal « Sujet » de l'API
 * (contact/schemas.py). Fichier ordinaire, sans « use client » : la page (serveur)
 * et le formulaire (client) l'importent tous deux. Une fonction exportée par un
 * fichier « use client » ne peut pas être APPELÉE côté serveur (D-036).
 */
export const SUJETS = ["produit", "commande", "entreprise", "autre"] as const;
export type Sujet = (typeof SUJETS)[number];

/** Le sujet demandé dans l'adresse (?sujet=entreprise), s'il fait partie de la liste. */
export function sujetValide(valeur?: string): Sujet | undefined {
  return SUJETS.find((s) => s === valeur);
}
