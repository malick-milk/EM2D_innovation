# Frontend EM2D Innovation

Next.js (App Router), React, TypeScript, Tailwind CSS v4. Composants shadcn/ui adaptés à la charte EM2D (`src/components/ui/`, ajout : `npx shadcn@latest add <nom>`, voir `docs/DESIGN_SYSTEM.md` §7 et D-019).

Logo : composant `src/components/logo.tsx` (`<Logo variante="clair|sombre" />`), icônes `src/app/icon.svg`, `favicon.ico`, `apple-icon.png` (voir `docs/DESIGN_SYSTEM.md` §8 et D-020).

- Lancement normal : `docker compose up` depuis la racine du dépôt, puis <http://localhost:3000>.
- Lancement hors Docker : `npm install` puis `npm run dev` (l'API doit tourner sur le port 8000).
- Couleurs et typographie : `src/app/globals.css`, documentées dans `docs/DESIGN_SYSTEM.md`.
- Pages : `src/app/(boutique)/` (site public : boutique, panier, commande, suivi, compte client) et `src/app/admin/` (back-office).
- Panier : `src/lib/panier.ts` (cookie avec ids et quantités seulement ; les prix viennent toujours de l'API).
- Sessions (équipe et clients) : `src/lib/session.ts` et `src/proxy.ts`, expliqués dans `docs/SECURITY_GUIDE.md`.
- Factures PDF : `src/lib/pdf.ts` relaie le PDF de l'API avec le jeton de session (Route Handlers `route.ts`, D-021).
- Stock (étape 4) : `src/components/disponibilite.tsx` (« En stock », « Plus que N », « Rupture de stock », jamais la couleur seule) ; back-office `admin/(connecte)/stock`, `achats`, `fournisseurs`, `commandes/nouvelle` (vente saisie par l'équipe). Formulaires de lignes répétées : `admin/(connecte)/lignes-produits.tsx` (relues par `FormData.getAll()`), formulaire générique : `formulaire-action.tsx`.
- Gestion (étape 5) : `admin/(connecte)/devis` (liste, `nouveau`, `[id]`, `[id]/modifier` ; formulaire partagé `formulaire-devis.tsx`), `depenses` (avec envoi de la pièce justificative), `revenus` (revenus divers et vue consolidée), `finances` (tableau de bord). Actions serveur : `app/admin/actions-gestion.ts`. Fichiers privés relayés par des Route Handlers : `app/admin/devis/[id]/pdf`, `app/admin/depenses/[id]/piece`, `app/admin/finances/rapport/[format]` (`src/lib/pdf.ts`, `relayerFichier`). Graphique : `src/components/graphique-mensuel.tsx` (SVG sans bibliothèque, infobulle au survol et au clavier, tableau des données). Filtre de période partagé : `filtre-periode.tsx`. Les liens de navigation dépendent du rôle (`layout.tsx`) ; `error.tsx` affiche une page claire quand l'API refuse (403).
- Design de la boutique (D-023) : `src/lib/rayons.ts` (icône et couleurs par catégorie), `src/components/visuel-produit.tsx` (photo, ou icône du rayon), `carte-produit.tsx`, `ajout-rapide.tsx` (bouton panier de la carte). Voir `docs/DESIGN_SYSTEM.md` §9.
- Production (D-027) : `Dockerfile` à deux cibles (`dev`, `prod` en mode `standalone`, `next.config.ts`). La build ne dépend pas de l'API : `src/lib/api.ts` fait attendre une vraie visite aux lectures du catalogue pendant `next build` (`connection()`), et `lireCategoriesSiPossible` / `rechercherProduitsSiPossible` gardent le cadre du site debout si l'API est lente ou en panne. En production, les photos sont demandées au même domaine (`NEXT_PUBLIC_API_URL` vide) et servies par Caddy.
- Parcours d'achat (D-028) : `barre-tri.tsx` (tri et filtre « en stock », formulaire GET `next/form`, valeurs dans `src/lib/tris.ts`, importable par un composant client contrairement à `api.ts`), `barre-achat-mobile.tsx` (barre fixée en bas de la fiche produit, `IntersectionObserver`), `quantite-panier.tsx` (« − n + » : deux boutons `submit` porteurs de valeurs), `etapes-achat.tsx` (Panier → Coordonnées → Confirmation). Voir `docs/DESIGN_SYSTEM.md` §12.
- Icônes (D-026) : toutes via le dictionnaire `src/lib/icones.ts` (Lucide, la bibliothèque de shadcn/ui) ; composants communs `en-tete-page.tsx`, `lien-retour.tsx`, `etat-vide.tsx`, `ui/texte-etat.tsx` ; menu du back-office groupé, rubrique active dans `admin/(connecte)/lien-menu.tsx`. Voir `docs/DESIGN_SYSTEM.md` §11.
- Couleurs (D-024) : jetons `brun`, `orange` (décor), `orange-700` (boutons, liens), `orange-clair` (sur fond brun), `sable`, `creme`, `trait` (bordure des champs) dans `src/app/globals.css`. Règles et contrastes : `docs/DESIGN_SYSTEM.md` §2.
- Après avoir ajouté une page, `npx next typegen` régénère les types des routes (`PageProps<"/boutique">`) ; `npm run dev` le fait aussi automatiquement.

`AGENTS.md` est généré et maintenu par Next.js (consignes pour les assistants de code) : ne pas le modifier.
