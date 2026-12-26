/**
 * Données du menu « Tous nos produits » (D-036), construites à partir du catalogue.
 *
 * Deux appels à l'API, tous deux en cache (« use cache », quelques minutes) :
 * les catégories, et les 100 produits les plus récents. On range ensuite chaque
 * produit dans sa sous-catégorie, 3 au plus. Un rayon créé au back-office apparaît
 * donc tout seul dans le menu, sans toucher au code.
 *
 * Pourquoi pas un appel par sous-catégorie ? Avec 10 sous-catégories, ce serait 10
 * requêtes à chaque expiration du cache. Une seule liste suffit : le menu ne montre
 * que quelques exemples, et « Voir + » mène à la liste complète.
 */
import "server-only";
import { lireCategoriesSiPossible, rechercherProduitsSiPossible } from "@/lib/api";
import type { ProduitMenu, RayonMenu } from "@/lib/navigation";

const PRODUITS_PAR_SOUS_CATEGORIE = 3;

/** Le menu, ou null si l'API ne répond pas (l'en-tête reste alors utilisable). */
export async function lireMenu(): Promise<RayonMenu[] | null> {
  const [categories, produits] = await Promise.all([
    lireCategoriesSiPossible(),
    rechercherProduitsSiPossible({ tri: "recents", taille: 100 }),
  ]);
  if (!categories) return null;

  // slug de catégorie -> ses produits, déjà triés du plus récent au plus ancien
  const parCategorie = new Map<string, ProduitMenu[]>();
  for (const p of produits?.elements ?? []) {
    const liste = parCategorie.get(p.categorie.slug) ?? [];
    if (liste.length < PRODUITS_PAR_SOUS_CATEGORIE) liste.push({ nom: p.nom, slug: p.slug });
    parCategorie.set(p.categorie.slug, liste);
  }

  return categories
    .filter((c) => c.parent_id === null)
    .map((rayon) => ({
      slug: rayon.slug,
      nom: rayon.nom,
      sousCategories: categories
        .filter((c) => c.parent_id === rayon.id)
        .map((s) => ({ slug: s.slug, nom: s.nom, produits: parCategorie.get(s.slug) ?? [] })),
      // Produits rangés directement dans le rayon (un rayon sans sous-catégorie)
      produits: parCategorie.get(rayon.slug) ?? [],
    }));
}
