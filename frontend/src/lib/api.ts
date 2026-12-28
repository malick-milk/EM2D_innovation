/**
 * Accès à l'API FastAPI, côté serveur Next.js.
 *
 * Deux adresses, car le code ne tourne pas toujours au même endroit :
 * - côté serveur (Server Components, Server Actions), dans Docker : http://backend:8000
 *   (« backend » est le nom du service dans docker-compose.yml) ;
 * - côté navigateur (photos produits) : NEXT_PUBLIC_API_URL, http://localhost:8000.
 */
import { cacheLife, cacheTag } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { connection } from "next/server";
import type { Categorie, PageProduits, ProduitDetail, ReponsesGuide, ResultatGuide, Suivi } from "@/lib/types";
import type { Tri } from "@/lib/tris";

export const API_URL_SERVEUR = process.env.API_URL_INTERNE ?? "http://localhost:8000";
const API_URL_PUBLIQUE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Étiquette de cache du catalogue : le back-office l'invalide après chaque modification. */
export const TAG_CATALOGUE = "catalogue";

export class ErreurApi extends Error {
  constructor(
    public statut: number,
    message: string,
    options?: ErrorOptions, // { cause } : l'erreur d'origine, gardée pour le journal
  ) {
    super(message, options);
    this.name = "ErreurApi";
  }
}

// --- Ressources réseau (D-035) -------------------------------------------------------
// Chaque appel à l'API ouvre une connexion. Deux règles pour qu'elle soit toujours rendue :
// 1. un DÉLAI maximal : une API bloquée ne doit pas bloquer la page indéfiniment ;
// 2. un corps de réponse toujours CONSOMMÉ (lu) ou ANNULÉ : avec le fetch de Node.js
//    (undici), un corps jamais lu garde la connexion occupée jusqu'au passage du
//    ramasse-miettes. C'est l'équivalent d'un flux jamais fermé.

/** Délai des appels ordinaires à l'API, en millisecondes. */
export const DELAI_API = 10_000;
/** Délai des documents (PDF, Excel, pièces) : plus lourds à produire. */
export const DELAI_FICHIER = 30_000;

/** Un délai maximal, combiné au signal d'annulation de l'appelant s'il en a un. */
export function avecDelai(millisecondes: number, signal?: AbortSignal | null): AbortSignal {
  const delai = AbortSignal.timeout(millisecondes);
  // AbortSignal.any : annulé dès que L'UN des deux l'est (délai écoulé OU appelant)
  return signal ? AbortSignal.any([signal, delai]) : delai;
}

/**
 * Appel à l'API depuis le serveur Next.js : la porte d'entrée unique.
 * - délai DELAI_API par défaut (l'appelant peut passer son propre signal) ;
 * - une panne RÉSEAU (aucune réponse HTTP) devient une ErreurApi 503 qui dit
 *   pourquoi. Sans cela, fetch lève un « TypeError: fetch failed » muet : la vraie
 *   raison (adresse introuvable, connexion refusée…) est cachée dans error.cause.
 * Une réponse HTTP, même 500, n'est PAS une panne réseau : elle est renvoyée telle
 * quelle, et l'appelant lit son statut.
 */
export async function fetchApi(chemin: string, init: RequestInit = {}): Promise<Response> {
  const url = `${API_URL_SERVEUR}${chemin}`;
  try {
    return await fetch(url, { ...init, signal: init.signal ?? avecDelai(DELAI_API) });
  } catch (erreur) {
    throw new ErreurApi(503, `API injoignable (${url}) : ${raisonPanne(erreur)}`, { cause: erreur });
  }
}

/** Traduit une panne réseau de fetch (Node.js / undici) en phrase utile pour le journal. */
export function raisonPanne(erreur: unknown): string {
  const nom = erreur instanceof Error || erreur instanceof DOMException ? erreur.name : "";
  if (nom === "TimeoutError") return "pas de réponse dans le délai";
  if (nom === "AbortError") return "appel annulé";
  // fetch failed : le code système est dans la cause (erreur de la couche réseau)
  const cause = erreur instanceof Error ? (erreur.cause as { code?: string; message?: string } | undefined) : undefined;
  switch (cause?.code) {
    case "ENOTFOUND":
    case "EAI_AGAIN":
      return "nom d'hôte introuvable (le conteneur backend est-il démarré ? docker compose ps)";
    case "ECONNREFUSED":
      return "connexion refusée (l'API démarre encore, ou s'est arrêtée : docker compose logs backend)";
    case "ECONNRESET":
    case "UND_ERR_SOCKET":
      return "connexion coupée par l'API";
    default:
      return cause?.message ?? (erreur instanceof Error ? erreur.message : String(erreur));
  }
}

/** Ferme le corps d'une réponse qu'on n'utilisera pas (avant un redirect, par exemple). */
export async function libererCorps(reponse: Response): Promise<void> {
  try {
    await reponse.body?.cancel();
  } catch {
    // Déjà lu ou déjà fermé : rien à libérer.
  }
}

/** Lit le message d'erreur de FastAPI : {"detail": "..."} ou une liste d'erreurs Pydantic.
 *  Lire le corps (json) le consomme : la connexion est libérée dans tous les cas. */
export async function messageErreur(reponse: Response): Promise<string> {
  try {
    const corps = await reponse.json();
    if (typeof corps.detail === "string") {
      // Incident côté API (D-035) : la référence permet de retrouver la pile d'appels
      // dans le journal technique. On l'affiche si le message ne la contient pas déjà.
      const reference = typeof corps.reference === "string" ? corps.reference : null;
      return reference && !corps.detail.includes(reference)
        ? `${corps.detail} (référence ${reference})`
        : corps.detail;
    }
    if (Array.isArray(corps.detail)) {
      return corps.detail.map((e: { msg: string }) => e.msg.replace(/^Value error, /, "")).join(" ; ");
    }
  } catch {
    // corps vide ou non JSON : json() a tout de même lu le corps jusqu'au bout
  }
  return `Erreur ${reponse.status}`;
}

async function lireJson<T>(chemin: string): Promise<T> {
  const reponse = await fetchApi(chemin);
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

/**
 * Pendant `next build` (dans l'image Docker de production), l'API n'existe pas encore.
 * Plutôt que d'échouer, ou de figer un catalogue vide dans la page, on laisse ces
 * morceaux « à remplir à la visite » : connection() dit à Next.js d'attendre une vraie
 * requête. À l'exécution (NEXT_PHASE vaut alors autre chose), le cache sert normalement.
 */
async function attendreUneVisiteSiBuild(): Promise<void> {
  if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) await connection();
}

async function categoriesEnCache(): Promise<Categorie[]> {
  "use cache";
  cacheTag(TAG_CATALOGUE);
  cacheLife("minutes");
  return lireJson<Categorie[]>("/api/categories");
}

export async function lireCategories(): Promise<Categorie[]> {
  await attendreUneVisiteSiBuild();
  return categoriesEnCache();
}

/**
 * Catégories pour le cadre du site (menu, pied de page) : si l'API est lente ou en
 * panne, on renvoie une liste vide au lieu de faire tomber toute la page. Une page
 * comme /contact ou /panier n'a pas besoin du catalogue pour fonctionner.
 * L'erreur n'est jamais mise en cache (« use cache » ne garde que les réussites).
 */
export async function lireCategoriesSiPossible(): Promise<Categorie[] | null> {
  return siPossible(lireCategories);
}

/** Même principe pour les nouveautés de l'accueil : null si l'API ne répond pas. */
export async function rechercherProduitsSiPossible(filtres: FiltresProduits): Promise<PageProduits | null> {
  return siPossible(() => rechercherProduits(filtres));
}

// Une page appelle le catalogue plusieurs fois (menu ordinateur, menu téléphone, pied de
// page, contenu) : sans limite, une panne écrirait 7 lignes par page vue. On signale donc
// le DÉBUT de la panne, une seule fois, puis son RETOUR. Pas d'horloge (Date.now()) :
// Next.js l'interdit pendant le prérendu, où l'heure serait figée dans la page.
let catalogueEnPanne = false;

function signalerCatalogueIndisponible(erreur: unknown): void {
  if (catalogueEnPanne) return;
  catalogueEnPanne = true;
  // warn et non error : la page s'affiche quand même (mode dégradé prévu), ce n'est pas un bug
  console.warn("Catalogue indisponible, pages affichées sans catalogue :", erreur instanceof Error ? erreur.message : erreur);
}

function signalerCatalogueRetabli(): void {
  if (!catalogueEnPanne) return;
  catalogueEnPanne = false;
  console.info("Catalogue de nouveau disponible.");
}

async function siPossible<T>(lire: () => Promise<T>): Promise<T | null> {
  try {
    const resultat = await lire();
    signalerCatalogueRetabli();
    return resultat;
  } catch (erreur) {
    // Pendant la build, connection() interrompt volontairement le rendu : on laisse passer
    if (process.env.NEXT_PHASE === PHASE_PRODUCTION_BUILD) throw erreur;
    signalerCatalogueIndisponible(erreur);
    return null;
  }
}

export type FiltresProduits = {
  q?: string;
  categorie?: string;
  tri?: Tri;
  disponible?: boolean;
  page?: number;
  taille?: number;
};

async function produitsEnCache(filtres: FiltresProduits): Promise<PageProduits> {
  "use cache";
  cacheTag(TAG_CATALOGUE);
  cacheLife("minutes");
  const params = new URLSearchParams();
  for (const [cle, valeur] of Object.entries(filtres)) {
    // false et "" sont les valeurs par défaut de l'API : inutile de les envoyer
    if (valeur !== undefined && valeur !== "" && valeur !== false) params.set(cle, String(valeur));
  }
  return lireJson<PageProduits>(`/api/produits?${params}`);
}

export async function rechercherProduits(filtres: FiltresProduits): Promise<PageProduits> {
  await attendreUneVisiteSiBuild();
  return produitsEnCache(filtres);
}

async function produitEnCache(slug: string): Promise<ProduitDetail | null> {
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

/** Renvoie null si le produit n'existe pas ou n'est pas publié. */
export async function lireProduit(slug: string): Promise<ProduitDetail | null> {
  await attendreUneVisiteSiBuild();
  return produitEnCache(slug);
}

// --- Guide « Votre portable » (D-039) -------------------------------------------

async function guideEnCache(reponses: ReponsesGuide): Promise<ResultatGuide[]> {
  "use cache";
  // Même étiquette que le catalogue : modifier un produit (prix, fiche, stock via
  // une commande…) vide aussi ces résultats. Quatre réponses : 3 × 3 × 5 × 3 =
  // 135 combinaisons possibles au plus : lireReponses écarte toute valeur hors
  // liste AVANT d'arriver ici, un visiteur ne peut donc pas remplir le cache.
  cacheTag(TAG_CATALOGUE);
  cacheLife("minutes");
  return lireJson<ResultatGuide[]>(`/api/guide-portable?${new URLSearchParams(reponses)}`);
}

/** Les portables proposés par le guide, ou null si l'API ne répond pas. */
export async function lireGuidePortable(reponses: ReponsesGuide): Promise<ResultatGuide[] | null> {
  await attendreUneVisiteSiBuild();
  return siPossible(() => guideEnCache(reponses));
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
  const reponse = await fetchApi(`/api/commandes/suivi/${encodeURIComponent(jeton)}`, { cache: "no-store" });
  if (reponse.status === 404 || reponse.status === 422) {
    await libererCorps(reponse); // « lien inconnu » : le corps ne sera pas lu (D-035)
    return null;
  }
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as Suivi;
}
