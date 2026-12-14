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
| D-003 | Palette 1 (Navy / Cream / Coral) | 2026-12-14 | Remplacée par D-011 |
| D-004 | Bus d'événements synchrone | 2026-12-14 | Acceptée |
| D-005 | Decimal et NUMERIC pour l'argent | 2026-12-14 | Acceptée |
| D-006 | Routes FastAPI synchrones par défaut | 2026-12-14 | Acceptée |
| D-007 | Conteneur backend non-root, UID 1000 | 2026-12-14 | Acceptée |
| D-008 | Next.js 16 avec Cache Components | 2026-12-14 | Acceptée |
| D-009 | Listes de valeurs en `text` + `CHECK` | 2026-12-14 | Acceptée |
| D-010 | Le stock est la somme des mouvements | 2026-12-14 | Acceptée |
| D-011 | Palette Navy + tons de terre | 2026-12-14 | Acceptée |
| D-012 | Périmètre V1 : la boutique seule | 2026-12-14 | Remplacée par D-013 |
| D-013 | Périmètre V1 : boutique + ERP, factures comprises | 2026-12-14 | Acceptée |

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

> **Remplacée par D-011.**

**Contexte.** Le cahier (section 8) propose trois palettes et demande une analyse avant tout développement.

**Décision.** Palette 1, avec des règles d'usage : Coral jamais en texte sur fond clair, texte Navy sur les boutons Coral, vert `#1F7A4D` comme couleur de succès. Analyse chiffrée dans [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §1.

**Conséquences.**
- + Meilleur contraste des trois (16,5:1), préférence du fondateur respectée.
- − Le Coral seul échoue au contraste (2,8:1) : les règles d'usage doivent être respectées à chaque écran.
- − Aucune couleur n'évoque l'agriculture : à compenser par la photographie.

**Statut :** non validée ; le fondateur a proposé une autre palette (voir D-011).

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

## D-011 — Palette Navy + tons de terre

> Remplace D-003. **Remplacée par D-014.**

**Contexte.** Le fondateur a proposé une palette chaude (brun `#2B1E17`, orange `#E4572E`, sable `#E8D8C3`, crème `#FBF6EE`). Les fonds et le texte sont excellents, mais l'orange échoue au contraste (texte blanc dessus : 3,68:1), et une palette entièrement terreuse éloigne la marque de l'univers technologique demandé par le cahier (section 8).

**Décision.** Garder le **Navy `#0B1F3A`** comme couleur principale, adopter le **crème `#FBF6EE`** et le **sable `#E8D8C3`** du fondateur, et remplacer le Coral par un **terracotta `#B5401D`** (l'orange du fondateur, assombri). Validé par le fondateur. Détails et règles : [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §1.5 et §2.

**Conséquences.**
- + L'accent passe enfin le contraste avec un texte blanc (5,65:1, contre 2,78:1 pour le Coral) : boutons d'accent lisibles.
- + Sérieux technologique (Navy) et ancrage sénégalais, agricole (tons de terre).
- − Le terracotta est illisible sur le Navy (2,92:1) : sur fond Navy, l'accent est le sable.
- − Le terracotta est proche du rouge d'erreur : il n'est jamais utilisé pour un état, et les erreurs ont toujours une icône.

## D-012 — Périmètre V1 : la boutique seule

> **Remplacée par D-013** : le fondateur a ajouté l'ERP et les factures à la V1.

**Contexte.** Le cahier prévoit boutique, ERP, CRM, services, analytics et agents IA. Le risque n°1 du cahier est un « périmètre trop large pour une seule personne ». Le fondateur a tranché : la V1 doit **seulement permettre d'acheter des produits**.

**Décision.** La V1 contient :
- une **vitrine** minimale (accueil, présentation, contact) ;
- le **catalogue** (catégories, fiches produits, recherche et filtres) ;
- le **panier**, la **commande** avec ou sans compte, le **paiement** (à la livraison, Wave, Orange Money), la **livraison** par zones et le **suivi de commande** ;
- un **stock simple** : une quantité par produit, saisie par l'administrateur, décrémentée automatiquement à chaque commande ;
- un **back-office minimal** : gérer produits, catégories, stock, zones de livraison et traiter les commandes.

Sont reportés en **V2** : fournisseurs et achats, factures et devis, dépenses et revenus, CRM (leads, interactions, relances, pipeline), services et interventions, tableaux de bord analytics, agents IA. Le détail table par table est dans [DATABASE.md](DATABASE.md) §12.

**Conséquences.**
- + Une boutique utilisable beaucoup plus tôt, avec de vrais clients pour guider la suite.
- + Le modèle de données complet est déjà conçu et vérifié : la V2 ajoute des tables sans modifier celles de la V1.
- − Sans fournisseurs, le réassort se saisit comme un « ajustement » de stock avec un motif, au lieu d'une réception de bon de commande.
- − Sans CRM, le formulaire de contact enregistre les demandes dans une table simple (`demandes_contact`), qui sera reprise en leads en V2.
- − Sans module de facturation, le client reçoit un **récapitulatif de commande**, pas une facture. **[À VALIDER]** : les clients entreprises exigeront souvent une facture ; si c'est le cas dès le départ, la table `factures` devra entrer dans la V1.

## D-013 — Périmètre V1 : boutique + ERP, factures comprises

> Remplace D-012.

**Contexte.** Après D-012, le fondateur a demandé d'ajouter à la V1 **les factures** (les clients entreprises en ont besoin) et **un ERP**.

**Décision.** La V1 contient la boutique (D-012) **et l'ERP décrit par le cahier, exigences ERP-01 à ERP-11** :
- fournisseurs et prix d'achat par fournisseur (ERP-02) ;
- bons de commande fournisseur et réception, qui alimentent le stock (ERP-03) ;
- ventes en ligne et saisies en interne (ERP-04), mouvements de stock tracés (ERP-05), alertes (ERP-10) ;
- **factures et devis** avec numérotation continue, avoirs pour les annulations (ERP-11) ;
- dépenses avec pièce justificative (ERP-06), revenus consolidés (ERP-07) ;
- KPI : chiffre d'affaires, marge, rotation, ruptures, créances (ERP-08) ; rapports PDF et Excel (ERP-09).

Restent en **V2** : les services et interventions (ERP-12), le CRM (leads, interactions, relances, pipeline), les tableaux de bord analytics avancés (prévisions), les agents IA.

**Conséquences.**
- + La V1 permet de gérer toute l'activité de vente de produits : achat, stock, vente, encaissement, facture, dépenses.
- + 25 des 31 tables sont en V1 ; le modèle complet était déjà vérifié, rien n'est à redessiner.
- − La V1 est environ deux fois plus longue à livrer que la boutique seule. La boutique passe en premier (étapes 1 à 3), l'ERP ensuite (étapes 4 et 5), pour avoir des ventes réelles le plus tôt possible.
- − La V1 utilise quatre rôles : `administrateur`, `gestionnaire` (stock, achats), `comptable` (dépenses, factures, rapports), `client`. Le rôle `commercial` attend le CRM.
- ~~[À VALIDER] Moment d'émission de la facture~~ **Réglé par D-015 : à la livraison.**
- **[À VALIDER]** Mentions légales obligatoires sur une facture au Sénégal : NINEA et RCCM du vendeur en cours d'obtention (D-015) ; liste complète à confirmer avec l'expert avant l'étape 3.

## D-014 — Palette adaptée de LDLC

> Remplace D-011.

**Contexte.** Le fondateur a demandé de s'inspirer des couleurs de LDLC, un grand site français de vente de matériel informatique. On a analysé sa feuille de style (fréquence et rôle de chaque couleur) et ses captures d'écran : [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) §1.6.

**Décision.** Reprendre la **structure** de LDLC : en-tête et pied de page Navy, **bouton principal Bleu `#0A4D9C`**, fond de page gris clair `#F4F5F7` avec des cartes blanches, catégories sur fonds pastel (ciel, lavande), boutons en pilule. Garder les **tons de terre EM2D** pour les promotions : pastille Sable sur Navy, badge et prix promotionnel Terracotta. Le bleu clair `#0096C8` de LDLC est repris sous le nom `ciel`, mais seulement sur fond Navy ou en décor.

**Conséquences.**
- + Codes visuels familiers des acheteurs de matériel informatique : le bleu dit « cliquez ici », le terracotta dit « promotion ».
- + Toutes les combinaisons utilisées passent le WCAG AA, contrairement aux couleurs vives de LDLC (orange 2,49:1, vert 2,74:1, bleu clair 3,39:1 sous un texte blanc).
- + Identité propre (Navy, sable, terracotta) : pas de copie de la marque LDLC.
- − Plus de jetons (15 couleurs de marque au lieu de 7) : les règles d'usage de DESIGN_SYSTEM.md §2.4 deviennent indispensables.
- − Le terracotta perd son rôle de bouton principal : les écrans conçus avec D-011 sont à revoir (seule la page provisoire existe pour l'instant).

## D-015 — Réponses du fondateur : factures, TVA, stock

> Complète D-013 et règle ses points [À VALIDER].

**Contexte.** D-013 et DATABASE.md §11 laissaient plusieurs questions ouvertes. Réponses du fondateur (décembre 2026) :

| Question | Réponse | Conséquence dans le projet |
|---|---|---|
| Quand émettre la facture ? | **À la livraison** | L'événement `commande.livree` déclenche l'émission de la facture par l'ERP (ARCHITECTURE §3), quel que soit le moyen de paiement. Une commande annulée avant livraison n'a donc jamais de facture ; après livraison, on émet un avoir |
| NINEA et RCCM de l'entreprise | **En cours d'obtention** | Ils seront des paramètres de configuration (pas du code) imprimés sur chaque facture. Les factures (étape 3) ne pourront pas être émises en production avant leur obtention |
| TVA | **Pas pour le moment**, à voir avec un expert juridique | `taux_tva` vaut **0 par défaut** (au lieu de 18). La colonne reste, par produit : si l'expert conclut à une TVA, on change le taux sans toucher à la structure. Livraison sans TVA |
| Lieux de stockage | **Un seul** | Pas de table `entrepots` ; le stock est un nombre par produit (D-010) |
| ERP en V1 | **Confirmé** : ERP-01 à ERP-11 | Planification inchangée (README) |

**Reste ouvert.** Le suivi des numéros de série (colonne `suivi_numero_serie` prévue, sans table) et les mentions légales exactes d'une facture au Sénégal, à confirmer avec l'expert.

**Conséquences.**
- + Les prix affichés sont dès maintenant les prix payés (HT = TTC tant que la TVA est à 0).
- − Si la TVA s'applique plus tard, il faudra décider si les prix publics restent identiques (marge réduite) ou augmentent : c'est une décision commerciale, pas technique.

## D-016 — Authentification : jetons JWT rangés par Next.js dans des cookies httpOnly

**Contexte.** L'API FastAPI délivre des jetons JWT (accès 15 min, renouvellement 7 jours). Il faut décider où le navigateur les garde. Dans `localStorage`, n'importe quel script de la page (une faille XSS, une bibliothèque compromise) peut les lire et les envoyer ailleurs.

**Décision.** Le navigateur ne parle pas à l'API pour se connecter : il envoie le formulaire à une **Server Action Next.js**, qui appelle l'API et range les deux jetons dans des **cookies `httpOnly`, `SameSite=Lax`, `Secure` en production**. Les pages du back-office lisent le cookie côté serveur et appellent l'API avec `Authorization: Bearer`. Quand le jeton d'accès expire, `src/proxy.ts` en demande un nouveau avec le jeton de renouvellement, avant l'affichage de la page. Détails : [SECURITY_GUIDE.md](SECURITY_GUIDE.md).

**Conséquences.**
- + Le JavaScript du navigateur ne voit jamais les jetons : une faille XSS ne peut pas les voler.
- + `SameSite=Lax` et la vérification d'origine des Server Actions protègent contre les requêtes forgées depuis un autre site (CSRF).
- + L'API reste une API REST classique (`Bearer`), utilisable demain par une application mobile.
- − Le serveur Next.js est un intermédiaire : il doit transmettre l'adresse IP du visiteur (`X-Forwarded-For`), sinon le limiteur anti-abus de l'API verrait tous les visiteurs comme un seul. L'API ne croit cet en-tête que s'il vient d'un intermédiaire de confiance (`PROXIES_DE_CONFIANCE`).
- − La déconnexion efface les cookies mais ne révoque pas le jeton de renouvellement côté serveur : il reste valable jusqu'à 7 jours s'il a été copié. En contrepartie, un compte **désactivé** perd l'accès immédiatement (l'API recharge l'utilisateur à chaque appel). Une liste de révocation dans Redis pourra être ajoutée si le besoin apparaît.

## D-017 — Recherche plein texte sans accents

**Contexte.** La configuration `french` de PostgreSQL ramène les mots à leur racine (« routeurs » → « routeur ») mais garde les accents : « cable » ne trouvait pas « Câble ». Or beaucoup de clients tapent sans accent, surtout sur téléphone.

**Décision.** Créer une configuration `francais_sans_accents`, copie de `french` à laquelle on ajoute le filtre `unaccent` avant la racinisation (migration 0001). L'index et les requêtes l'utilisent.

**Conséquences.**
- + « cable », « ecran », « reseau » trouvent « Câble », « Écran », « Réseau ».
- + Toujours l'index GIN : vérifié avec `EXPLAIN` (`Bitmap Index Scan on produits_recherche_idx`).
- − L'expression de la requête doit être identique à celle de l'index, constantes comprises : elle est écrite une seule fois (`DOCUMENT_RECHERCHE` dans `catalogue/service.py`).

