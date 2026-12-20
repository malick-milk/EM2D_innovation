import type { NextConfig } from "next";

/**
 * Politique de sécurité du contenu (CSP, D-031) : la liste de ce que le navigateur a le
 * droit de charger et d'exécuter sur nos pages. Tout le reste est refusé.
 *
 * Pas de nonce : un nonce change à chaque requête, or le prérendu partiel
 * (cacheComponents) produit l'enveloppe statique AU BUILD, sans requête. Next.js écrit
 * aussi ses données dans des <script> en ligne : script-src garde donc 'unsafe-inline'.
 * Le reste est verrouillé : aucun script, image ou connexion vers un autre domaine, pas
 * de <base>, formulaires vers le site seulement, pas de cadre, pas de plugin. La défense
 * principale contre l'injection de script reste l'échappement de React
 * (et la règle ESLint react/no-danger qui interdit dangerouslySetInnerHTML).
 */
const developpement = process.env.NODE_ENV === "development";
// Photos : en développement elles viennent de l'API (http://localhost:8000) ;
// en production, du même domaine (servies par Caddy), donc 'self' suffit.
const api = process.env.NEXT_PUBLIC_API_URL ? new URL(process.env.NEXT_PUBLIC_API_URL).origin : "";

const POLITIQUE = [
  "default-src 'self'",
  // 'unsafe-eval' : seulement en développement (rechargement à chaud de React)
  `script-src 'self' 'unsafe-inline'${developpement ? " 'unsafe-eval'" : ""}`,
  // Attributs style="" (largeur des barres de graphique) : 'unsafe-inline' nécessaire
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob:${api ? ` ${api}` : ""}`,
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
  // Le navigateur signale chaque blocage à /csp-rapport (journal du serveur)
  "report-uri /csp-rapport",
  "report-to csp",
  // En production seulement : en local, les photos sont en http://localhost
  ...(developpement ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const nextConfig: NextConfig = {
  // Production (Dockerfile, cible prod) : un serveur autonome avec ses seules dépendances
  output: "standalone",
  // N'annonce pas « X-Powered-By: Next.js » : inutile de dire aux robots ce qu'on utilise
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: "/:chemin*",
        headers: [
          { key: "Content-Security-Policy", value: POLITIQUE },
          // Où envoyer les rapports (directive report-to, navigateurs récents)
          { key: "Reporting-Endpoints", value: 'csp="/csp-rapport"' },
        ],
      },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    serverActions: {
      // Pièces justificatives : 5 Mo acceptés par l'API (photos produits : 2 Mo)
      // + marge pour l'enveloppe du formulaire (multipart, autres champs)
      bodySizeLimit: "6mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
