# Image du frontend EM2D Innovation (Next.js), mode développement
FROM node:22-alpine

WORKDIR /app

# Dépendances d'abord : couche mise en cache tant que package*.json ne change pas
COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Désactive l'envoi de statistiques anonymes à Vercel
ENV NEXT_TELEMETRY_DISABLED=1

EXPOSE 3000

# --hostname 0.0.0.0 : écoute sur toutes les interfaces, sinon inaccessible hors du conteneur
CMD ["npm", "run", "dev", "--", "--hostname", "0.0.0.0"]
