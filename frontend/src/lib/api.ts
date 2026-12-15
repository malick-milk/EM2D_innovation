/**
 * Accès à l'API FastAPI, côté serveur Next.js.
 *
 * Deux adresses, car le code ne tourne pas toujours au même endroit :
 * - côté serveur (Server Components, Server Actions), dans Docker : http://backend:8000
 *   (« backend » est le nom du service dans docker-compose.yml) ;
 * - côté navigateur (photos produits) : NEXT_PUBLIC_API_URL, http://localhost:8000.
 */
import { cacheLife, cacheTag } from "next/cache";
import type { Categorie, Page, ProduitDetail, ProduitResume, Suivi } from "@/lib/types";

export const API_URL_SERVEUR = process.env.API_URL_INTERNE ?? "http://localhost:8000";
const API_URL_PUBLIQUE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Étiquette de cache du catalogue : le back-office l'invalide après chaque modification. */
export const TAG_CATALOGUE = "catalogue";

export class ErreurApi extends Error {
  constructor(
    public statut: number,
    message: string,
  ) {
    super(message);
  }
}

/** Lit le message d'erreur de FastAPI : {"detail": "..."} ou une liste d'erreurs Pydantic. */
export async function messageErreur(reponse: Response): Promise<string> {
  try {
    const corps = await reponse.json();
    if (typeof corps.detail === "string") return corps.detail;
    if (Array.isArray(corps.detail)) {
      return corps.detail.map((e: { msg: string }) => e.msg.replace(/^Value error, /, "")).join(" ; ");
    }
  } catch {
    // corps vide ou non JSON
  }
  return `Erreur ${reponse.status}`;
}

async function lireJson<T>(chemin: string): Promise<T> {
  const reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, { signal: AbortSignal.timeout(5000) });
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as T;
}

/** Adresse d'une photo produit, telle que le navigateur doit la demander. */
export function urlMedia(url: string): string {
  return `${API_URL_PUBLIQUE}${url}`;
}

// --- Catalogue public, mis en cache ------------------------------------------------
// « use cache » : le résultat est gardé quelques minutes et partagé entre visiteurs.
// La clé du cache comprend les arguments : chaque recherche a sa propre entrée.

export async function lireCategories(): Promise<Categorie[]> {
  "use cache";
  cacheTag(TAG_CATALOGUE);
  cacheLife("minutes");
  return lireJson<Categorie[]>("/api/categories");
}

export type FiltresProduits = { q?: string; categorie?: string; page?: number; taille?: number };

export async function rechercherProduits(filtres: FiltresProduits): Promise<Page<ProduitResume>> {
  "use cache";
  cacheTag(TAG_CATALOGUE);
  cacheLife("minutes");
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    if (valeur !== undefined && valeur !== "") params.set(cle, String(valeur));
  }
  return lireJson<Page<ProduitResume>>(`/api/produits?${params}`);
}

/** Renvoie null si le produit n'existe pas ou n'est pas publié. */
export async function lireProduit(slug: string): Promise<ProduitDetail | null> {
  "use cache";
  cacheTag(TAG_CATALOGUE);
  cacheLife("minutes");
  try {
    return await lireJson<ProduitDetail>(`/api/produits/${encodeURIComponent(slug)}`);
  } catch (erreur) {
    if (erreur instanceof ErreurApi && erreur.statut === 404) return null;
    throw erreur;
  }
}

// --- État de la plateforme (jamais en cache : on veut l'état réel) -------------------

export type EtatSante = {
  statut: "ok" | "degrade";
  version: string;
  environnement: string;
  services: Record<string, string>;
};

/** Renvoie l'état de santé de la plateforme, ou null si l'API ne répond pas. */
export async function lireEtatSante(): Promise<EtatSante | null> {
  try {
    const reponse = await fetch(`${API_URL_SERVEUR}/api/sante`, {
      signal: AbortSignal.timeout(3000),
    });
    // 503 renvoie aussi un corps JSON exploitable (service dégradé)
    return (await reponse.json()) as EtatSante;
  } catch {
    return null;
  }
}

// --- Suivi de commande (jamais en cache : le statut change) ---------------------------

/** Renvoie null si le lien de suivi ne correspond à aucune commande. */
export async function lireSuivi(jeton: string): Promise<Suivi | null> {
  const reponse = await fetch(`${API_URL_SERVEUR}/api/commandes/suivi/${encodeURIComponent(jeton)}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(5000),
  });
  if (reponse.status === 404 || reponse.status === 422) return null;
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as Suivi;
}
