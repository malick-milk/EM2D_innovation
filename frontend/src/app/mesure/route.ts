import { contexteVisiteur, envoyerMesure } from "@/lib/mesure";

/**
 * POST /mesure : la balise du navigateur (MesureAudience) signale une page vue.
 *
 * Route Handler plutôt que Server Action : navigator.sendBeacon envoie une simple
 * requête POST, même quand l'onglet se ferme, sans attendre de réponse.
 */
export async function POST(request: Request): Promise<Response> {
  // Seule la boutique elle-même peut envoyer des mesures : un autre site qui
  // essaierait de gonfler les chiffres depuis le navigateur de ses visiteurs est refusé.
  const origine = request.headers.get("origin");
  const hote = request.headers.get("host");
  if (origine && hote && new URL(origine).host !== hote) return new Response(null, { status: 403 });

  // Taille annoncée vérifiée AVANT de lire : inutile de charger 1 Go en mémoire pour le
  // refuser ensuite. La vérification après lecture reste (l'en-tête peut mentir ou manquer).
  if (Number(request.headers.get("content-length") ?? 0) > 2000) return new Response(null, { status: 413 });
  const texte = await request.text();
  if (texte.length > 2000) return new Response(null, { status: 413 });
  let donnees: Record<string, unknown>;
  try {
    donnees = JSON.parse(texte);
  } catch {
    return new Response(null, { status: 400 });
  }
  const chaine = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : null);
  const chemin = chaine(donnees.chemin, 500);
  if (!chemin?.startsWith("/")) return new Response(null, { status: 400 });

  await envoyerMesure(await contexteVisiteur(), {
    chemin,
    referent: chaine(donnees.referent, 500),
    hote,
    largeur: typeof donnees.largeur === "number" ? Math.round(donnees.largeur) : null,
  });
  return new Response(null, { status: 204 });
}
