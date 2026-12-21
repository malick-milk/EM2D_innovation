/**
 * Sessions (côté serveur uniquement) : back-office ET comptes clients.
 *
 * Les jetons JWT de l'API sont rangés dans deux cookies httpOnly : le JavaScript
 * du navigateur ne peut pas les lire, donc une faille XSS ne peut pas les voler.
 * - em2d_acces          : 15 min, envoyé à l'API à chaque appel ;
 * - em2d_renouvellement : 7 jours, à usage unique, échangé contre de nouveaux jetons
 *   par src/proxy.ts, et SEULEMENT là (voir jetonAcces).
 *
 * Une seule paire de cookies pour tous : c'est l'API qui sait si la personne est
 * cliente ou membre de l'équipe (son rôle), et qui refuse ce qui n'est pas permis.
 */
import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL_SERVEUR, DELAI_API, ErreurApi, avecDelai, libererCorps, messageErreur } from "@/lib/api";
import type { Utilisateur } from "@/lib/types";

export const COOKIE_ACCES = "em2d_acces";
export const COOKIE_RENOUVELLEMENT = "em2d_renouvellement";
/** Double authentification (D-034) : mot de passe bon, code attendu (5 minutes). */
export const COOKIE_ETAPE = "em2d_etape";

export type Jetons = { jeton_acces: string; jeton_renouvellement: string; expire_dans: number };
export type EtapeDoubleAuth = { double_authentification: true; jeton_etape: string; expire_dans: number };

/**
 * Après un mot de passe correct : soit des jetons (session ouverte), soit une étape
 * de double authentification. Renvoie la page où aller ensuite.
 */
export async function suiteConnexion(reponse: Jetons | EtapeDoubleAuth, suite: string): Promise<string> {
  if ("double_authentification" in reponse) {
    // Le jeton d'étape reste côté serveur (cookie httpOnly), comme les jetons de session
    (await cookies()).set(COOKIE_ETAPE, reponse.jeton_etape, optionsCookie(reponse.expire_dans));
    return "/admin/connexion/code";
  }
  await enregistrerJetons(reponse);
  return suite;
}

/** Options communes aux cookies de session. */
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
 * Le jeton d'accès s'il y a une session, sinon null. Ne renouvelle JAMAIS.
 *
 * Depuis D-032, chaque renouvellement remplace le jeton de renouvellement (rotation)
 * et l'ancien devient inutilisable. Renouveler ici serait un piège : pendant
 * l'affichage d'une page, Next.js interdit d'écrire un cookie. Le navigateur
 * garderait l'ancien jeton, le présenterait plus tard... et l'API, y voyant une
 * copie volée, fermerait la session. Le renouvellement est donc fait par
 * src/proxy.ts, qui passe avant chaque page, Server Action et Route Handler, et
 * peut toujours écrire les cookies.
 */
export async function jetonAcces(): Promise<string | null> {
  return (await cookies()).get(COOKIE_ACCES)?.value ?? null;
}

/**
 * Déconnexion : l'API révoque la session (D-032), puis on efface les cookies.
 * `partout` : toutes les sessions du compte (téléphone perdu, poste partagé).
 * Si l'API ne répond pas, on efface quand même : la personne veut partir.
 */
export async function fermerSession(partout = false) {
  const magasin = await cookies();
  const acces = magasin.get(COOKIE_ACCES)?.value;
  const renouvellement = magasin.get(COOKIE_RENOUVELLEMENT)?.value;
  try {
    if (partout && acces) {
      await fetch(`${API_URL_SERVEUR}/api/auth/deconnexion-partout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${acces}`, ...(await enTeteAdresseVisiteur()) },
        signal: AbortSignal.timeout(3000),
      });
    } else if (renouvellement) {
      await fetch(`${API_URL_SERVEUR}/api/auth/deconnexion`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton_renouvellement: renouvellement }),
        signal: AbortSignal.timeout(3000),
      });
    }
  } catch {
    // API injoignable : la session expirera d'elle-même (7 jours au plus)
  }
  await effacerJetons();
}

/**
 * Appel authentifié à l'API. Sans session valide : vers la page de connexion
 * indiquée. À n'utiliser que sous <Suspense> ou dans une Server Action.
 */
export async function apiConnecte(
  chemin: string,
  init: RequestInit = {},
  pageConnexion = "/admin/connexion",
): Promise<Response> {
  const jeton = await jetonAcces();
  if (!jeton) redirect(pageConnexion);
  const reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${jeton}` },
    cache: "no-store",
    // Sans délai, une API bloquée bloquerait la page sans limite de temps (D-035)
    signal: avecDelai(DELAI_API, init.signal),
  });
  if (reponse.status === 401) {
    // redirect() lève une exception spéciale : le code après ne s'exécute pas.
    // On ferme donc le corps AVANT, sinon personne ne le lirait jamais.
    await libererCorps(reponse);
    redirect(pageConnexion);
  }
  return reponse;
}

/** Back-office : retour à /admin/connexion sans session. */
export async function apiAdmin(chemin: string, init: RequestInit = {}): Promise<Response> {
  return apiConnecte(chemin, init, "/admin/connexion");
}

/** Comme apiAdmin, mais renvoie directement le JSON (erreur si la réponse n'est pas 2xx). */
export async function apiAdminJson<T>(chemin: string): Promise<T> {
  const reponse = await apiAdmin(chemin);
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as T;
}

/**
 * Comme apiAdminJson, mais un refus de RÔLE (403) donne null au lieu d'une erreur :
 * la page affiche alors un message adapté (« réservé aux administrateurs »).
 * Toute autre erreur lève ErreurApi : elle n'est jamais confondue avec un refus.
 */
export async function apiAdminSiAutorise<T>(chemin: string): Promise<T | null> {
  const reponse = await apiAdmin(chemin);
  if (reponse.status === 403) {
    await libererCorps(reponse); // le corps du refus ne sera pas lu (D-035)
    return null;
  }
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as T;
}

/**
 * Action sans formulaire à qui répondre (archiver, supprimer, basculer) : si l'API
 * refuse, on LÈVE une erreur (page d'erreur du back-office) au lieu de continuer comme
 * si de rien n'était. En cas de succès, le corps de la réponse est fermé (D-035).
 */
export async function apiAdminAction(chemin: string, init: RequestInit = {}): Promise<void> {
  const reponse = await apiAdmin(chemin, init);
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  await libererCorps(reponse);
}

/** Espace client : retour à /connexion sans session. */
export async function apiCompteJson<T>(chemin: string): Promise<T> {
  const reponse = await apiConnecte(chemin, {}, "/connexion");
  if (!reponse.ok) throw new ErreurApi(reponse.status, await messageErreur(reponse));
  return (await reponse.json()) as T;
}

export async function utilisateurConnecte(): Promise<Utilisateur> {
  return apiAdminJson<Utilisateur>("/api/auth/moi");
}

/** La personne connectée, ou null (visiteur) : ne redirige jamais. */
export async function sessionFacultative(): Promise<Utilisateur | null> {
  const jeton = await jetonAcces();
  if (!jeton) return null;
  try {
    const reponse = await fetch(`${API_URL_SERVEUR}/api/auth/moi`, {
      headers: { Authorization: `Bearer ${jeton}` },
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    return reponse.ok ? ((await reponse.json()) as Utilisateur) : null;
  } catch {
    return null;
  }
}
