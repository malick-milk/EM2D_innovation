/**
 * Navigation de la boutique (D-036) : types et liens partagés par l'en-tête
 * (composant serveur), le menu « Tous nos produits » et le tiroir du téléphone
 * (composants client). Rien ici n'appelle l'API : ce fichier peut donc être
 * importé des deux côtés, contrairement à api.ts ou menu.ts.
 */
import { ICONES } from "@/lib/icones";

/** Un produit cité dans le menu : juste de quoi faire un lien. */
export type ProduitMenu = { nom: string; slug: string };

/** Une sous-catégorie et quelques-uns de ses produits (les plus récents). */
export type SousCategorieMenu = { slug: string; nom: string; produits: ProduitMenu[] };

/** Un rayon (catégorie sans parent) et ses sous-catégories. */
export type RayonMenu = { slug: string; nom: string; sousCategories: SousCategorieMenu[]; produits: ProduitMenu[] };

/**
 * Les liens rapides de la barre de navigation, dans l'ordre affiché. Les adresses
 * réutilisent ce qui existe : « Votre portable » est un filtre de la boutique,
 * « Nouveautés » un tri.
 */
export const LIENS_RAPIDES = [
  { nom: "Votre portable", href: "/boutique?categorie=ordinateurs-portables", icone: ICONES.portable },
  { nom: "Nouveautés", href: "/boutique?tri=recents", icone: ICONES.nouveautes },
  { nom: "Services", href: "/services", icone: ICONES.services },
  { nom: "Promos", href: "/promos", icone: ICONES.promos },
  { nom: "Aide", href: "/aide", icone: ICONES.aide },
] as const;

/** Adresse de la boutique filtrée sur une catégorie (rayon ou sous-catégorie). */
export function urlCategorie(slug: string): string {
  return `/boutique?categorie=${encodeURIComponent(slug)}`;
}
