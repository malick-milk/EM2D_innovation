import "server-only";
import { redirect } from "next/navigation";
import { API_URL_SERVEUR } from "@/lib/api";
import { jetonAcces } from "@/lib/session";

/**
 * Relaie un PDF de l'API vers le navigateur (Route Handler).
 *
 * Le jeton de session est dans un cookie httpOnly : le navigateur ne peut pas
 * appeler l'API lui-même avec. Next.js lit le cookie, appelle l'API, et renvoie
 * le fichier tel quel. L'API vérifie le rôle et la propriété de la facture.
 */
export async function relayerPdf(chemin: string, pageConnexion: string): Promise<Response> {
  const jeton = await jetonAcces();
  if (!jeton) redirect(pageConnexion);
  const reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, {
    headers: { Authorization: `Bearer ${jeton}` },
    cache: "no-store",
  });
  if (reponse.status === 401) redirect(pageConnexion);
  if (!reponse.ok) {
    return new Response(reponse.status === 404 ? "Document introuvable." : "Accès refusé.", {
      status: reponse.status,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(reponse.body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": reponse.headers.get("Content-Disposition") ?? "inline",
      "Cache-Control": "private, no-store",
    },
  });
}
