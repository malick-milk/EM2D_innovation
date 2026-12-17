import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Production (Dockerfile, cible prod) : un serveur autonome avec ses seules dépendances
  output: "standalone",
  // N'annonce pas « X-Powered-By: Next.js » : inutile de dire aux robots ce qu'on utilise
  poweredByHeader: false,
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
