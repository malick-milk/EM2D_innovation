/**
 * Reçoit les rapports de violation de la politique de sécurité du contenu (D-031).
 *
 * Quand le navigateur bloque quelque chose (un script injecté… ou une ressource
 * légitime oubliée dans la politique), il envoie ici un petit rapport JSON. On écrit
 * une ligne dans le journal du serveur (docker compose logs frontend) : c'est ainsi
 * qu'on saura si la CSP casse une page en production.
 *
 * Deux formats existent : l'ancien (report-uri, { "csp-report": {…} }) et le nouveau
 * (report-to, [{ type: "csp-violation", body: {…} }]). Rien n'est stocké.
 */
const TAILLE_MAX = 8_000;

type Rapport = Record<string, unknown>;

function extraire(corps: unknown): Rapport[] {
  if (Array.isArray(corps)) {
    return corps.filter((r) => r?.type === "csp-violation").map((r) => r.body as Rapport);
  }
  if (corps && typeof corps === "object" && "csp-report" in corps) {
    return [(corps as { "csp-report": Rapport })["csp-report"]];
  }
  return [];
}

// Valeurs écrites dans le journal : texte court, sur une ligne (pas d'injection de faux
// journaux par un rapport contenant des retours à la ligne)
function court(valeur: unknown): string {
  return JSON.stringify(String(valeur ?? "")).slice(0, 200);
}

export async function POST(requete: Request) {
  // Taille annoncée vérifiée avant de lire le corps ; la vérification après lecture reste
  // (l'en-tête peut manquer ou mentir) (D-035)
  if (Number(requete.headers.get("content-length") ?? 0) > TAILLE_MAX) return new Response(null, { status: 413 });
  const texte = await requete.text();
  if (texte.length > TAILLE_MAX) return new Response(null, { status: 413 });
  try {
    for (const r of extraire(JSON.parse(texte)).slice(0, 5)) {
      console.warn(
        "CSP bloquée :",
        court(r["effectiveDirective"] ?? r["effective-directive"] ?? r["violated-directive"]),
        court(r["blockedURL"] ?? r["blocked-uri"]),
        "sur",
        court(r["documentURL"] ?? r["document-uri"]),
      );
    }
  } catch {
    // Corps illisible : on l'ignore, sans erreur (le navigateur ne lit pas la réponse)
  }
  return new Response(null, { status: 204 });
}
