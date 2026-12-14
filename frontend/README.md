# Frontend EM2D Innovation

Next.js (App Router), React, TypeScript, Tailwind CSS v4. Les composants de base suivent les conventions de Shadcn/UI (`src/components/ui/`, voir `docs/DESIGN_SYSTEM.md` §7).

- Lancement normal : `docker compose up` depuis la racine du dépôt, puis <http://localhost:3000>.
- Lancement hors Docker : `npm install` puis `npm run dev` (l'API doit tourner sur le port 8000).
- Couleurs et typographie : `src/app/globals.css`, documentées dans `docs/DESIGN_SYSTEM.md`.
- Pages : `src/app/(boutique)/` (site public) et `src/app/admin/` (back-office).
- Session du back-office : `src/lib/session.ts` et `src/proxy.ts`, expliqués dans `docs/SECURITY_GUIDE.md`.
- Après avoir ajouté une page, `npx next typegen` régénère les types des routes (`PageProps<"/boutique">`) ; `npm run dev` le fait aussi automatiquement.

`AGENTS.md` est généré et maintenu par Next.js (consignes pour les assistants de code) : ne pas le modifier.
