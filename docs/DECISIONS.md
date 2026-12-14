# Décisions — EM2D Innovation

Chaque choix important est noté ici, avec ses raisons, au moment où il est pris (cahier, section 14.3-5). Format :

- **Contexte** : le problème à résoudre.
- **Décision** : ce qu'on a choisi.
- **Conséquences** : ce que ça implique, y compris les inconvénients acceptés.

Une décision n'est jamais effacée. Si elle change, on ajoute une nouvelle entrée qui la remplace (« Remplace D-00X »).

| N° | Titre | Date | Statut |
|---|---|---|---|
| D-001 | Monolithe modulaire | 2026-12-14 | Acceptée |
| D-002 | Docker Compose avec valeurs par défaut | 2026-12-14 | Acceptée |
| D-003 | Palette 1 (Navy / Cream / Coral) | 2026-12-14 | Proposée, à valider |
| D-004 | Bus d'événements synchrone | 2026-12-14 | Acceptée |
| D-005 | Decimal et NUMERIC pour l'argent | 2026-12-14 | Acceptée |
| D-006 | Routes FastAPI synchrones par défaut | 2026-12-14 | Acceptée |
| D-007 | Conteneur backend non-root, UID 1000 | 2026-12-14 | Acceptée |
| D-008 | Next.js 16 avec Cache Components | 2026-12-14 | Acceptée |
| D-009 | Listes de valeurs en `text` + `CHECK` | 2026-12-14 | Acceptée |
| D-010 | Le stock est la somme des mouvements | 2026-12-14 | Acceptée |

---

## D-001 — Monolithe modulaire

**Contexte.** Le périmètre est large (boutique, ERP, CRM, analytics, IA) et le projet est développé par une seule personne qui apprend en même temps (risques n°1 et n°3 du cahier).

**Décision.** Un seul backend FastAPI, découpé en modules (`app/modules/<nom>/`) qui ne communiquent que par leurs services ou par des événements. Une seule base PostgreSQL.

**Conséquences.**
- + Un seul déploiement, une seule base à sauvegarder, transactions simples (une commande et son mouvement de stock dans la même transaction).
- + Les frontières entre modules permettent d'en extraire un plus tard.
- − Discipline nécessaire : rien n'empêche techniquement un module d'importer les tables d'un autre. Les règles d'ARCHITECTURE.md §2.3 servent de garde-fou, à vérifier en relecture.

## D-002 — Docker Compose avec valeurs par défaut

**Contexte.** Critère d'acceptation n°1 : `docker compose up` démarre tout sans intervention manuelle. Mais les secrets ne doivent pas être dans le dépôt.

**Décision.** `docker-compose.yml` utilise la syntaxe `${VARIABLE:-defaut}`. Sans fichier `.env`, des valeurs de développement s'appliquent ; avec un `.env`, elles sont remplacées. `.env.example` documente les variables.

**Conséquences.**
- + Le projet démarre juste après le clonage.
- − Le mot de passe par défaut (`em2d_dev`) est public : il ne doit **jamais** servir en production. Le futur `docker-compose.prod.yml` n'aura pas de valeur par défaut pour les secrets (échec au démarrage si absents).

## D-003 — Palette 1 (Navy / Cream / Coral)

**Contexte.** Le cahier (section 8) propose trois palettes et demande une analyse avant tout développement.

**Décision.** Palette 1, avec des règles d'usage : Coral jamais en texte sur fond clair, texte Navy sur les boutons Coral, vert `#1F7A4D` comme couleur de succès. Analyse chiffrée dans [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §1.

**Conséquences.**
- + Meilleur contraste des trois (16,5:1), préférence du fondateur respectée.
- − Le Coral seul échoue au contraste (2,8:1) : les règles d'usage doivent être respectées à chaque écran.
- − Aucune couleur n'évoque l'agriculture : à compenser par la photographie.

**À valider** par le fondateur.

## D-004 — Bus d'événements synchrone

**Contexte.** Principe 7.3-4 : relier les modules par des événements internes. Deux options : appeler les abonnés tout de suite (synchrone) ou passer par une file de messages, par exemple Redis (asynchrone).

**Décision.** Synchrone en V1 (`app/core/events.py`) : les abonnés s'exécutent dans la même requête et la même transaction.

**Conséquences.**
- + Cohérence garantie : si une réaction échoue, tout est annulé.
- + Simple à comprendre et à tester ; aucune infrastructure en plus.
- − Une réaction lente (envoi d'un e-mail, d'un SMS) ralentit la requête. Ces réactions-là passeront par une file Redis quand elles apparaîtront (étape 3) : décision à ajouter à ce moment-là.

## D-005 — Decimal et NUMERIC pour l'argent

**Contexte.** Factures, TVA, marges (ERP-08, ERP-11). Les nombres à virgule `float` font des erreurs d'arrondi (`0.1 + 0.2 = 0.30000000000000004`).

**Décision.** `NUMERIC(14, 2)` en base, `Decimal` en Python, montants transmis en texte dans le JSON.

**Conséquences.**
- + Calculs exacts, identiques au calcul manuel (critère d'acceptation n°3).
- − Le frontend reçoit des textes (`"65000.00"`) et doit les formater pour l'affichage.

## D-006 — Routes FastAPI synchrones par défaut

**Contexte.** FastAPI accepte des routes `def` ou `async def`. Mal utilisé, `async def` avec une bibliothèque bloquante gèle tout le serveur.

**Décision.** Routes en `def` (FastAPI les exécute dans un pool de fils), SQLAlchemy en mode synchrone.

**Conséquences.**
- + Pas de piège pour un développeur qui apprend ; performance largement suffisante pour le volume attendu.
- − À revoir si les agents IA (étape 6) font beaucoup d'appels réseau longs : ces routes-là pourront être `async`.

## D-007 — Conteneur backend non-root, UID 1000

**Contexte.** Sécurité : un processus root dans un conteneur compromis a plus de pouvoir. Mais en développement, le dossier `backend/` est partagé avec le PC, et le conteneur doit pouvoir y écrire (migrations Alembic, caches).

**Décision.** Utilisateur `em2d` avec l'UID 1000, celui du premier utilisateur sous Linux et WSL. Docker Desktop (Windows, macOS) gère les droits automatiquement.

**Conséquences.**
- + Non-root, et écriture possible sur la plupart des postes.
- − Sur un Linux où ton UID n'est pas 1000 (`id -u` pour vérifier), il faudra ajuster (voir PREREQUIS_INSTALLATION.md §9).

## D-008 — Next.js 16 avec Cache Components

**Contexte.** `create-next-app` installe Next.js 16.5, qui active par défaut *Cache Components* : la page est pré-rendue, et les données qui changent à chaque requête doivent être placées dans un `<Suspense>`.

**Décision.** Garder la configuration par défaut de Next.js 16 plutôt que la désactiver.

**Conséquences.**
- + Pages publiques très rapides (exigence 6.1 : moins de 3 s sur mobile) : la structure s'affiche tout de suite, les données arrivent ensuite.
- − Différent de la plupart des tutoriels en ligne (écrits pour Next.js 13-15). Référence : la documentation livrée avec Next.js dans `frontend/node_modules/next/dist/docs/`.

## D-009 — Listes de valeurs en `text` + `CHECK`

**Contexte.** Beaucoup de colonnes n'acceptent qu'une liste fermée de valeurs (statut de commande, moyen de paiement). PostgreSQL propose un type `ENUM`, ou une colonne `text` avec une contrainte `CHECK (statut IN (...))`.

**Décision.** `text` + `CHECK`.

**Conséquences.**
- + Ajouter ou retirer une valeur = remplacer la contrainte dans une migration Alembic, simplement. Modifier un `ENUM` est plus contraignant (on ne peut pas retirer une valeur).
- + Côté Python, les valeurs sont décrites par une `StrEnum` (ROADMAP_PYTHON §4.4) : l'éditeur les propose, et Pydantic les valide.
- − La liste est écrite à deux endroits (Python et base) ; une migration doit les garder alignées.

## D-010 — Le stock est la somme des mouvements

**Contexte.** ERP-05 (mouvements tracés) et ANA-06 (aucune suppression physique). Il faut pouvoir expliquer chaque unité en stock, et afficher le stock rapidement sur la boutique.

**Décision.** La table `mouvements_stock` est en ajout seul (déclencheur qui interdit UPDATE et DELETE) et fait foi. `produits.stock_actuel` en est une copie, mise à jour par le service ERP dans la même transaction, avec un verrou sur la ligne du produit. La vue `v_controle_stock` détecte tout écart. Détails : [DATABASE.md](DATABASE.md) §7.

**Conséquences.**
- + Historique complet et inaltérable ; stock à n'importe quelle date passée ; correction par ajustement motivé.
- + Affichage rapide grâce à la copie ; `CHECK (stock_actuel >= 0)` empêche de vendre ce qu'on n'a pas.
- − Deux informations à garder alignées : seul le service ERP a le droit de modifier le stock, et un test vérifie `v_controle_stock`.
