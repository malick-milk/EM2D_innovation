/**
 * Proxy Next.js (anciennement « middleware ») : s'exécute AVANT les pages /admin,
 * /compte et /commande.
 *
 * 1. Pas de jeton d'accès mais un jeton de renouvellement : on demande de nouveaux
 *    jetons à l'API et on les enregistre. C'est le seul endroit (avec les Server
 *    Actions) où l'on peut écrire des cookies avant l'affichage d'une page.
 * 2. Aucune session : redirection vers la page de connexion de l'espace demandé
 *    (/admin -> /admin/connexion, /compte -> /connexion). La page /commande reste
 *    ouverte à tous : on y renouvelle seulement la session si elle existe.
 *
 * Ce n'est qu'un premier filtre : l'API vérifie le jeton et le rôle à chaque appel.
 */
import { NextResponse, type NextRequest } from "next/server";

const API = process.env.API_URL_INTERNE ?? "http://localhost:8000";
const ACCES = "em2d_acces";
const RENOUVELLEMENT = "em2d_renouvellement";

function options(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge,
  };
}

/** Page de connexion de l'espace, ou null si la page est ouverte aux visiteurs. */
function pageConnexion(chemin: string): string | null {
  if (chemin.startsWith("/admin")) return "/admin/connexion";
  if (chemin.startsWith("/compte")) return "/connexion";
  return null; // /commande
}

export async function proxy(request: NextRequest) {
  const surPageConnexion = request.nextUrl.pathname === "/admin/connexion";
  if (surPageConnexion || request.cookies.has(ACCES)) return NextResponse.next();
  const connexion = pageConnexion(request.nextUrl.pathname);

  const renouvellement = request.cookies.get(RENOUVELLEMENT)?.value;
  if (renouvellement) {
    try {
      const reponse = await fetch(`${API}/api/auth/renouveler`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jeton_renouvellement: renouvellement }),
        signal: AbortSignal.timeout(3000),
      });
      if (reponse.ok) {
        const jetons = await reponse.json();
        // La page affichée par CETTE requête doit voir le nouveau jeton...
        request.cookies.set(ACCES, jetons.jeton_acces);
        const suite = NextResponse.next({ request: { headers: request.headers } });
        // ... et le navigateur doit le garder pour les suivantes.
        suite.cookies.set(ACCES, jetons.jeton_acces, options(jetons.expire_dans));
        suite.cookies.set(RENOUVELLEMENT, jetons.jeton_renouvellement, options(7 * 24 * 3600));
        return suite;
      }
    } catch {
      // API injoignable : on renvoie vers la connexion, qui affichera l'erreur
    }
  }

  if (connexion === null) {
    // Visiteur sur /commande : il commande sans compte, c'est permis
    const suite = NextResponse.next();
    if (renouvellement) suite.cookies.delete(RENOUVELLEMENT); // jeton refusé : on l'oublie
    return suite;
  }
  const redirection = NextResponse.redirect(new URL(connexion, request.url));
  redirection.cookies.delete(RENOUVELLEMENT);
  return redirection;
}

export const config = {
  matcher: ["/admin/:path*", "/compte/:path*", "/commande"],
};
