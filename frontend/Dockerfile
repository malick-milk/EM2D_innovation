# Image du frontend EM2D Innovation (Next.js), en deux cibles :
#   dev  : docker-compose.yml       (next dev, rechargement à chaud, code monté)
#   prod : docker-compose.prod.yml  (next build, puis serveur « standalone » minimal)
FROM node:22-alpine AS base
WORKDIR /app
# Désactive l'envoi de statistiques anonymes à Vercel
ENV NEXT_TELEMETRY_DISABLED=1

# Dépendances d'abord : couche mise en cache tant que package*.json ne change pas
FROM base AS dependances
COPY package.json package-lock.json ./
RUN npm ci

# --- Construction de production ------------------------------------------------
FROM dependances AS construction
COPY . .
# public/ peut être vide, et Git ne garde pas les dossiers vides : on le crée au besoin
RUN mkdir -p public
# Les photos sont demandées au même domaine (/media/…, servies par Caddy) : adresse vide.
# Une variable NEXT_PUBLIC_ est écrite dans le code envoyé au navigateur PENDANT la build.
ENV NEXT_PUBLIC_API_URL=""
# Aucune API n'est joignable ici : le catalogue est lu à la visite (lib/api.ts).
RUN npm run build

# --- Production : seulement ce qu'il faut pour tourner (≈ 10 fois plus léger) ------
FROM base AS prod
ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000
# « standalone » : Next.js a copié dans .next/standalone le serveur et les seuls
# modules node utilisés. Les fichiers statiques et public/ sont à ajouter à la main.
COPY --from=construction --chown=node:node /app/.next/standalone ./
COPY --from=construction --chown=node:node /app/.next/static ./.next/static
COPY --from=construction --chown=node:node /app/public ./public
# L'image node fournit l'utilisateur « node » (non-root)
USER node
EXPOSE 3000
CMD ["node", "server.js"]

# --- Développement (cible par défaut, gardée en dernier) -------------------------
FROM dependances AS dev
COPY . .
EXPOSE 3000
# --hostname 0.0.0.0 : écoute sur toutes les interfaces, sinon inaccessible hors du conteneur
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]
