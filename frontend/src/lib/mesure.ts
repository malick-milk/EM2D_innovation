/**
 * Mesure d'audience, côté serveur Next.js (D-029).
 *
 * Le navigateur n'appelle jamais l'API directement (elle n'est pas publique en
 * production) : il prévient /mesure, ou une Server Action le fait pour lui, et ce
 * fichier relaie à l'API avec ce qu'elle seule doit voir (adresse IP, navigateur),
 * qu'elle transforme aussitôt en empreinte anonyme du jour.
 *
 * Règles :
 * - la mesure ne doit JAMAIS ralentir ni casser une page : délai court, aucune erreur
 *   remontée, et envoi après la réponse (`after`) depuis les Server Actions ;
 * - l'équipe EM2D ne compte pas : en vérifiant la boutique, elle fausserait les chiffres.
 */
import "server-only";
import { cookies, headers } from "next/headers";
import { API_URL_SERVEUR, libererCorps } from "@/lib/api";
import { COOKIE_ACCES, COOKIE_RENOUVELLEMENT } from "@/lib/session";

export type Mesure = {
  evenement?: "vue" | "ajout_panier" | "commande";
  chemin: string;
  referent?: string | null;
  hote?: string | null;
  largeur?: number | null;
  produit_id?: number | null;
};

type Contexte = { agent: string; adresse: string | null } | null;

/**
 * Le rôle écrit dans le jeton de session, lu SANS vérifier la signature : on ne s'en
 * sert que pour NE PAS compter quelqu'un. Un faux jeton ne donnerait aucun droit, il
 * retirerait seulement son porteur des statistiques.
 */
function roleDuJeton(jeton: string | undefined): string | null {
  const contenu = jeton?.split(".")[1];
  if (!contenu) return null;
  try {
    return (JSON.parse(Buffer.from(contenu, "base64url").toString()) as { role?: string }).role ?? null;
  } catch {
    return null;
  }
}

/** À lire PENDANT la requête (headers() et cookies() ne sont plus disponibles après). */
export async function contexteVisiteur(): Promise<Contexte> {
  const [entetes, magasin] = await Promise.all([headers(), cookies()]);
  const jeton = magasin.get(COOKIE_ACCES)?.value ?? magasin.get(COOKIE_RENOUVELLEMENT)?.value;
  const role = roleDuJeton(jeton);
  if (role && role !== "client") return null; // un membre de l'équipe
  return { agent: entetes.get("user-agent") ?? "", adresse: entetes.get("x-forwarded-for") };
}

export async function envoyerMesure(contexte: Contexte, mesure: Mesure): Promise<void> {
  if (!contexte) return;
  try {
    const reponse = await fetch(`${API_URL_SERVEUR}/api/mesure`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        // Sans lui, l'API verrait l'adresse du serveur Next.js pour tout le monde
        ...(contexte.adresse ? { "X-Forwarded-For": contexte.adresse } : {}),
      },
      body: JSON.stringify({ ...mesure, agent: contexte.agent.slice(0, 500) }),
      signal: AbortSignal.timeout(1500),
    });
    // La réponse (204 ou erreur) ne nous apprend rien : on rend la connexion tout de
    // suite au lieu d'attendre le ramasse-miettes (D-035).
    await libererCorps(reponse);
  } catch {
    // Mesure perdue : tant pis, la boutique continue.
  }
}
