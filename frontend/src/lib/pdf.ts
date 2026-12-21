import "server-only";
import { redirect } from "next/navigation";
import { API_URL_SERVEUR, DELAI_FICHIER, libererCorps } from "@/lib/api";
import { jetonAcces } from "@/lib/session";

/**
 * Relaie un PDF de l'API vers le navigateur (Route Handler).
 *
 * Le jeton de session est dans un cookie httpOnly : le navigateur ne peut pas
 * appeler l'API lui-même avec. Next.js lit le cookie, appelle l'API, et renvoie
 * le fichier tel quel. L'API vérifie le rôle et la propriété de la facture.
 */
export async function relayerPdf(chemin: string, pageConnexion: string): Promise<Response> {
  return relayerFichier(chemin, pageConnexion, "application/pdf");
}

/**
 * Même relais pour tout document privé (pièce justificative, rapport Excel) :
 * le type et le nom du fichier viennent de l'API. `nosniff` empêche le navigateur
 * de « deviner » un autre type (un faux PDF ne sera pas exécuté comme du HTML).
 */
export async function relayerFichier(chemin: string, pageConnexion: string, typeParDefaut = "application/octet-stream"): Promise<Response> {
  const jeton = await jetonAcces();
  if (!jeton) redirect(pageConnexion);
  let reponse: Response;
  try {
    reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, {
      headers: { Authorization: `Bearer ${jeton}` },
      cache: "no-store",
      signal: AbortSignal.timeout(DELAI_FICHIER),
    });
  } catch (erreur) {
    // Délai dépassé (TimeoutError) ou API injoignable : un message clair plutôt qu'une
    // page d'erreur générique. Le détail part au journal du serveur Next.js.
    console.error(`Document ${chemin} indisponible :`, erreur);
    return texte(erreur instanceof DOMException && erreur.name === "TimeoutError"
      ? "Le document met trop de temps à être préparé. Réessayez dans un instant."
      : "Service momentanément indisponible. Réessayez dans un instant.", 504);
  }
  if (reponse.status === 401) {
    await libererCorps(reponse); // fermé avant redirect(), qui interrompt la fonction
    redirect(pageConnexion);
  }
  if (!reponse.ok) {
    // On renvoie notre propre message : le corps de l'API ne sera jamais lu, on le ferme
    await libererCorps(reponse);
    return texte(reponse.status === 404 ? "Document introuvable." : "Accès refusé.", reponse.status);
  }
  return new Response(reponse.body, {
    headers: {
      "Content-Type": reponse.headers.get("Content-Type") ?? typeParDefaut,
      "Content-Disposition": reponse.headers.get("Content-Disposition") ?? "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function texte(message: string, statut: number): Response {
  return new Response(message, { status: statut, headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
