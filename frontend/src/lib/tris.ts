/**
 * Les valeurs acceptées par le paramètre `tri` de l'API (voir ORDRES côté backend).
 *
 * Fichier à part, sans aucune dépendance : un composant client (BarreTri) peut
 * l'importer. S'il importait api.ts, il tirerait avec lui les fonctions serveur
 * « use cache », que Next.js refuse dans le navigateur.
 */
export const TRIS = {
  pertinence: "Pertinence",
  recents: "Nouveautés",
  prix_asc: "Prix croissant",
  prix_desc: "Prix décroissant",
  nom: "Nom (A → Z)",
} as const;

export type Tri = keyof typeof TRIS;

/**
 * Le tri par défaut : la pertinence quand on cherche (le meilleur résultat d'abord,
 * D-030), les nouveautés sinon. « Pertinence » sans recherche n'a pas de sens.
 */
export function triParDefaut(q?: string): Tri {
  return q ? "pertinence" : "recents";
}
