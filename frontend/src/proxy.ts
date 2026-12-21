/**
 * Proxy Next.js (anciennement « middleware ») : s'exécute AVANT chaque page,
 * Server Action et Route Handler du site (voir `config.matcher` en bas).
 *
 * 1. Pas de jeton d'accès mais un jeton de renouvellement : on demande de nouveaux
 *    jetons à l'API et on les enregistre. C'est le SEUL endroit du site qui
 *    renouvelle (D-032) : le jeton de renouvellement est à usage unique, et seul le
 *    proxy est sûr de pouvoir écrire le nouveau dans les cookies du navigateur.
 *    Il passe donc partout, y compris sur la boutique, où l'en-tête affiche
 *    « Mon compte » : sinon une session expirée sur la boutique serait perdue.
 * 2. Aucune session : redirection vers la page de connexion de l'espace demandé
 *    (/admin -> /admin/connexion, /compte -> /connexion). Les autres pages restent
 *    ouvertes à tous : on y renouvelle seulement la session si elle existe.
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
  return null; // boutique, /commande... : ouvertes aux visiteurs
}

export async function proxy(request: NextRequest) {
  // /admin/connexion et /admin/connexion/code (double authentification, D-034)
  const surPageConnexion = request.nextUrl.pathname.startsWith("/admin/connexion");
  if (surPageConnexion || request.cookies.has(ACCES)) return NextResponse.next();
  const connexion = pageConnexion(request.nextUrl.pathname);

  const renouvellement = request.cookies.get(RENOUVELLEMENT)?.value;
  if (renouvellement) {
    const adresse = request.headers.get("x-forwarded-for");
    try {
      const reponse = await fetch(`${API}/api/auth/renouveler`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          // L'adresse du visiteur : notée au journal d'audit si le jeton a déjà servi (D-032)
          ...(adresse ? { "X-Forwarded-For": adresse } : {}),
        },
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
      // Jeton refusé : le corps de la réponse ne sera pas lu, on le ferme (D-035)
      await reponse.body?.cancel();
    } catch {
      // API injoignable : on renvoie vers la connexion, qui affichera l'erreur
    }
  }

  if (connexion === null) {
    // Visiteur sur une page publique (boutique, /commande sans compte) : permis
    const suite = NextResponse.next();
    if (renouvellement) suite.cookies.delete(RENOUVELLEMENT); // jeton refusé : on l'oublie
    return suite;
  }
  const redirection = NextResponse.redirect(new URL(connexion, request.url));
  redirection.cookies.delete(RENOUVELLEMENT);
  return redirection;
}

export const config = {
  matcher: [
    {
      // Tout, sauf les fichiers (/_next, images, icônes) et les routes de mesure
      // (balise d'audience, rapports CSP) : elles ne lisent pas la session.
      source: "/((?!_next/|mesure|csp-rapport|favicon\\.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml|webmanifest)$).*)",
      // Les préchargements de liens (<Link>) ne renouvellent pas : seule la vraie
      // navigation le fait, une fois, au lieu d'une rafale à chaque survol.
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
