/**
 * Session du back-office (côté serveur uniquement).
 *
 * Les jetons JWT de l'API sont rangés dans deux cookies httpOnly : le JavaScript
 * du navigateur ne peut pas les lire, donc une faille XSS ne peut pas les voler.
 * - em2d_acces         : 15 min, envoyé à l'API à chaque appel ;
 * - em2d_renouvellement : 7 jours, échangé contre de nouveaux jetons par src/proxy.ts.
 */
import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL_SERVEUR, ErreurApi, messageErreur } from "@/lib/api";
import type { Utilisateur } from "@/lib/types";

export const COOKIE_ACCES = "em2d_acces";
export const COOKIE_RENOUVELLEMENT = "em2d_renouvellement";

export type Jetons = { jeton_acces: string; jeton_renouvellement: string; expire_dans: number };

/** Options communes aux deux cookies. */
export function optionsCookie(maxAgeSecondes: number) {
  return {
    httpOnly: true, // invisible pour le JavaScript du navigateur
    secure: process.env.NODE_ENV === "production", // HTTPS uniquement en production
    sameSite: "lax" as const, // pas envoyé par les formulaires d'autres sites (CSRF)
    path: "/",
    maxAge: maxAgeSecondes,
  };
}

export const DUREE_RENOUVELLEMENT = 7 * 24 * 3600;

export async function enregistrerJetons(jetons: Jetons) {
  const magasin = await cookies();
  magasin.set(COOKIE_ACCES, jetons.jeton_acces, optionsCookie(jetons.expire_dans));
  magasin.set(COOKIE_RENOUVELLEMENT, jetons.jeton_renouvellement, optionsCookie(DUREE_RENOUVELLEMENT));
}

export async function effacerJetons() {
  const magasin = await cookies();
  magasin.delete(COOKIE_ACCES);
  magasin.delete(COOKIE_RENOUVELLEMENT);
}

/**
 * En-tête X-Forwarded-For à transmettre à l'API : sans lui, l'API verrait l'adresse
 * du serveur Next.js pour tous les visiteurs, et son limiteur les bloquerait ensemble.
 */
export async function enTeteAdresseVisiteur(): Promise<Record<string, string>> {
  const adresse = (await headers()).get("x-forwarded-for");
  return adresse ? { "X-Forwarded-For": adresse } : {};
}

/**
 * Appel authentifié à l'API. Sans session valide : retour à la page de connexion.
 * À n'utiliser que dans un composant sous <Suspense> ou dans une Server Action,
 * car il lit les cookies de la requête.
 */
export async function apiAdmin(chemin: string, init: RequestInit = {}): Promise<Response> {
  const jeton = (await cookies()).get(COOKIE_ACCES)?.value;
  if (!jeton) redirect("/admin/connexion");
  const reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${jeton}` },
    cache: "no-store",
  });
  if (reponse.status === 401) redirect("/admin/connexion");
  return reponse;
}

/** Comme apiAdmin, mais renvoie directement le JSON (erreur si la réponse n'est pas 2xx). */
export async function apiAdminJson<T>(chemin: string): Promise<T> {
  const reponse = await apiAdmin(chemin);
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as T;
}

export async function utilisateurConnecte(): Promise<Utilisateur> {
  return apiAdminJson<Utilisateur>("/api/auth/moi");
}
