/**
 * Accès à l'API FastAPI.
 *
 * Deux adresses, car le code ne tourne pas toujours au même endroit :
 * - côté serveur (Server Components), dans Docker : http://backend:8000
 *   (« backend » est le nom du service dans docker-compose.yml) ;
 * - côté navigateur : http://localhost:8000.
 */
const API_URL_SERVEUR = process.env.API_URL_INTERNE ?? "http://localhost:8000";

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
