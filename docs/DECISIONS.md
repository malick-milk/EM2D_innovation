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
| D-011 | Palette Navy + tons de terre | 2026-12-14 | Remplacée par D-014 |
| D-012 | Périmètre V1 : la boutique seule | 2026-12-14 | Remplacée par D-013 |
| D-013 | Périmètre V1 : boutique + ERP, factures comprises | 2026-12-14 | Acceptée |
| D-014 | Palette adaptée de LDLC | 2026-12-14 | Remplacée par D-024 |
| D-015 | Réponses du fondateur : factures, TVA, stock | 2026-12-14 | Acceptée |
| D-016 | Jetons JWT dans des cookies httpOnly | 2026-12-14 | Acceptée |
| D-017 | Recherche plein texte sans accents | 2026-12-14 | Acceptée |
| D-018 | Commande avec ou sans compte, fiche client unique | 2026-12-14 | Acceptée |
| D-019 | Composants shadcn/ui, adaptés à la charte | 2026-12-14 | Acceptée |
| D-020 | Logo : piste 2 « EM²D, l'exposant » | 2026-12-15 | Acceptée (couleurs : D-024) |
| D-021 | Paiements saisis, factures à la livraison | 2026-12-15 | Acceptée |
| D-022 | Stock bloquant, sortie à la confirmation | 2026-12-15 | Acceptée |
| D-023 | Passe de design, structure inspirée de LDLC | 2026-12-16 | Acceptée (couleurs : D-024) |
| D-024 | Palette du fondateur : brun, orange, sable, crème | 2026-12-16 | Acceptée |
| D-025 | Gestion : devis, dépenses, revenus, indicateurs | 2026-12-17 | Acceptée |
| D-026 | Icônes Lucide via un dictionnaire sémantique | 2026-12-17 | Acceptée |
| D-027 | Mise en production : un serveur, Caddy, sauvegardes chiffrées testées | 2026-12-17 | Acceptée |
| D-028 | Parcours d'achat : mobile d'abord, tri, barre d'achat, étapes | 2026-12-18 | Acceptée |
| D-029 | Mesure d'audience maison, sans cookie ni donnée personnelle | 2026-12-18 | Acceptée |
| D-030 | Recherche tolérante : écriture et fautes de frappe (pg_trgm), tri par pertinence | 2026-12-18 | Acceptée |
| D-031 | Politique de sécurité du contenu (CSP) sans nonce, compatible avec le prérendu partiel | 2026-12-20 | Acceptée |
| D-032 | Sessions révocables : table des sessions, rotation du jeton de renouvellement et détection de réutilisation | 2026-12-20 | Acceptée |
| D-033 | Connexion renforcée : échecs par compte, mots de passe faibles refusés, journal de sécurité | 2026-12-20 | Acceptée |
| D-034 | Double authentification (TOTP) pour l'équipe, codes de secours, réinitialisation par l'administrateur | 2026-12-20 | Acceptée |
| D-035 | Fermeture des ressources et gestion des erreurs : filet global avec référence d'incident, fichiers liés aux transactions, délais et corps libérés côté Next.js | 2026-12-21 | Acceptée |
| D-036 | En-tête de la boutique : recherche sans mot, icônes nommées, menu « Tous nos produits » par rayons, liens rapides, tiroir sur téléphone ; pages Aide, Services, Promos | 2026-12-26 | Acceptée |
| D-037 | Pannes réseau lisibles : `fetchApi` unique, cause traduite, signalement au début et au retour de la panne, frontend qui attend une API prête | 2026-12-26 | Acceptée |
| D-038 | Script de mise à jour du poste : `git pull` puis seulement la commande Docker nécessaire (Bash et PowerShell) ; fins de ligne LF pour les scripts | 2026-12-26 | Acceptée |
| D-039 | Page « Votre portable » : hero « Garantie 2 ans sur le neuf », guide en 5 étapes (formulaire GET), fiche portable 1-1 dans le back-office, classement par critères remplis puis usage, prix, nom | 2026-12-26 | Acceptée, modifiée par D-040 |
| D-040 | Guide « Votre portable » sans question budget : 4 étapes, **tous** les portables adaptés (du moins cher au plus cher), sinon les plus proches ; garde-fou de 60 résultats ; audit de sécurité du guide | 2026-12-28 | Acceptée |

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

> Remplace D-011. **Remplacée par D-024** (la structure inspirée de LDLC reste, voir D-023).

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


## D-018 — Étape 2 : commande avec ou sans compte, fiche client unique

**Contexte.** L'étape 2 ouvre la commande en ligne. Il faut décider comment reconnaître un client qui commande sans compte, ce qu'un visiteur a le droit de modifier, et comment gérer le stock alors que les mouvements de stock n'arrivent qu'à l'étape 4.

**Décisions.**
1. **Le serveur recalcule tout.** Le panier (cookie `em2d_panier`) ne contient que des paires `[id produit, quantité]`. Prix, TVA et frais de livraison sont recalculés par l'API (`POST /api/panier/calcul`) à chaque affichage et à la commande.
2. **Prix copiés dans la commande.** Chaque ligne garde le nom, le prix de vente et le prix d'achat du moment : la commande d'hier ne change pas quand le catalogue change, et la marge reste exacte (ERP-08).
3. **Fiche client unique.** Un client est retrouvé par son **e-mail** (sans tenir compte des majuscules), sinon par son **téléphone normalisé** (`+221…`). Sinon, une fiche est créée.
4. **Une commande sans compte ne modifie jamais une fiche existante.** Elle s'y rattache, mais le nom, l'adresse et le téléphone de livraison sont **copiés sur la commande** (`nom_livraison`, `telephone_livraison`, `adresse_livraison`). Sinon, connaître l'e-mail de quelqu'un suffirait à changer son adresse.
5. **Compte client.** Créer un compte relie le compte à la fiche existante de même e-mail (pas de doublon). Mais « Mes commandes » n'affiche que les commandes **passées connecté** (`commandes.passee_par_id`) : tant que l'e-mail n'est pas vérifié, montrer l'historique d'avant reviendrait à le donner à quiconque crée un compte avec l'e-mail d'un autre. Un numéro de téléphone déjà présent sur une autre fiche est refusé à l'inscription.
6. **Suivi sans compte** par un lien secret : `/suivi/<jeton_suivi>`, un UUID aléatoire (122 bits). La page n'affiche ni adresse ni téléphone, car un lien peut être partagé.
7. **Numérotation continue** `CMD-AAAA-NNNNNN` par la table `sequences_documents` (un seul `INSERT … ON CONFLICT DO UPDATE … RETURNING`, verrou de ligne) : ni doublon sous concurrence, ni trou en cas d'annulation. Le même mécanisme servira aux factures (étape 3).
8. **Machine à états** : `en_attente → confirmee → preparee → expediee → livree`, et `annulee` depuis les trois premiers statuts. Livrée et annulée sont terminales (un retour passera par un avoir, étape 3). Chaque changement est journalisé et publié sur le bus (`commande.confirmee`, `commande.livree`…). Aucun abonné à l'étape 2.
9. **Pas de contrôle de stock à l'étape 2.** Les quantités en stock ne sont saisies qu'à l'étape 4 (mouvements, D-010) : d'ici là, toutes valent 0, et un contrôle bloquerait toutes les ventes. Le gestionnaire vérifie la disponibilité en confirmant la commande par téléphone. À l'étape 4, un abonné à `commande.confirmee` réservera le stock et refusera s'il manque.
10. **Paiement** : rien n'est encaissé en ligne à l'étape 2. Le site l'annonce : « nous vous appelons pour confirmer et convenir du paiement ». Paiement à la livraison, Wave et Orange Money : étape 3.
11. **Zones de livraison** gérées dans le back-office. Aucune zone réelle n'est créée par la migration (frais à fixer par EM2D) ; `donnees_demo` en ajoute trois, marquées « (exemple) ». Sans zone active, la page de commande invite à passer par le formulaire de contact.

**Conséquences.**
- + Impossible de modifier un prix ou la fiche d'un autre client depuis le navigateur.
- + Le back-office voit tout l'historique d'un client au même endroit, avec ou sans compte.
- − N'importe qui peut rattacher une commande à la fiche d'un autre en tapant son e-mail. L'équipe le voit (contact de livraison différent de la fiche, signalé sur la page de la commande) et appelle avant de confirmer. La vérification d'e-mail (avec l'envoi d'e-mails) lèvera cette limite.
- − Pas de réservation de stock avant l'étape 4.

## D-019 — Composants shadcn/ui, adaptés à la charte EM2D

**Contexte.** À l'étape 1, le site de shadcn (`ui.shadcn.com`) était bloqué par la liste réseau de l'environnement de développement : les composants avaient été écrits à la main, avec les conventions de shadcn. L'hôte a été autorisé à l'étape 2.

**Décision.** `npx shadcn init` (style `radix-nova`, icônes `lucide-react`), puis ajout de `button`, `input`, `label`, `textarea`, `native-select`, `checkbox`, `radio-group`, `card`, `badge`, `table`, `separator`. Les composants sont **copiés dans le dépôt** (`src/components/ui/`) : on les modifie librement.
- Les rôles de shadcn (`--primary`, `--muted`, `--border`…) pointent vers les jetons EM2D dans `globals.css` : primaire = bleu, fond = surface, accent = ciel-100, destructif = danger.
- Boutons en pilule, champs et boutons de **44 px** de haut minimum (cible tactile, DESIGN_SYSTEM §5) ; variante `promo` (terracotta) ajoutée.
- Police Inter conservée (le générateur avait ajouté Geist) ; pas de thème sombre en V1 : la variante `dark:` est liée à une classe `.dark` jamais posée.
- `cn()` vient du paquet `cn` (publié par l'auteur de shadcn, dépôt `shadcn-ui/cn`) : il fusionne aussi les classes Tailwind en conflit (`cn("px-6", "px-4")` → `px-4`).

**Conséquences.**
- + Composants accessibles et éprouvés, mis à jour avec `npx shadcn add`.
- − `npx shadcn add` peut réécrire un composant modifié : relire le diff avant de valider.
- Les composants maison de l'étape 1 (`champ.tsx`, `classesBouton`) restent en place ; les nouveaux écrans utilisent shadcn, et l'ancien code migrera au fil des modifications.

## D-020 — Logo : piste 2 « EM²D, l'exposant »

**Contexte.** Le site affichait le nom en texte simple (« EM2D Innovation »). Quatre pistes de logo ont été présentées sur un canevas de design (Baobab circuit, EM²D l'exposant, Feuille pixel, Le E réseau). Le fondateur a choisi la **piste 2**.

**Décision.** Le logo est un **logotype** (du texte mis en forme, pas un dessin) : « EM » + un carré terracotta portant un « 2 » blanc, calé en haut comme un exposant, + « D ». EM²D se lit « EM au carré, D » et évoque la croissance. En dessous, « INNOVATION » en petites capitales espacées.
- Police **Space Grotesk 700**, réservée au logo (le texte du site reste en Inter, §3). Elle est chargée par `next/font` en un seul poids.
- Composant unique `src/components/logo.tsx` (`<Logo variante="clair|sombre" sousTitre="…" />`), mesuré en `em` : sa taille suit la classe `text-…` du parent.
- Icône « E² » (tuile Navy, E blanc, carré terracotta) : `src/app/icon.svg`, `favicon.ico` (16, 32, 48 px) et `apple-icon.png` (180 px). Next.js ajoute seul les balises `<link rel="icon">`.
- Règles d'usage : DESIGN_SYSTEM §8.

**Conséquences.**
- + Identité reconnaissable qui reprend les couleurs existantes (Navy, Bleu, Terracotta) : aucune nouvelle couleur de marque, seulement `ciel-clair` (#5cc8ec) pour le sous-titre sur fond Navy.
- + Logo en HTML/CSS : net à toutes les tailles, sans fichier image à charger.
- − Les supports hors site (cartes de visite, enseigne, réseaux sociaux) auront besoin d'une version vectorisée par un graphiste (lettres converties en tracés). À commander avant l'impression.

## D-021 — Étape 3 : paiements saisis par l'équipe, factures à la livraison

**Contexte.** L'étape 3 devait livrer le paiement (à la livraison, puis Wave / Orange Money) et les factures émises à la livraison (D-015). Deux contraintes :
- le paiement **en ligne** Wave ou Orange Money exige un compte marchand (Wave Business, Orange Money marchand), donc une entreprise immatriculée, et des clés d'API que l'entreprise n'a pas encore ;
- une facture doit porter le **NINEA et le RCCM**, en cours d'obtention (D-015).

**Décision.**
1. **Paiements saisis par l'équipe.** Chaque encaissement est enregistré dans le back-office : espèces à la livraison, Wave, Orange Money (l'identifiant de transaction du SMS est obligatoire), virement, chèque. Plusieurs paiements par commande (acompte puis solde). Le gestionnaire et le comptable encaissent ; **seul le comptable rembourse**. Un paiement ne se supprime jamais : il passe à « remboursé ».
2. **Le statut de paiement est calculé** (`non_paye`, `partiel`, `paye`, `rembourse`) à partir de la liste des paiements, jamais saisi à la main.
3. **La facture est émise par un abonné à `commande.livree`**, dans la même transaction que le passage à « livrée » : si l'émission échoue, la commande n'est pas marquée livrée. Pour cela, l'événement transporte la session de base de données (`donnees["db"]`) et l'auteur du changement.
4. **Sans NINEA ou RCCM configurés, aucune facture n'est émise.** Les commandes livrées attendent dans « Factures › À émettre » ; un bouton (comptable) les facture toutes, dans l'ordre, dès que la configuration est complète. En production, l'API refuse de démarrer avec les valeurs d'exemple du développement.
5. **Une facture n'a pas de lignes à elle** : elle imprime celles de la commande. Un déclencheur les fige dès qu'une facture existe. Les identités du client **et du vendeur** sont copiées (`client_snapshot`, `vendeur_snapshot`) : un changement d'adresse ou de NINEA ne modifie pas une facture passée.
6. **Avoir = annulation totale** d'une facture, avec motif obligatoire, par le comptable. Un seul avoir par facture. Factures et avoirs partagent la numérotation `FAC-AAAA-NNNNNN`. Le remboursement éventuel est un geste séparé (bouton « Rembourser » sur le paiement).
7. **PDF fabriqué à la demande** (bibliothèque fpdf2, pur Python) à partir des données figées : aucun fichier stocké. Il porte le montant en toutes lettres (« Arrêtée la présente facture à la somme de… ») et n'imprime pas l'état des paiements, qui change avec le temps.
8. **Qui peut télécharger.** L'équipe ; le client connecté, pour **ses** commandes. **Pas de PDF sur le lien de suivi public** : une facture contient l'adresse et le téléphone, alors que ce lien peut circuler (D-018). Un client sans compte reçoit sa facture de l'équipe (impression, WhatsApp, e-mail).

**Conséquences.**
- + La boutique fonctionne dès maintenant avec les paiements réels du Sénégal (espèces, Wave, Orange Money vers le numéro de l'entreprise), sans attendre les comptes marchands.
- + La numérotation reste continue même si les factures démarrent tard : le rattrapage les émet dans l'ordre des commandes.
- − Pas de facture tant que NINEA et RCCM manquent ; pas d'avoir partiel (retour d'un seul article sur trois) : à ajouter si le besoin apparaît.
- − Saisie manuelle des références Wave / Orange Money : le paiement en ligne (création automatique du paiement par notification de l'opérateur, `reference_externe` unique) viendra quand les comptes marchands seront ouverts. La table est déjà prête.
- − **[À VALIDER avec l'expert]** les mentions légales exactes d'une facture au Sénégal et la phrase sur la TVA (`FACTURE_MENTION_TVA`, vide par défaut) ; échéance de paiement des clients entreprises (colonne `date_echeance` prévue, non remplie).

## D-022 — Étape 4 : stock bloquant, sortie à la confirmation, ventes internes

**Contexte.** L'étape 4 met en route les achats et le stock (ERP-02 à ERP-10) et les ventes saisies par l'équipe (ERP-04). Il fallait décider de ce qui se passe quand un produit manque, du moment où le stock bouge, et de la valeur du stock. Un seul lieu de stockage (réponse de l'entreprise, étape 1).

**Décision.**
1. **Bloquer à zéro** (choix de l'entreprise). Un produit à 0 affiche « Rupture de stock » et n'a plus de bouton « Ajouter au panier » ; à 1, 2 ou 3, la boutique dit « Plus que N en stock ». Elle ne montre **jamais** la quantité exacte au-delà, ni le seuil d'alerte (information commerciale). Le panier signale une quantité supérieure au stock et propose « Passer à N » ; la commande est refusée (409) tant que ce n'est pas ajusté.
2. **Le stock sort à la confirmation**, pas à la création (ECO-10). Une commande en attente ne réserve rien : si deux clients commandent le dernier article, la seconde **confirmation** est refusée et la commande reste en attente ; l'équipe rappelle le client. La sortie est faite par un abonné à `commande.confirmee`, dans la même transaction que le changement de statut (D-004).
3. **Verrou de ligne.** Toute variation passe par `SELECT … FOR UPDATE OF produits`, produits verrouillés dans l'ordre de leur identifiant (pas d'interblocage), relus après l'attente du verrou. Un test lance deux ventes simultanées du dernier article sur deux vraies connexions : une passe, l'autre est refusée.
4. **Annulation = type `annulation_vente`.** Une commande confirmée puis annulée rend exactement ce qui était sorti pour chaque ligne. Ce n'est pas un « retour client » (la marchandise n'est jamais partie) : un type à part garde les analyses justes. Écart avec le schéma de référence, reporté.
5. **Pas de retour en stock automatique sur un avoir.** Un avoir annule une facture pour bien des raisons (erreur de prix, geste commercial) ; la marchandise ne revient pas toujours. Le retour se saisit à la main (« Retour client »), après contrôle de l'article. L'abonné à `facture.avoir_emis` prévu dans ARCHITECTURE n'est donc pas créé.
6. **Coût moyen unitaire pondéré (CMUP).** Chaque entrée valorisée (réception, stock initial) recalcule `produits.prix_achat_ref` : (stock × coût moyen + entrée × prix) / nouveau stock. La valeur du stock est stock × coût moyen. La commande copie ce coût au moment de la vente : la marge reste juste même si le prix d'achat change ensuite.
7. **Inventaire initial une seule fois par produit**, en lot (tout ou rien). Ensuite, toute correction est un **ajustement motivé** (3 caractères au moins, contrôlé par la base).
8. **Bons de commande** : brouillon modifiable → envoyé → reçu en une ou plusieurs fois (on ne reçoit jamais plus que commandé ; un surplus est un ajustement). Prix par défaut : celui du fournisseur pour ce produit, sinon le dernier coût moyen ; 0 est accepté (échantillon). Pas de PDF de bon à cette étape.
9. **Ventes internes (ERP-04)** par le gestionnaire : mêmes prix et mêmes règles que le site (`canal = 'interne'`). Sans zone : retrait au magasin, sans frais. Case « vente au comptoir » : la commande est confirmée, préparée, expédiée et livrée **dans une seule transaction** (sortie de stock et facture comprises) ; si le stock manque, rien n'est créé.
10. **Cache de la boutique.** Le catalogue est mis en cache ; chaque mouvement saisi au back-office l'invalide. Un changement de stock venu d'ailleurs peut s'afficher avec un peu de retard, mais le panier et la commande interrogent toujours le stock réel.

**Conséquences.**
- + On ne vend jamais ce qu'on n'a pas, même avec deux ventes à la même seconde.
- + La base garde toute l'histoire : `v_controle_stock` (copie = somme des mouvements) doit rester vide ; l'administrateur la consulte dans l'API.
- − Pas de précommande ni de « me prévenir du retour » : un lien vers le contact remplace le bouton.
- − Une commande en attente peut échouer à la confirmation : l'équipe doit appeler le client. Une réservation à la création viendra si cela arrive souvent.
- − Pas de numéros de série à cette étape (`suivi_numero_serie` existe, non utilisé) ni de multi-dépôt.

## D-023 — Passe de design de la boutique, structure inspirée de LDLC

**Contexte.** Après l'étape 4, l'entreprise a trouvé la boutique « pas jolie du tout » et s'est demandé s'il fallait un framework Python pour l'interface. Diagnostic : le problème n'était pas la technologie (un navigateur n'affiche que du HTML et du CSS, quel que soit le langage du serveur) mais l'absence de photos (une grande lettre beige à la place), une bannière vide et des sections plates.

**Décision.**
1. **On garde la pile** (Next.js, Tailwind, shadcn/ui). Réécrire l'interface dans un framework Python coûterait des semaines sans rien changer à ce que voit le client.
2. **On reprend la *structure* des grands sites marchands comme LDLC, pas leur marque** : bandeau de réassurance en haut, barre de rayons avec icônes, bannière principale + deux tuiles, barre « livraison, paiement, conseil, suivi », rayons avec leurs sous-catégories, cartes produits avec ajout rapide, bandeau entreprises, pied de page en colonnes. Couleurs, logo et textes restent ceux d'EM2D (D-018, D-020).
3. **Jamais de case vide** : sans photo, un produit montre l'icône de sa catégorie sur le fond pastel de son rayon (`VisuelProduit`). Dès qu'une photo est envoyée au back-office, elle la remplace.
4. **Ajout rapide** depuis la carte (quantité 1), sauf en rupture (D-022). Le bouton est au-dessus du lien de la carte et porte le nom du produit pour les lecteurs d'écran.
5. **Pas de promesse invérifiable** : « Livraison à Dakar et dans les régions, selon la zone », pas « livré en 24 h ».
6. Deux couleurs ajoutées pour l'agriculture et les réseaux : `vert-100` (fond) et `lavande-700` (texte), contrastes vérifiés (4,56:1 et 7,25:1). *Couleurs remplacées par D-024 ; la structure reste.*

**Conséquences.**
- + La boutique a l'air finie même sans photo, et s'améliore toute seule quand les photos arrivent.
- + Aucune modification du serveur ni de la base.
- − Une nouvelle catégorie créée au back-office reçoit l'icône « paquet » tant qu'on ne l'ajoute pas dans `src/lib/rayons.ts`.
- − Les vraies photos restent la meilleure amélioration possible : à envoyer produit par produit.

## D-024 — Palette du fondateur : brun, orange, sable, crème

> Remplace D-014 pour les couleurs. La structure de D-023 et la construction du logo (D-020) restent.

**Contexte.** Après avoir vu la boutique redessinée (D-023), le fondateur trouve que le contraste Navy / bleu ne lui plaît pas et demande ses quatre couleurs, déjà proposées en D-011 : brun `#2B1E17`, orange `#E4572E`, sable `#E8D8C3`, crème `#FBF6EE`. L'analyse de D-011 tient toujours : brun sur crème est excellent (15,0:1), mais l'orange ne porte pas de petit texte (3,42:1 sur crème, 3,68:1 avec du blanc dessus).

**Décision.**
1. **Les quatre couleurs du fondateur deviennent la marque**, partout : boutique, back-office, logo, icône de l'onglet, factures PDF.
2. **L'orange a une famille de nuances**, chacune avec un rôle : `orange` `#E4572E` (décor, icônes, carré du logo), `orange-700` `#B93B15` (boutons et liens, 5,68:1 avec texte blanc), `orange-800` (survol), `orange-clair` `#F28A63` (accent sur fond brun, 6,60:1), `orange-100` (fond léger). Même teinte : la marque reste reconnaissable, le texte reste lisible.
3. **Rôles** : brun = texte, en-tête, pied de page ; crème = fond des pages ; sable = surfaces secondaires ; cartes et champs en blanc.
4. **Bordure des champs** `trait` `#9A8472` (3,55:1 sur blanc) : la limite d'un champ doit se voir (WCAG 1.4.11), ce que la bordure claire précédente ne garantissait pas.
5. Les jetons sont **renommés** (`navy` → `brun`, `bleu` → `orange-700`…) plutôt que gardés sous leur ancien nom : une classe `bg-navy` qui affiche du brun tromperait le prochain lecteur du code.
6. Le vert `success` est gardé pour les états (« En stock », « Payé ») et le rayon Agriculture : un état ne se dit pas en orange, trop proche de l'erreur.

**Conséquences.**
- + Une identité chaude et propre à EM2D, loin des codes de LDLC.
- + Toutes les combinaisons de texte utilisées atteignent 4,5:1 (tableau complet : DESIGN_SYSTEM.md §2.3).
- − L'orange vif ne peut pas servir de bouton à texte blanc : le bouton est plus sombre que l'orange de la marque. C'est la contrepartie de la lisibilité.
- − Le rouge d'erreur et l'orange sont voisins : une erreur porte toujours une icône et un texte (règle 7).
- − La décision sur l'étape 5 (devis, dépenses, KPI) prend le numéro D-025.

## D-025 — Gestion : devis, dépenses, revenus divers, indicateurs

**Contexte.** L'étape 5 termine l'ERP de la V1 : devis (ECO-09, ERP-11), dépenses avec pièce justificative (ERP-06), revenus divers et vue consolidée (ERP-07), indicateurs et rapports (ERP-08, ANA-01). Il fallait trancher ce qu'est un devis pour le stock, ce qui compte dans le résultat, d'où partent les créances et qui voit les finances.

**Décision.**
1. **Un devis ne réserve pas de stock.** Accepté, il devient une commande « en attente » **aux prix du devis** (remises comprises) ; le stock sort à la confirmation, comme pour toute commande (D-022). Un devis donne une seule commande (`commandes.devis_id` unique).
2. **Cycle** : brouillon (modifiable) → envoyé → accepté ou refusé. **« Expiré » se calcule** (brouillon ou envoyé dont la date de validité est passée) au lieu d'être écrit par une tâche planifiée : pas de tâche qui oublie de tourner, et l'état est juste à la seconde. Validité par défaut : 30 jours.
3. **Lignes de devis = produits seulement en V1** (écart avec le schéma de référence) : une ligne de commande vend toujours un produit. Services et lignes libres arriveront avec la table `services`. Prix vide = prix catalogue ; remise de 0 à 100 % par ligne ; quantité entière ; un produit par devis une seule fois.
4. **Achats de marchandises hors charges.** La catégorie de dépense porte un drapeau `charge` : régler un fournisseur sort de la trésorerie mais n'est pas une charge du résultat, car le coût de la marchandise y entre déjà par le **coût des ventes** (coût moyen copié sur chaque ligne vendue, D-022). Sinon il serait compté deux fois. **Résultat = marge brute + revenus divers − charges.**
5. **Pièces justificatives privées** : rangées hors du dossier public, nom aléatoire, type lu dans les premiers octets (PDF, JPEG, PNG, WebP), 5 Mo maximum, servies par l'API au rôle comptable seulement, relayées par Next.js (le navigateur n'a jamais le jeton).
6. **Créances à partir de la livraison** (`commandes.livree_le`, nouvelle colonne, reconstituée depuis le journal d'audit pour les commandes déjà livrées) : une commande non livrée n'est pas encore due. Tranches 0-30, 31-60, 61-90, plus de 90 jours.
7. **Période** : du 1er du mois à aujourd'hui par défaut, comparée à la période précédente de même durée ; 3 ans au plus. Le chiffre d'affaires se date à la **confirmation**, les encaissements à la réception du paiement, en heure de Dakar.
8. **Rotation du stock approchée** : coût des ventes ramené à l'année ÷ valeur du stock **actuel** (on ne garde pas d'historique de la valeur du stock). Couverture = valeur du stock ÷ coût des ventes par jour.
9. **Finances réservées au comptable et à l'administrateur** ; le gestionnaire fait les devis, le comptable les lit.
10. **Rapports** : Excel en 9 feuilles (pandas + openpyxl, en-têtes figés, filtres, formats FCFA) et PDF de synthèse (fpdf2), générés à la demande, jamais stockés.
11. **Graphiques sans bibliothèque** : SVG dessiné par React, deux séries aux couleurs validées par script (`serie-1` `#E4572E`, `serie-2` `#8A4B1C` : écart daltonisme ΔE 11, contraste ≥ 3:1) ; le brun du texte est trop sombre pour une série. Tableau des données sous chaque graphique.

**Conséquences.**
- + Le résultat affiché est juste sans saisie en double : les ventes viennent des commandes, les encaissements des paiements, le coût des ventes du stock.
- + Un devis accepté garde ses prix même si le catalogue change entre-temps.
- − Un paiement remboursé disparaît des encaissements de sa période (on ne date pas encore le remboursement).
- − La rotation est une approximation tant que la valeur du stock n'est pas historisée.
- − Un produit très demandé peut manquer au moment de confirmer la commande issue d'un devis : l'équipe rappelle le client, comme pour une commande en ligne.

## D-026 — Icônes Lucide via un dictionnaire sémantique

**Contexte.** Le fondateur trouve que les icônes manquent de cohérence et demande d'utiliser celles de shadcn/ui. Constat : la boutique utilisait déjà Lucide par endroits, mais le back-office affichait des caractères (`←`, `⚠`, `✓`, `▲`, `+`, `→ CMD`) dont le dessin change d'une police et d'un téléphone à l'autre, et chaque écran importait ses icônes lui-même : la même idée pouvait avoir deux dessins.

**Décision.**
1. **Lucide est la bibliothèque d'icônes de shadcn/ui** (`components.json` : `"iconLibrary": "lucide"`) : on ne l'ajoute pas, on l'utilise partout. Plus aucun caractère ne sert d'icône.
2. **Un dictionnaire sémantique**, `src/lib/icones.ts` : les écrans écrivent `ICONES.supprimer`, `ICONES_RUBRIQUES.devis` ou `ICONES_STATUT_COMMANDE[statut]`, jamais un nom de Lucide. **Une notion = une icône** : changer l'icône du devis la change dans le menu, l'en-tête et les badges d'un coup. Seule exception : `rayons.ts`, qui est lui-même une table de correspondance (D-023).
3. **Style unique** : trait par défaut de Lucide (2 px), couleur héritée du texte (`currentColor`) ; tailles 16 px dans le texte et les boutons, 20 px dans le menu et les tuiles, 14 px dans les badges ; trait plus fin (1,25 à 1,5) seulement pour les grandes icônes décoratives (état vide, visuel produit).
4. **Accessibilité** : une icône accompagnée d'un mot est décorative (`aria-hidden`) ; **un état se dit toujours avec une icône et un mot**, jamais avec la couleur seule (badges de commande, de devis, de bon d'achat, messages d'erreur et de succès).
5. **Composants communs** : `EnTetePage` (icône de la rubrique + titre + actions), `LienRetour`, `EtatVide`, `TexteEtat` (erreur ou succès avec icône).
6. **Menu du back-office regroupé** (Ventes, Catalogue et stock, Finances, Administration), rubrique active marquée (fond, barre orange, `aria-current="page"`) ; sur téléphone, le menu horizontal fait défiler la rubrique active jusqu'à l'écran.
7. Correction au passage : le bouton `outline` était invisible (fond crème sur fond crème) ; il a maintenant un fond blanc et une bordure.

**Conséquences.**
- + Un seul dessin par idée sur tout le site, et un seul fichier à modifier pour changer une icône.
- + TypeScript refuse une icône absente du dictionnaire (`satisfies Record<string, LucideIcon>`) et un statut sans icône.
- + Les icônes sont des SVG : nettes à toutes les tailles, sans police à charger.
- − Ajouter une icône demande de passer par `icones.ts` : une ligne de plus, voulue.
- − Lucide renomme parfois ses icônes d'une version majeure à l'autre : le dictionnaire limite la correction à un seul fichier.

## D-027 — Mise en production : un serveur, Caddy, sauvegardes chiffrées testées

**Contexte.** L'étape 6 met la V1 en ligne : nom de domaine, HTTPS, sauvegardes quotidiennes avec restauration testée (cahier 6.2 et 6.3, ARCHITECTURE §6). Il fallait choisir où et comment héberger, comment protéger le serveur, comment sauvegarder sans que les sauvegardes deviennent elles-mêmes une fuite, et comment prouver qu'elles se restaurent. Contrainte : une petite équipe, sans administrateur système à plein temps.

**Décision.**
1. **Un seul serveur (VPS) avec Docker Compose**, fichier `docker-compose.prod.yml` à part : mêmes images que le développement (Dockerfiles à deux cibles `dev` / `prod`), mais code copié dans l'image, sans rechargement à chaud, Next.js en mode `standalone`, API à 2 processus. Pas de Kubernetes ni de plateforme managée : la charge de la V1 tient largement sur une machine, et Compose est déjà connu de l'équipe.
2. **Caddy comme reverse proxy** plutôt que Nginx : certificat Let's Encrypt obtenu et renouvelé tout seul, redirection HTTP → HTTPS, HTTP/2 et HTTP/3, configuration de 50 lignes. Il ajoute les en-têtes de sécurité (HSTS un an, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`) et sert les photos directement depuis le volume, en lecture seule.
3. **Seul Caddy est exposé.** L'API n'est pas publiée : le navigateur ne lui parle que par Next.js (Server Actions, Route Handlers). Deux réseaux Docker : `public` (Caddy ↔ Next.js) et `interne` (Next.js ↔ API ↔ base ↔ Redis, `internal: true`, sans accès à Internet). Les photos sont demandées au même domaine (`NEXT_PUBLIC_API_URL` vide).
4. **Aucun secret par défaut en production** : `${VAR:?message}` fait refuser le démarrage si `POSTGRES_PASSWORD`, `JWT_CLE`, `DOMAINE`… manquent, en disant quoi faire. L'API refuse toujours la clé de développement et les NINEA / RCCM d'exemple ; les données de démonstration sont refusées.
5. **Sauvegarde quotidienne, complète et chiffrée** (service `sauvegarde`) : `pg_dump` + photos + pièces justificatives + manifeste (version du schéma, lignes par table, nombre de fichiers) + empreintes SHA-256, chiffrés avec **age** et une clé **publique**. La clé privée ne va jamais sur le serveur : une archive volée, ou sa copie chez un fournisseur, est illisible. Rotation 14 jours / 12 mois. Fichiers en `600` (umask 077).
6. **Copie hors du serveur avec rclone `copy`** (jamais `sync`) vers un stockage compatible S3 d'un autre fournisseur : effacer les archives du serveur n'efface pas la copie. Facultative techniquement, mais signalée chaque nuit tant qu'elle manque.
7. **La restauration est testée, pas supposée** : `tester_restauration.sh` restaure dans une base temporaire et compare au manifeste ; un test **chaque trimestre**, noté dans DEPLOIEMENT.md §10. Une mauvaise clé ou une archive abîmée font échouer le test. La restauration réelle (`restaurer.sh`) refuse de démarrer si la base est encore utilisée et demande de taper `RESTAURER`.
8. **Build sans API** : avec `cacheComponents`, Next.js pré-calculait le catalogue pendant `next build`, impossible dans une image Docker. Les lectures du catalogue attendent une vraie visite pendant la build (`connection()`), et le cadre du site (menu, pied de page, accueil) survit à une API lente ou en panne au lieu de planter.
9. **Intégration continue** (GitHub Actions) : ruff + pytest sur un vrai PostgreSQL, lint + types + build du frontend, construction des trois images, validation du Caddyfile et du compose, shellcheck. On ne déploie que ce qui est vert.
10. **Surveillance simple** : contrôles de santé Docker (la sauvegarde passe au rouge sans réussite depuis 26 h), journaux plafonnés à 3 × 10 Mo par service, sonde de disponibilité extérieure.

**Conséquences.**
- + Mise en ligne reproductible en une demi-journée, guide pas à pas (DEPLOIEMENT.md), vérifiée de bout en bout sur une copie locale, destruction complète et restauration comprises.
- + Surface d'attaque réduite à deux ports ; base, Redis et API inaccessibles depuis Internet.
- + Les sauvegardes ne créent pas de nouvelle fuite (chiffrées, clé privée hors ligne).
- − Un seul serveur : s'il tombe, le site est indisponible le temps de restaurer sur un autre (quelques heures au pire). Acceptable pour la V1.
- − Perte possible de la journée en cours (sauvegarde nocturne). Une sauvegarde continue (archivage des journaux PostgreSQL) viendra si le volume le justifie.
- − La clé privée age est un point unique : perdue, les sauvegardes sont perdues. D'où deux exemplaires hors ligne et le test trimestriel, qui prouve qu'on l'a toujours.
- − Le déploiement reste manuel (`git pull` + `up -d --build`) : le déploiement automatique viendra quand l'équipe le voudra.

## D-028 — Parcours d'achat : mobile d'abord, tri, barre d'achat, étapes

**Contexte.** Le fondateur demande une boutique « plus professionnelle et plus facile à utiliser pour les clients ». Un audit des 15 pages, au téléphone (390 et 360 px) et à l'ordinateur (captures « avant » dans `docs/assets/parcours-achat/`), relève six freins, du plus coûteux au moins coûteux :
1. un en-tête de trois lignes sur téléphone (logo, puis Boutique / Contact / compte / panier, puis recherche) ;
2. un seul produit par ligne sur téléphone : 11 produits = 17 000 px à faire défiler ;
3. ni tri ni filtre « en stock » ;
4. une fiche produit dont le prix et le bouton sont sous la photo, hors de l'écran ;
5. un panier qui demande « choisir la quantité, puis Mettre à jour » ;
6. une commande sans repère (« où en suis-je ? combien reste-t-il ? »).

La plupart des clients achètent depuis un téléphone : on corrige d'abord pour lui.

**Décision.**
1. **En-tête compact** : sur téléphone, logo + compte + panier sur une ligne, recherche pleine largeur dessous ; « Contact » passe dans la barre des rayons.
2. **Deux produits par ligne dès 360 px** (`grid-cols-2`), cartes resserrées : visuel 4:3, nom en 14 px, prix scindé « montant en gras + FCFA en petit » (`formatMontant`), disponibilité compacte. Les squelettes de chargement prennent la même grille, pour que rien ne saute.
3. **Tri et filtre côté API**, pas dans le navigateur : `GET /api/produits?tri=prix_asc&disponible=true`.
   - `tri` vaut `recents` (défaut), `prix_asc`, `prix_desc` ou `nom` (type `Literal` : toute autre valeur donne 422).
   - Le prix trié est le **TTC** (`prix_vente_ht × (1 + taux_tva / 100)`), celui que voit le client : les taux diffèrent selon les rayons.
   - `Produit.id` départage les égalités, sinon la pagination serait instable.
   - Dans la boutique, c'est un formulaire GET (`next/form`) envoyé dès qu'une valeur change : le choix vit dans l'URL (partageable, bouton Retour), et un bouton « Appliquer » le remplace sans JavaScript.
4. **Fiche produit** : photo en 4:3 sur téléphone, et une **barre d'achat fixée en bas** (nom, prix, « Ajouter »), visible tant que l'encadré d'achat n'est pas à moitié à l'écran (`IntersectionObserver`), jamais en même temps que lui. Le `body` gagne une marge basse pour que la barre ne cache pas le pied de page. Une section **« Dans le rayon … »** propose 4 autres produits en stock du même rayon (le rayon plutôt que la sous-catégorie, souvent réduite à un produit). Si l'API ne répond pas, la section disparaît sans casser la fiche.
5. **Panier** : sélecteur « − 2 + » sans bouton « Mettre à jour ». Les deux boutons sont des `submit` qui portent `name="quantite"` et une valeur différente, et le navigateur n'envoie que celle du bouton cliqué : cela marche sans JavaScript. À 1, le « − » devient une corbeille. Récapitulatif collant (`lg:sticky`) sur ordinateur.
6. **Étapes d'achat** (`EtapesAchat`) sur le panier, la commande et la confirmation : Panier → Coordonnées et livraison → Confirmation. Les étapes franchies sont des liens ; sur téléphone, seul le libellé de l'étape en cours est écrit. Sur la page commande au téléphone, un résumé repliable (`<details>`) rappelle articles et montant au-dessus du formulaire.

**Conséquences.**
- + Le catalogue se parcourt deux fois plus vite au téléphone ; le prix et « Ajouter » sont visibles dès l'arrivée sur une fiche.
- + Tri et filtre justes quel que soit le nombre de produits (fait par PostgreSQL, sur tout le catalogue, pas seulement la page affichée).
- + Tout fonctionne sans JavaScript (formulaires HTML) ; JavaScript ne fait qu'améliorer (envoi automatique, barre glissante).
- − Le tri par prix calcule une expression : pas d'index utilisable. C'est négligeable à quelques centaines de produits ; une colonne calculée indexée viendra si le catalogue grossit beaucoup.
- − La barre d'achat ajoute 1 produit à la fois. Pour une quantité précise, le client utilise l'encadré complet ou le panier.

---

## D-029 — Mesure d'audience maison, sans cookie ni donnée personnelle

**Contexte.** Le fondateur veut « plus d'informations dans le back-office, plus d'analyse du trafic ». Le tableau financier (D-025) dit ce qui a été vendu. Il ne dit pas d'où viennent les visiteurs, ce qu'ils regardent ni à quelle étape ils abandonnent. Trois options :
1. un outil tiers comme Google Analytics : gratuit et riche, mais il dépose des cookies, envoie l'adresse IP et le parcours de chaque client à un tiers, demande un bandeau de consentement (loi sénégalaise 2008-12 sur les données personnelles, RGPD pour les visiteurs européens), et les bloqueurs de publicité le coupent ;
2. un outil libre hébergé chez nous, comme Plausible ou Umami : propre, mais c'est un service de plus à installer, sauvegarder et mettre à jour sur un serveur unique (D-027) ;
3. une mesure maison dans le monolithe, limitée à ce dont la boutique a besoin.

**Décision.** Option 3 : un module `audience` (table `visites`) et une page « Audience du site », visible par l'administrateur et le gestionnaire.

1. **Ce qu'on enregistre** : un événement par page vue (`vue`), par ajout au panier (`ajout_panier`) et par commande passée (`commande`). Pour chacun : le chemin, un type de page, le produit, la recherche et son nombre de résultats, la source, le **domaine** du site d'origine (jamais l'adresse complète), la campagne `utm_campaign`, le type d'appareil.
2. **Aucune donnée personnelle, aucun cookie.**
   - L'adresse IP n'est jamais écrite.
   - Pour compter les visites, on calcule une empreinte `sha256(sel du jour | IP | navigateur)` tronquée à 16 caractères.
   - Le sel est tiré au hasard (`secrets.token_hex`), gardé dans Redis 48 heures, puis oublié. Le lendemain, la même personne a une autre empreinte, et personne, pas même nous, ne peut relier deux jours ni retrouver l'IP.
   - Une **visite** est donc un couple (jour à Dakar, empreinte).
   - Pas de cookie, donc pas de bandeau de consentement.
3. **Collecte dans le navigateur.** Un petit composant client du layout boutique envoie `navigator.sendBeacon('/mesure')` à chaque changement de page : chemin, domaine d'origine, largeur d'écran. Le Route Handler Next `/mesure` vérifie l'origine, limite la taille, et relaie vers `POST /api/mesure` en ajoutant l'IP et le navigateur. L'API répond toujours 204 : une mesure ratée ne doit jamais gêner un achat.
4. **Ajout au panier et commande** : ces événements sont envoyés côté serveur par les server actions, après la réponse au client (`after()` de `next/server`). Ils sont comptés même sans JavaScript.
5. **Ce qui est écarté** :
   - les robots (expression régulière sur le navigateur : moteurs, aperçus WhatsApp, `curl`, navigateurs sans interface) ;
   - l'équipe connectée au back-office (rôle lu dans le jeton) ;
   - le jeton de suivi de commande : `/suivi/<jeton>` est réduit à `/suivi`, sinon la table contiendrait des liens donnant accès à une commande.
6. **Source** : `campagne` si un `utm_source` est présent, sinon elle est déduite du domaine d'origine (`moteur`, `reseau_social`, `site`), ou `direct` s'il n'y en a pas. La source d'une visite est la première de la journée qui n'est pas interne.
7. **Conservation : 13 mois**, de quoi comparer un mois à celui de l'année précédente. `purger.sh` supprime le reste chaque nuit, après la sauvegarde.
8. **Tableau de bord** :
   - visites, pages vues, pages par visite, taux d'ajout au panier, taux de conversion, taux de rebond, chacun comparé à la période précédente ;
   - courbe quotidienne, entonnoir visite → fiche produit → panier → page commande → commande ;
   - sources et sites d'origine, appareils, heures de visite ;
   - produits (vues, ajouts au panier, avec un signal « beaucoup vu, peu ajouté ») ;
   - recherches, dont celles **sans résultat** : ce que les clients cherchent et que la boutique n'a pas, ou nomme autrement.
   - Les calculs se font en SQL : des CTE avec `bool_or`, `count(*) FILTER` et `array_agg`, et `generate_series` pour les jours vides.
9. **Index BRIN** sur `cree_le` : la table ne reçoit que des ajouts, dans l'ordre du temps. Un BRIN résume chaque bloc de pages par son minimum et son maximum ; il pèse quelques kilo-octets là où un B-tree pèserait des mégaoctets.
10. **Données de démonstration** : `python -m app.modules.audience.donnees_demo` simule 60 jours de trafic en développement (refusé en production) ; `--effacer` les retire.

**Conséquences.**
- + Le fondateur voit d'où viennent les clients, ce qu'ils regardent, où ils abandonnent et ce qu'ils cherchent sans le trouver. Tout reste sur notre serveur, et rien n'est à déclarer ni à faire consentir.
- + Rien à installer : une table, un module, une page. Les mesures entrent dans les sauvegardes existantes.
- + Les ajouts au panier et les commandes sont comptés même quand un bloqueur coupe la balise.
- − Une visite n'est pas une personne : un client qui revient trois jours compte trois visites, et deux personnes derrière la même box avec le même navigateur n'en font qu'une. Les « visiteurs uniques sur le mois » sont impossibles par construction : c'est le prix de l'anonymat.
- − Si Redis est arrêté, chaque processus de l'API tire son propre sel : une visite peut être comptée deux fois ce jour-là.
- − `/mesure` est public : quelqu'un peut gonfler les chiffres. La limite de 600 envois par heure et par adresse, et la vérification de l'origine, rendent l'exercice laborieux sans l'empêcher. Ce sont des statistiques, pas de la comptabilité : les chiffres de vente restent ceux des commandes.
- − Les visiteurs sans JavaScript ne sont pas comptés dans les pages vues (leurs achats, si).

---

## D-030 — Recherche tolérante : écriture et fautes de frappe (pg_trgm), tri par pertinence

**Contexte.** Le tableau « Recherches sans résultat » de l'audience (D-029) a montré, dès le premier essai, qu'une recherche « wifi » ne trouvait rien alors que le catalogue contient « Routeur Wi-Fi 6 ». La recherche plein texte (D-017, migration 0001) découpe « Wi-Fi » en `wi-f`, `wi` et `fi` : « wifi » ne correspond à aucun de ces mots. Même chose pour « tplink » face à « TP-Link », et elle ne pardonne aucune faute de frappe (« imprimente »). Chaque recherche ratée est un client qui peut partir.

Options :
1. ajouter des synonymes à la main (« wifi = wi-fi ») : il faut prévoir chaque cas, et les fautes de frappe restent sans solution ;
2. un moteur de recherche à part (Meilisearch, Elasticsearch) : excellent, mais c'est un service de plus sur un serveur unique (D-027) ;
3. l'extension **pg_trgm** de PostgreSQL, livrée avec lui : elle compare des textes par **trigrammes** (suites de 3 caractères) et sait indexer `LIKE '%…%'`, les expressions régulières et la ressemblance de mots.

**Décision.** Option 3, en **deux niveaux**.

1. **Niveau 1, exact, toujours appliqué.** Un produit correspond si l'une de ces règles est vraie :
   - le plein texte en français, comme avant (« routeurs » trouve « routeur », « cable » trouve « Câble ») ;
   - **chaque mot** cherché, écrit sans tirets ni espaces, est dans le nom, la marque ou la référence compactés (« tplink » dans `…tplink…`), **ou** est un mot entier de la description (« wifi » dans `… connexion wifi …`) ;
   - la recherche entière compactée est dans le nom compacté : « wi fi » devient `wifi`, « res-0001 » devient `res0001`.
2. **Niveau 2, approché, seulement si le niveau 1 ne trouve rien** : chaque mot de 4 lettres ou plus doit **ressembler** à un mot du produit (similarité ≥ 0,55, opérateur `<%`), et les mots plus courts restent exigés tels quels.
   - Le seuil a été choisi sur le catalogue réel : à 0,5, « cable » trouvait l'ordinateur portable et « sol » la souris ; à 0,55, « imprimente » (0,57) et « routeru » (0,63) passent, et ces deux erreurs disparaissent.
   - Les **références** ne sont jamais approchées : « INF-0004 » ne montre pas INF-0001.
   - Pourquoi un second niveau plutôt que tout en même temps : à une recherche juste, la tolérance n'ajouterait que du bruit (« cable » ressemble à « capable » à 0,83).
3. **Deux fonctions SQL** `normaliser()` (minuscules, sans accents, sans tirets) et `compacter()` (lettres et chiffres seuls), déclarées `IMMUTABLE` pour pouvoir être indexées. Le texte du client passe par **les mêmes fonctions** que les produits : aucun écart possible entre Python et PostgreSQL.
4. **Deux index GIN de trigrammes** : sur le nom, la marque et la référence compactés (`LIKE`), et sur le nom, la marque et la description normalisés (expression régulière `~` et `<%`). `EXPLAIN` confirme qu'ils sont utilisés.
5. **Tri « pertinence »**, par défaut dès qu'il y a une recherche :
   - d'abord les produits dont le **nom** contient la recherche ;
   - puis les correspondances plein texte (description comprise) ;
   - puis les plus ressemblantes, et enfin les plus récents.
   - Sans recherche, « pertinence » n'est pas proposée et retombe sur les nouveautés. Un tri choisi par le client (prix, nom) reste respecté.

**Conséquences.**
- + « wifi », « Wi-Fi », « wi fi » et « WIFI » donnent les mêmes résultats ; « imprimente », « routeru » et « ondulleur » trouvent leur produit ; une référence se cherche avec ou sans tiret.
- + Ce que la boutique n'a pas reste introuvable (« tracteur », « imprimante 3d ») : pas de résultats au hasard. Le tableau des recherches sans résultat garde donc tout son sens.
- + Rien à installer : pg_trgm fait partie de PostgreSQL.
- − Une recherche sans résultat exact coûte deux requêtes de comptage au lieu d'une : négligeable à cette échelle.
- + Quand le niveau 2 a servi, l'API le signale (`approchee: true` dans la réponse de `/api/produits`) et la boutique l'annonce : « 1 produit proche », puis « Aucun produit ne correspond exactement à « imprimente ». Voici les plus proches ». Sans cela, le client croirait à une erreur du site.
- − Les mesures d'audience déjà enregistrées gardent le nombre de résultats **de leur époque** : une recherche « wifi » d'hier reste « sans résultat » dans l'historique, c'est voulu (c'est ce que le client a vu).

---

## D-031 — Politique de sécurité du contenu (CSP) sans nonce, compatible avec le prérendu partiel

**Contexte.** L'audit de sécurité avant la mise en ligne (2026-12-20) a montré que les dépendances étaient saines (`npm audit`, `pip-audit` : 0 faille connue) et que HTTPS, HSTS et les cookies étaient bien réglés. Il manquait en revanche une **politique de sécurité du contenu** (CSP) : la liste, envoyée dans un en-tête HTTP, de ce que le navigateur a le droit de charger et d'exécuter. Sans elle, un script injecté dans une page s'exécuterait sans limite : il pourrait charger un programme depuis un autre site, envoyer les données de la page ailleurs, détourner les liens avec une balise `<base>`.

La CSP la plus stricte repose sur un **nonce** : un jeton aléatoire, différent à chaque requête, que seuls les scripts légitimes portent. La documentation de Next.js 16 est claire : un nonce exige que **toutes** les pages soient rendues à chaque requête, et il est **incompatible avec le prérendu partiel**. Or le site l'utilise (`cacheComponents`) : l'enveloppe statique des pages est produite au build, avant toute requête, donc sans nonce. Ses scripts seraient bloqués et le site ne fonctionnerait plus. L'autre piste, l'intégrité des sous-ressources (SRI), est encore expérimentale et ne couvre pas les scripts en ligne que Next.js écrit dans chaque page.

**Décision.** Une CSP **sans nonce**, envoyée par Next.js (`next.config.ts`, donc active aussi en développement, où les erreurs se voient tout de suite) :

```
default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';
img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none';
base-uri 'self'; form-action 'self'; frame-ancestors 'none'; frame-src 'none';
worker-src 'self'; manifest-src 'self'; report-uri /csp-rapport; report-to csp;
upgrade-insecure-requests
```

1. **`script-src` garde `'unsafe-inline'`**, c'est le prix du prérendu partiel. Tout le reste est verrouillé :
   - aucun script, image ou connexion vers un autre domaine ;
   - pas de `<base>` détournée ;
   - formulaires vers le site seulement ;
   - le site ne peut pas être affiché dans un cadre ;
   - pas de plugin.
   Même si une injection passait, elle ne pourrait ni charger un programme d'ailleurs ni envoyer les données à un autre site.
2. **La défense principale contre l'injection de script reste l'échappement de React.** Elle est verrouillée par la règle ESLint **`react/no-danger`** : `dangerouslySetInnerHTML` est interdit partout, et l'intégration continue échoue s'il apparaît.
3. **Photos servies par Caddy** : leur propre CSP, `default-src 'none'; img-src 'self'; sandbox`. Si un fichier déguisé passait le contrôle d'envoi (format lu dans les premiers octets), il ne pourrait rien exécuter.
4. **Rapports de violation** : le navigateur signale chaque blocage à `/csp-rapport`, un Route Handler qui écrit une ligne dans le journal (`CSP bloquée : …`). Il accepte les deux formats (ancien `report-uri`, nouveau `report-to`), limite la taille à 8 ko et ne stocke rien.
5. En développement seulement : `'unsafe-eval'` (rechargement à chaud de React), l'origine de l'API dans `img-src` (les photos viennent de `http://localhost:8000`), pas de `upgrade-insecure-requests`.

**Vérifié :**
- en développement **et** avec la build de production : boutique, recherche, fiche avec photo, ajout au panier, panier, commande, connexion et 9 pages du back-office, avec **0 violation** ;
- injection simulée : un script de `https://pirate.example` est **bloqué**, un `fetch` vers ce domaine est **bloqué**, une balise `<base>` vers ce domaine est **ignorée** ;
- `/csp-rapport` lit les deux formats, ignore un corps invalide et refuse plus de 8 ko (413).

**Conséquences.**
- + Une injection de script, si elle arrivait, ne pourrait ni charger un programme d'ailleurs ni envoyer de données ailleurs.
- + Le prérendu partiel et le cache sont conservés : aucune perte de vitesse.
- + On saura en production si la CSP bloque quelque chose de légitime (journal du frontend).
- − `'unsafe-inline'` laisse passer un script **en ligne** injecté. Cela suppose qu'une injection ait réussi malgré React, ce que `react/no-danger` rend très improbable. À revoir quand Next.js permettra les nonces avec le prérendu partiel, ou quand SRI ne sera plus expérimental.
- − Ajouter un service extérieur (paiement en ligne, carte, statistiques tierces) demandera d'ajouter son domaine à la politique : c'est voulu, chaque ouverture doit être une décision.

---

## D-032 — Sessions révocables : table des sessions, rotation du jeton de renouvellement et détection de réutilisation

**Contexte.** Depuis l'étape 1 (D-016), un jeton JWT restait valable jusqu'à son expiration, quoi qu'il arrive. « Se déconnecter » effaçait les cookies du navigateur, mais un jeton **copié** ailleurs (vol de cookie, poste partagé, sauvegarde d'un navigateur) continuait de fonctionner : 15 minutes pour le jeton d'accès, **7 jours** pour le jeton de renouvellement, qui en fabriquait d'autres. Le guide de sécurité le listait parmi les limites connues. Il fallait aussi pouvoir dire « mon téléphone a été volé : fermez tout ».

**Options étudiées.**
1. *Liste noire dans Redis* (les jetons révoqués jusqu'à leur expiration). Simple, mais ne permet pas de lister les sessions d'un compte ni de « tout fermer » ; et Redis n'est pas sauvegardé.
2. *Table des sessions dans PostgreSQL* : chaque connexion est une ligne, les jetons portent son identifiant. **Retenue** : une requête par clé primaire est rapide, la session est sauvegardée avec le reste, et on peut tout révoquer d'un coup.

**Décision.**
1. **Table `sessions_connexion`** (migration `0008`). Chaque jeton porte `sid`, l'identifiant de sa session. `utilisateur_courant` vérifie à chaque requête que la session existe, n'est pas révoquée, n'a pas expiré et appartient bien au compte du jeton. Un jeton sans `sid` (émis avant D-032) est refusé : tout le monde se reconnecte une fois.
2. **Rotation.** Le jeton de renouvellement porte aussi `jti`, son identifiant unique. La session ne retient que le `jti` **courant**. Chaque renouvellement en crée un nouveau, et l'ancien devient inutilisable : un jeton de renouvellement ne sert qu'**une** fois.
3. **Détection de réutilisation.** Si un ancien jeton revient, deux personnes détiennent la même session : le propriétaire et un voleur. On ne sait pas qui est qui, donc on révoque **toute la session** (motif `reutilisation`) et on écrit `session.reutilisation` au journal d'audit. Seul le vrai propriétaire connaît le mot de passe pour revenir.
4. **Délai de grâce de 60 secondes.** Deux pages ouvertes en même temps peuvent renouveler avec le même jeton, à quelques millisecondes d'écart. Ce n'est pas un vol.
   - La ligne est verrouillée (`SELECT … FOR UPDATE`) : les deux renouvellements passent l'un après l'autre.
   - Le second présente le jeton **précédent** : pendant 60 s, il reçoit les jetons **courants** au lieu de déclencher l'alarme.
   - Ce sont exactement les mêmes jetons, parce que le jeton de renouvellement est reconstruit depuis la session (`jti`, dates). La signature HS256 est **déterministe** : même contenu, même jeton.
5. **Durée.** Fenêtre glissante de 7 jours après le dernier renouvellement, avec un plafond de 30 jours après la connexion (`jwt_duree_session_max_jours`). Au-delà, on se reconnecte, même en visitant le site tous les jours.
6. **Fermer une session.**
   - `POST /api/auth/deconnexion` : le jeton de renouvellement suffit, inutile d'avoir encore un jeton d'accès valable. La réponse est toujours 204.
   - `POST /api/auth/deconnexion-partout` : bouton « Déconnecter tous mes appareils » dans *Mon compte*, « Déconnecter partout » dans le back-office. L'action est journalisée.
   - Désactiver un compte révoque aussi ses sessions (motif `desactivation`) : une réactivation ne les ressuscite pas.
7. **Côté Next.js, un seul endroit renouvelle : `src/proxy.ts`.**
   - Le proxy passe maintenant avant **toutes** les pages, Server Actions et Route Handlers, sauf fichiers, préchargements et routes de mesure.
   - `jetonAcces()` ne renouvelle plus. Avec la rotation, renouveler pendant l'affichage d'une page serait un piège : Next.js y interdit d'écrire un cookie, le navigateur garderait l'ancien jeton et le présenterait plus tard. L'API conclurait alors à un vol et fermerait la session.
8. **Purge** : `purger.sh` supprime les sessions terminées depuis plus de 30 jours. On les garde ce temps pour une enquête ; elles contiennent une adresse IP.

**Vérifié :**
- 13 nouveaux tests (209 au total) : déconnexion immédiate, autres appareils intacts, « partout », réutilisation après le délai (session révoquée, alerte au journal), renouvellements simultanés identiques, plafond de 30 jours, désactivation, jeton sans `sid`, `sid` d'un autre compte, inscription ;
- 5 renouvellements **réellement parallèles** (curl) avec le même jeton : 5 réponses identiques ;
- dans le navigateur (Playwright) :
  - jeton d'accès expiré sur la boutique puis sur le back-office : le proxy fait la rotation ;
  - après la déconnexion, le jeton d'accès copié avant répond 401 ;
  - « Déconnecter tous mes appareils » sur un ordinateur renvoie le téléphone vers la connexion ;
- aller-retour de la migration 0008 → 0007 → 0008.

**Conséquences.**
- + Se déconnecter coupe l'accès **tout de suite**, y compris pour un jeton copié.
- + Un jeton de renouvellement volé est détecté dès que le voleur **ou** le propriétaire s'en sert après l'autre.
- + Un téléphone perdu se règle en un clic.
- − Une requête SQL de plus par appel authentifié : une lecture par clé primaire, de l'ordre de la milliseconde.
- − Si la réponse d'un renouvellement se perd (coupure réseau) et que le navigateur réessaie plus de 60 s après, la session est fermée : il faut se reconnecter. C'est rare, et c'est le prix de la détection.
- − Tous les comptes doivent se reconnecter une fois au déploiement (jetons sans `sid`).

---

## D-033 — Connexion renforcée : échecs par compte, mots de passe faibles refusés, journal de sécurité

**Contexte.** L'audit (intermède 7) a relevé trois faiblesses :
- le limiteur de connexion ne compte que **par adresse IP** (10 essais par quart d'heure). Un réseau de machines piratées, avec une adresse chacune, peut essayer des milliers de mots de passe sur le compte de l'administrateur sans jamais atteindre la limite ;
- la seule règle sur le mot de passe est sa longueur : « 123456789012 », « azertyuiop12 » ou « Mamadou2026!! » étaient acceptés ;
- les connexions refusées ne laissaient **aucune trace** visible : personne ne pouvait savoir qu'un compte était attaqué.

**Décision.**
1. **5 échecs par compte en 15 minutes**, toutes adresses IP confondues (`CompteurEchecs`, dans `core/limiteur.py`), en plus des 10 essais par IP.
   - On compte par e-mail **visé**, qu'il existe ou non : la réponse (429) est la même dans les deux cas, elle ne révèle pas qui a un compte.
   - Un compte bloqué est refusé **avant** la vérification du mot de passe : même le bon mot de passe reçoit 429, l'attaquant ne peut pas le reconnaître.
   - Seuls les échecs comptent, et une connexion réussie remet le compteur à zéro.
   - La clé Redis contient une empreinte SHA-256 de l'e-mail, pas l'e-mail.
2. **Mots de passe faibles refusés** (`auth/mots_de_passe.py`), à la création d'un compte de l'équipe comme à l'inscription d'un client :
   - présents dans les listes publiques de fuites (SecLists, licence MIT : entrées de 12 caractères et plus du « top 100 000 », mots de 4 lettres et plus du « top 10 000 »), complétées de prénoms, villes et expressions courants au Sénégal et en France : 9 566 entrées, 80 ko ;
   - un mot courant suivi seulement de chiffres ou de symboles (« Soleil2026!! ») ;
   - contenant le nom, la partie locale de l'e-mail (4 caractères et plus) ou le nom du site ;
   - suites de clavier ou d'alphabet, répétitions (3 caractères différents ou moins).
   On n'impose **pas** de majuscule, chiffre et symbole : ces règles poussent vers « Motdepasse1! ». On conseille une phrase de passe (recommandations de l'ANSSI et du NIST SP 800-63B). La vérification est un validateur de **modèle** Pydantic, qui voit à la fois le mot de passe, le nom et l'e-mail ; le formulaire d'inscription affiche le message sous le champ.
3. **Journal de sécurité** dans le journal d'audit (ajout seul), visible dans une page **Sécurité** du back-office (administrateur seulement) :
   - `connexion.echec` avec son motif (`compte_inconnu`, `mot_de_passe`, `compte_desactive`) et l'adresse IP. Pour un compte inconnu, l'e-mail tapé n'est **pas** gardé : souvent la faute de frappe d'un vrai client ;
   - `connexion.blocage`, une seule fois par fenêtre (pas une ligne par essai bloqué) ;
   - `connexion.reussie` pour l'**équipe** seulement : les connexions des clients n'apprendraient rien et rempliraient le journal de leurs adresses IP ;
   - les alertes de session de D-032, les créations et modifications de comptes.
   La page montre quatre compteurs (refus et blocages sur 24 h, jetons réutilisés sur 7 jours, sessions ouvertes), un filtre (tout, connexions refusées, alertes), le tableau paginé et « Que faire en cas d'alerte ? ».

**Vérifié :**
- 28 nouveaux tests (237 au total) :
  - blocage au 6ᵉ essai même avec le bon mot de passe ;
  - même comportement pour un compte inconnu, sans e-mail gardé ;
  - remise à zéro après une réussite ;
  - motifs ; réussites notées pour l'équipe seulement ;
  - 9 mots de passe faibles refusés, 3 phrases de passe acceptées ;
  - page réservée à l'administrateur, filtre inconnu refusé (422) ;
  - compteur sans Redis : il ne bloque jamais ;
- avec `curl` sur l'API réelle : 5 × 401 puis 429 ;
- dans le navigateur (Playwright) : message sous le champ à l'inscription avec « Soleil2026!! » ; page Sécurité avec les bons compteurs (7 refus, 1 blocage), filtre « Alertes », pas de débordement sur téléphone.

**Conséquences.**
- + Une attaque répartie sur des milliers d'adresses est freinée à 5 essais par quart d'heure et par compte, soit 480 par jour au lieu de millions.
- + Les mots de passe que les attaquants essaient en premier sont refusés dès la création.
- + L'administrateur **voit** les attaques et sait quoi faire.
- − Un attaquant peut **bloquer volontairement** un compte en tapant 5 faux mots de passe toutes les 15 minutes (déni de service ciblé). Le blocage reste court et visible dans le journal. La double authentification (D-034) permettra plus tard de relâcher cette limite pour les comptes protégés.
- − Le journal grandit avec les attaques (une ligne par échec). Le limiteur par IP en borne le rythme ; à surveiller.
- − Les comptes existants ne sont pas vérifiés rétroactivement : la règle s'applique aux nouveaux mots de passe.

## D-034 — Double authentification (TOTP) pour l'équipe

**Contexte.** Après D-031 à D-033, un mot de passe volé (faux e-mail, réutilisation sur un site piraté, logiciel espion) reste suffisant pour entrer dans le back-office et voir les clients, les factures et les finances. Les limites de D-033 freinent la devinette, pas le vol. Il faut un **second facteur** : quelque chose que l'on *possède* en plus de ce que l'on *sait*.

**Options étudiées.**
- **Code par SMS** : rejeté. Il faut un fournisseur payant, les SMS arrivent mal ou en retard, et l'échange de carte SIM (fraude courante) les détourne.
- **Code par e-mail** : rejeté. Le site n'envoie pas encore d'e-mails, et la boîte mail est souvent protégée par… le même mot de passe.
- **Clés matérielles / passkeys (WebAuthn)** : la meilleure protection (résistante à l'hameçonnage), mais il faut acheter des clés ou des appareils récents, et le code est bien plus complexe. À reconsidérer plus tard.
- **TOTP (RFC 6238)** : retenu. Gratuit, fonctionne hors ligne avec Google Authenticator, Microsoft Authenticator, 2FAS ou Aegis, standard depuis 2011.

**Décision.**
1. **Pour qui.** Les comptes de l'équipe (administrateur, gestionnaire, comptable), qui peuvent l'activer depuis la nouvelle page **Mon compte**. Facultative, mais rappelée en rouge (« Protéger mon compte ») dans l'en-tête tant qu'elle est désactivée. Les clients n'y ont pas accès (403) : leur compte contient peu de données sensibles.
2. **TOTP écrit à la main** (`auth/totp.py`, une cinquantaine de lignes avec `hmac`, `struct`, `base64`, `secrets`), plutôt qu'avec `pyotp` : l'algorithme est court, et le comprendre est le but pédagogique. Il est vérifié par les vecteurs de test officiels de la RFC 6238.
   - Secret de 160 bits, pas de 30 secondes, 6 chiffres, SHA-1 (le seul réglage que toutes les applications comprennent).
   - Tolérance de **±1 pas** (±30 s) pour l'horloge du téléphone.
   - **Anti-rejeu** : le dernier pas accepté est enregistré (`totp_dernier_pas`) ; un code déjà utilisé, ou plus ancien, est refusé, même pendant ses 30 secondes de validité.
3. **Secret chiffré en base** (Fernet : AES-128 + HMAC), avec une clé **dérivée** de `JWT_CLE` par HKDF (`info = "em2d:totp:v1"`). Une copie volée de la base ne suffit pas pour générer les codes. Pas de nouvelle variable d'environnement à gérer, et la dérivation empêche d'utiliser la même clé pour deux usages différents.
4. **Activation en 3 étapes** : installer l'application, scanner le QR code (généré par `segno`, en SVG, affiché comme image `data:` : la CSP de D-031 l'autorise déjà et aucun HTML n'est injecté), confirmer avec un premier code. Tant que le code n'est pas confirmé, rien ne change pour la connexion.
5. **10 codes de secours** (`XXXXX-XXXXX`, alphabet sans 0/O ni 1/I/L), montrés **une seule fois** et stockés en empreinte SHA-256 (table `codes_secours`). Chacun sert une fois. On peut en régénérer (avec un code de l'application), ce qui annule les anciens.
6. **Connexion en deux étapes.**
   - Mot de passe correct → l'API ne donne pas de session mais un **jeton d'étape** (JWT signé, 5 minutes, type `etape_double_auth`), qu'aucune autre route n'accepte.
   - Le frontend le garde dans un cookie `httpOnly` et affiche la page **Code de vérification**, qui accepte le code à 6 chiffres ou un code de secours dans le même champ.
   - **5 codes faux par compte en 15 minutes**, comme les mots de passe (`CompteurEchecs`, clé `double-auth:<id>`), motif `code_double_auth` dans le journal. La connexion réussie n'est journalisée qu'après le code.
7. **Activer ferme les autres sessions** (motif `double_auth`) : si quelqu'un était déjà entré avec le mot de passe volé, il est mis dehors.
8. **Désactiver** demande le mot de passe **et** un code : une session laissée ouverte sur un poste ne suffit pas.
9. **Téléphone et codes perdus** : l'administrateur **réinitialise** depuis la page Utilisateurs (pas pour lui-même : 400). Les sessions de la personne sont fermées, l'action est journalisée comme **alerte** ; elle se reconnecte avec son seul mot de passe et réactive. Pour l'administrateur lui-même (s'il est seul), une commande lancée **sur le serveur** fait la même chose : `python -m app.modules.auth.reinitialiser_double_auth <e-mail>`. L'accès au serveur sert alors de preuve d'identité.
10. **Verrou de ligne** (`SELECT … FOR UPDATE OF utilisateurs`) pendant chaque vérification : deux requêtes simultanées avec le même code ne peuvent pas passer toutes les deux. `OF utilisateurs` est nécessaire car le rôle est chargé par une jointure externe, que PostgreSQL refuse de verrouiller.

**Vérifié :**
- 26 nouveaux tests (263 au total) :
  - les 5 vecteurs de la RFC 6238, la tolérance d'horloge, le rejeu, les codes mal formés, le chiffrement et le QR code ;
  - l'activation, la fermeture des autres sessions, le refus pour les clients ;
  - la connexion en deux étapes, le rejeu refusé, le code de secours à usage unique ;
  - 5 codes faux → 429, jeton d'étape invalide → 401 ;
  - la désactivation, la régénération des codes, la réinitialisation par l'administrateur, son refus sur soi-même, et la commande du serveur ;
- migration 0009 aller-retour (0009 → 0008 → 0009) ;
- `pip-audit` : la première version choisie, `cryptography` 46.0.7, avait **7 failles connues** (certificats X.509, PKCS#7, OpenSSL embarqué : aucune dans Fernet ni HKDF). Passage à 51.0.1, puis 0 faille. C'est pour cela qu'on relance l'audit à chaque nouvelle dépendance ;
- build de production : `/admin/compte` en prérendu partiel, `/admin/connexion/code` statique ; parcours complet rejoué sur la build ;
- dans le navigateur (Playwright), avec un téléphone simulé qui calcule les codes en JavaScript : activation, mauvais code, codes de secours, reconnexion avec code, connexion par code de secours, réinitialisation par l'administrateur (session fermée), connexion à nouveau en une étape, journal ; pas de débordement sur téléphone.

**Conséquences.**
- + Un mot de passe volé ne suffit plus pour les comptes protégés.
- + Aucun service payant, aucune donnée personnelle (numéro de téléphone) à conserver.
- + Toutes les actions (activation, code de secours utilisé, réinitialisation) apparaissent dans la page Sécurité.
- − **Changer `JWT_CLE` rend les secrets illisibles** : tous les comptes protégés devront être réinitialisés, par l'administrateur ou par la commande du serveur. Le guide de sécurité le signale.
- − Le TOTP ne protège pas de l'**hameçonnage en temps réel** (un faux site qui relaie aussitôt le mot de passe et le code). Seules les passkeys le font.
- − Facultative : un membre de l'équipe peut ne jamais l'activer. Le rappel dans l'en-tête et la colonne de la page Utilisateurs rendent ce choix visible ; la rendre obligatoire est une ligne à ajouter plus tard.
- − Deux dépendances de plus (`segno`, `cryptography`) : l'image du backend doit être reconstruite au déploiement.

![Activation : QR code et clé](assets/double-auth/activation.png)
![Les 10 codes de secours, montrés une seule fois](assets/double-auth/codes.png)
![Page Code de vérification](assets/double-auth/page-code.png)
![Colonne Double authentification, page Utilisateurs](assets/double-auth/utilisateurs.png)

## D-035 — Fermeture des ressources et gestion des erreurs

**Contexte.** Une application ouvre sans cesse des **ressources** qui doivent être rendues : sessions et connexions PostgreSQL, connexions Redis, fichiers envoyés, tampons mémoire, connexions HTTP entre Next.js et l'API. En Java, on les ferme dans un bloc `finally` (ou un *try-with-resources*). Une relecture complète du code, couche par couche, a trouvé :

- **un vrai bug de perte de données** : en remplaçant ou en supprimant la pièce justificative d'une dépense (`erp/finances.py`), l'ancien fichier était effacé **avant** le `commit`. Si le `commit` échouait, la base pointait vers un fichier disparu ;
- **des fichiers orphelins** : une photo écrite sur le disque restait là si la transaction était annulée ensuite ;
- **des écritures non atomiques** : un arrêt pendant `write_bytes` laissait une photo tronquée sous son nom définitif ;
- **aucun `rollback` explicite** dans `get_db` en cas d'exception, et aucune fermeture des pools PostgreSQL et Redis à l'arrêt de l'API ;
- **un arrêt brutal en développement** : `sh -c "alembic … && uvicorn …"` laissait `sh` en PID 1. Il ne transmet pas SIGTERM, Docker attendait 10 s puis tuait tout (mesuré : 10,1 s, 0 ligne « Arrêt » dans le journal) ;
- **une course dans le limiteur Redis** : `INCR` puis `EXPIRE` seulement si le compteur valait 1. Une coupure entre les deux laissait une clé **sans expiration**, donc un blocage définitif ;
- des `except Exception` qui avalaient **aussi les bugs** (un `TypeError` dans le limiteur passait pour une panne Redis), sans rien écrire au journal ;
- **aucun journal technique** : `print` nulle part, `logging` jamais configuré, et Alembic désactivait en plus les journaux existants (`fileConfig`) ;
- une exception imprévue donnait un 500 « Internal Server Error » sans moyen de retrouver la cause ;
- côté Next.js : des `fetch` **sans délai** (une API figée bloquait la page indéfiniment), des **corps de réponse jamais lus** (undici garde la connexion tant que le corps n'est ni lu ni annulé), aucun `global-error.tsx`, et des boutons « Réessayer » qui appelaient `reset()` (réaffiche le même rendu, donc la même erreur) au lieu de `retry()`.

**Options étudiées.**
- **Corriger au cas par cas, sans règle** : rejeté. Les mêmes oublis reviendraient au prochain module.
- **Un outil externe de suivi d'erreurs (Sentry…)** : utile plus tard, mais il envoie des données (adresses, chemins) à un tiers et demande un compte. La première étape est d'avoir un **journal propre et une référence** ; un tel outil pourra s'y brancher.
- **Règles écrites + modules partagés + tests** : retenu.

**Décision.**
1. **Toute ressource est fermée par la construction du langage, jamais « à la main en fin de fonction ».**
   - Python : `with` (fichiers, `BytesIO`, `pd.ExcelWriter`, `UploadFile.file`, sessions des scripts) ou `try … finally`.
   - FastAPI : la dépendance `get_db` est un générateur : `try: yield / except Exception: rollback(); raise / finally: close()`. Le `lifespan` (`cycle_de_vie` dans `main.py`) ferme le pool PostgreSQL (`engine.dispose()`) et Redis (`client_redis.close()`) dans un `finally`.
   - TypeScript : un corps de réponse est **toujours** lu (`json()`, `text()`) ou annulé (`libererCorps` → `body.cancel()`), sur chaque chemin, y compris avant un `redirect()`.
   - Shell : `trap … EXIT` (déjà présent dans les scripts de sauvegarde).
2. **Trois catégories d'erreurs, trois traitements** (`core/erreurs.py`) :
   - **métier, attendue** (« stock insuffisant ») : classe propre au module, 400/404/409 avec un message utile ; inchangé ;
   - **panne d'un service extérieur** : `OperationalError` → **503** + `Retry-After: 5` ; une violation de contrainte non prévue (`IntegrityError`) → **409** ; une ligne d'avertissement au journal ;
   - **bug** : un middleware placé **sous** CORS attrape toute autre exception → **500** avec une **référence d'incident** de 8 caractères (`{"detail": "… Référence de l'incident : 7F3A9C21", "reference": "7F3A9C21"}`). La pile d'appels complète part au journal sous la même référence, **jamais** au navigateur. Le frontend affiche la référence dans le message d'erreur.
3. **Attraper étroit, relancer sinon.** `except RedisError` (et non `Exception`) dans le limiteur et la collecte d'audience : un bug de programmation remonte jusqu'au filet de l'étape 2 au lieu d'être pris pour une panne. Les quatre `except Exception` restants sont justifiés en commentaire : sonde de santé, filet global, `get_db` et le service de commandes (ces deux-là annulent puis **relancent**).
4. **Journal technique** (`core/journalisation.py`) : `logging` configuré une fois (format horodaté, sortie standard que `docker compose logs` récupère), niveau réglable par `JOURNAL_NIVEAU` (INFO par défaut). Les pannes répétées (Redis tombé : chaque requête échouerait) sont signalées **au plus une fois par minute** (`avertir_au_plus_toutes`, horloge `time.monotonic`). Alembic garde les journaux existants (`disable_existing_loggers=False`).
5. **Les fichiers suivent la transaction** (`core/fichiers.py`) : **la base fait foi, le disque la suit**.
   - Écriture **atomique** : fichier temporaire du même dossier, `fsync`, puis `os.replace`. Le temporaire est effacé même sur `BaseException` (Ctrl+C, arrêt).
   - `annuler_si_rollback(db, chemin)` : le nouveau fichier est effacé si la transaction n'est pas validée.
   - `effacer_apres_commit(db, chemin)` : l'ancien fichier n'est effacé **qu'après** un commit réussi.
   - Mécanisme : événements SQLAlchemy `after_commit` et `after_transaction_end`, listes gardées dans `session.info`.
   - Appliqué aux photos du catalogue et aux pièces des dépenses.
6. **Limiteur auto-réparateur** : `INCR` puis `EXPIRE … NX` **à chaque appel**. `NX` ne pose l'expiration que si la clé n'en a pas : la fenêtre n'est jamais prolongée, et une clé restée sans expiration est réparée au passage suivant.
7. **Arrêt propre des conteneurs** : `exec uvicorn` dans la commande de développement (déjà le cas en production) : uvicorn devient le PID 1, reçoit SIGTERM et exécute le `finally` du lifespan (mesuré : 0,6 s, 1 ligne « Arrêt »).
8. **Côté Next.js** (`lib/api.ts`, `lib/session.ts`, `lib/pdf.ts`) :
   - **délai sur chaque appel** : `avecDelai(DELAI_API)` (10 s) combine le délai et un éventuel signal d'annulation de l'appelant (`AbortSignal.any`) ; 30 s pour les PDF et Excel, qui donnent un 504 lisible au lieu d'une page blanche ;
   - **corps libérés** : `libererCorps` sur les réponses dont le contenu ne sert à rien (succès d'une action, 401 avant `redirect`, 404 du suivi, renouvellement refusé, mesure d'audience) ;
   - `apiAdminSiAutorise` (403 → `null`, toute autre erreur levée) et `apiAdminAction` (erreur levée, succès libéré) remplacent les appels dont le statut n'était pas vérifié ;
   - `redirect()` **hors** des `try/catch` : il fonctionne en levant une exception spéciale qu'un `catch` avalerait ;
   - les routes `/mesure` et `/csp-rapport` refusent un corps trop gros **d'après `Content-Length`**, avant de le lire ;
   - **pages d'erreur** : `retry()` au lieu de `reset()`, **référence** affichée (`error.digest`, que l'on retrouve dans le journal du serveur Next.js), et un nouveau `global-error.tsx` pour les erreurs du layout racine.

**Vérifié :**
- 25 nouveaux tests (288 au total) :
  - 500 avec référence et pile d'appels au journal, références toutes différentes, 503 + `Retry-After`, 409, erreur métier inchangée, filet présent dans la vraie application ;
  - `get_db` : rollback + close sur erreur, close sur succès ; le lifespan ferme PostgreSQL et Redis ;
  - écriture atomique : contenu complet ; en cas d'échec, ni fichier ni temporaire, et l'ancienne version reste intacte ;
  - fichiers et transactions : nouveau fichier gardé au commit, effacé au rollback et au close sans commit ; ancien fichier gardé au rollback, effacé au commit ; point de sauvegarde sans effet ; échec d'effacement journalisé sans casser le commit ;
  - scénarios réels des dépenses, commit qui échoue : remplacement de pièce → l'ancienne est **toujours là** ; suppression de la dépense → sa pièce aussi ;
  - limiteur : clé sans expiration réparée, fenêtre non prolongée, bug de programmation **non avalé**, panne signalée **une fois** sur 50 appels ;
- conteneur de développement : arrêt en 10,1 s sans `exec` (aucune ligne « Arrêt »), 0,6 s avec ;
- build de production : API arrêtée → page « momentanément indisponible » avec la référence `2152543723`, retrouvée telle quelle dans le journal du serveur Next.js ; API redémarrée → « Réessayer » charge la vraie page sans recharger le navigateur ;
- pages du back-office avec le rôle comptable (Sécurité, Utilisateurs, Messages, Finances) : affichées, aucune page d'erreur ;
- `ruff`, `tsc`, `eslint` propres.

**Conséquences.**
- + Plus de perte de pièce justificative, plus de fichier orphelin ni tronqué.
- + Une erreur signalée par un client se retrouve en une commande : `docker compose logs backend | grep <référence>`.
- + Une panne Redis ou PostgreSQL est visible au journal, sans l'inonder.
- + Une API lente ne fige plus le site ; les connexions HTTP sont rendues aussitôt.
- − Plus de code autour de chaque opération. Les modules partagés (`erreurs`, `fichiers`, `journalisation`, `libererCorps`, `apiAdminAction`) le gardent court.
- − Un fichier impossible à effacer après un commit réussi reste sur le disque (signalé au journal) : on préfère un fichier de trop à une erreur pour une opération qui a réussi.
- − Le journal est en texte, pas en JSON : suffisant pour `grep`, à revoir si un outil de centralisation est ajouté.

![Page d'erreur de la boutique avec sa référence](assets/robustesse/erreur-reference.png)

## D-036 — En-tête de la boutique et menu « Tous nos produits »

**Contexte.** Le fondateur a fourni une capture d'un grand site marchand de matériel informatique comme référence, avec quatre demandes :
1. supprimer le mot « Rechercher » de la barre de recherche ;
2. écrire le nom des icônes dessous ;
3. une barre « Tous les produits » qui regroupe **tous les rayons** de la boutique (Informatique, Réseaux, Bureautique, Agriculture…) ;
4. des liens rapides Votre portable, Nouveautés, Services, Promos et Aide, sur toute la largeur.

L'ancienne barre listait les rayons à plat : sur téléphone elle défilait horizontalement, et les sous-catégories n'étaient visibles qu'une fois dans la boutique.

**Méthode.** Maquettes d'abord : une page temporaire du site de développement, avec les vrais composants, la vraie charte et les vraies catégories, capturée sur ordinateur et téléphone. Le fondateur les a validées avant l'intégration. La page de maquette n'a jamais été commitée.

**Options étudiées (menu des rayons).**
- **Menu qui s'ouvre au survol** (comme la référence) : rejeté. Un passage de souris vers la recherche l'ouvre sans le vouloir, et il n'existe ni au toucher ni au clavier. Le menu s'ouvre au **clic** ; à l'intérieur, le survol (ou le focus clavier) change le rayon affiché.
- **Composant de menu d'une bibliothèque** (Radix NavigationMenu) : une dépendance de plus pour un seul menu. Le motif « disclosure » de l'ARIA Authoring Practices (bouton + panneau) suffit et s'écrit en une centaine de lignes.
- **Photo publicitaire à droite**, comme la référence : rejetée pour l'instant. Il faudrait produire et faire tourner des visuels ; un encart aux couleurs du rayon (icône, accroche, bouton « Découvrir », lien conseil) ne demande rien à maintenir.

**Décision.**
1. **En-tête.**
   - Recherche : champ arrondi et loupe dans un bouton rond `orange-700`, sans mot. Le nom « Rechercher » reste lu par les lecteurs d'écran (`aria-label`). Le formulaire reste un GET vers `/boutique` : la recherche fonctionne sans JavaScript.
   - Contact, Compte, Panier : icône et **nom dessous** ; le panier garde sa pastille et son nom accessible (« Panier, 2 articles »).
2. **Barre de navigation (ordinateur, ≥ 1024 px).**
   - Onglet **« Tous nos produits »** de la largeur de la colonne des rayons ; ouvert, il prend la couleur du panneau et s'y prolonge.
   - Les 5 liens rapides se partagent le reste de la largeur à intervalles égaux.
3. **Grand menu** (`components/navigation/menu-produits.tsx`).
   - Les rayons à gauche, les sous-catégories du rayon affiché au centre (avec leurs 3 produits les plus récents et « Voir + »), l'encart du rayon à droite.
   - Données construites par `lib/menu.ts` à partir de **deux appels en cache** (catégories, 100 produits récents) : un rayon créé au back-office apparaît tout seul, dans l'ordre choisi (`categories.ordre`).
   - Accessibilité : bouton `aria-expanded` / `aria-controls` ; Échap ferme et rend le focus au bouton ; clic en dehors ou sur un lien ferme ; les rayons sont des liens que Tab parcourt, et le focus change le rayon affiché.
   - API indisponible : l'onglet devient un simple lien vers `/boutique`.
4. **Téléphone et tablette (< 1024 px)** (`tiroir-produits.tsx`).
   - Bouton ☰ qui ouvre un **`<dialog>` natif** (`showModal()`). Le navigateur garde le focus dans le tiroir, ferme avec Échap, rend la page inerte et redonne le focus au bouton à la fermeture.
   - Rayons en accordéon `<details name="rayons">` : un seul ouvert à la fois, sans JavaScript.
   - Une règle CSS bloque le défilement de la page derrière (`html:has(dialog[open]:modal)`).
5. **Liens rapides** (`lib/navigation.ts`).
   - Votre portable → rayon « Ordinateurs portables » ; Nouveautés → boutique triée par « plus récents ».
   - Services, Promos et Aide → trois nouvelles pages.
6. **Pages.**
   - `/aide` : questions fréquentes, réponses fidèles à ce que fait le site (D-015, D-018, D-021, D-022).
   - `/services` : conseil, réseau et Wi-Fi, maintenance, agriculture, chacun « sur devis » par le formulaire de contact. La prise de rendez-vous reste prévue en V2 (ERP-12).
   - `/promos` : **état vide franc** (« Aucune promotion en ce moment »). La boutique n'a pas de prix promotionnels, et une liste vide ou de fausses réductions tromperait le client.
7. **Contact.** `?sujet=entreprise` présélectionne enfin le sujet du formulaire. Les liens « Devis entreprise » l'envoyaient déjà, mais il était ignoré. Les sujets sont dans `contact/sujets.ts`, un fichier ordinaire : une fonction exportée par un fichier `"use client"` ne peut pas être appelée côté serveur.

**Vérifié :**
- `tsc`, `eslint` propres ; build de production : `/aide`, `/services`, `/promos` en prérendu partiel ;
- parcours dans le navigateur (Playwright), en développement puis sur la build de production, 29 vérifications :
  - ordinateur : liens rapides visibles, recherche sans mot qui fonctionne ; ouverture au clic (`aria-expanded`), survol et focus clavier qui changent de rayon ; Échap qui rend le focus ; clic dehors ; lien qui navigue et referme ;
  - téléphone : tiroir ouvert en `dialog`, focus à l'intérieur, page bloquée derrière, accordéon exclusif, Échap, lien qui navigue et referme ;
  - téléphone (390 px) et tablette (820 px) sans débordement horizontal ; console sans erreur en développement ;
- API arrêtée : la page s'affiche (200), l'onglet devient un lien vers `/boutique` et les liens rapides restent ;
- en build locale, seule « erreur » : les photos de produits servies par `localhost:8000` sont bloquées par la CSP (D-031), comme prévu. En production, Caddy les sert depuis le même domaine.

**Conséquences.**
- + Toutes les sous-catégories sont à un clic depuis n'importe quelle page, sur ordinateur comme sur téléphone.
- + Le menu suit le catalogue : rien à modifier dans le code quand un rayon s'ajoute.
- + Le `<dialog>` natif évite d'écrire (et de mal écrire) le piège à focus et la gestion d'Échap.
- − Le menu montre les 3 produits **les plus récents** d'une sous-catégorie, pas les plus vendus : à revoir quand les ventes seront assez nombreuses (D-029).
- − 100 produits au plus servent à remplir le menu : avec un grand catalogue, une sous-catégorie sans produit récent n'affichera que son nom et « Voir + ».
- − « Promos » mène à une page vide tant que les prix promotionnels n'existent pas (prix barré, dates, back-office) : c'est la prochaine fonction à décider.

![En-tête sur ordinateur](assets/en-tete/pc-en-tete.png)
![Menu « Tous nos produits », rayon Informatique](assets/en-tete/pc-menu-informatique.png)
![Tiroir sur téléphone](assets/en-tete/tel-menu.png)

## D-037 — Pannes réseau lisibles côté Next.js

> Complète D-035.

**Contexte.** Le fondateur a signalé cette erreur du serveur de développement :

```
> 42 |   const reponse = await fetch(`${API_URL_SERVEUR}${chemin}`, { signal: AbortSignal.timeout(5000) });
```

Reproduite en arrêtant l'API (ou en démarrant le site avant elle), le message complet était `TypeError: fetch failed`. La vraie raison, `getaddrinfo ENOTFOUND backend` (le conteneur de l'API n'existe pas ou ne tourne pas), n'apparaissait que dans `error.cause`, dépliée au milieu du journal. La relecture a trouvé trois autres défauts :
1. **8 appels** gardaient `AbortSignal.timeout(5000)` écrit en dur : D-035 annonçait « un délai partout » avec `avecDelai(DELAI_API)`, mais ces appels avaient échappé au remplacement (catalogue, suivi, panier, zones, connexion, contact) ;
2. depuis D-036, une page appelle le catalogue jusqu'à 7 fois (menus ordinateur et téléphone, pied de page, contenu) : une panne écrivait **7 lignes `console.error` par page vue**, affichées en rouge par Next.js comme des bugs, alors que la page s'affichait correctement en mode dégradé ;
3. en développement, le site démarrait dès que le **conteneur** de l'API existait (`service_started`), pas quand l'API **répondait** : les premières pages échouaient.

Cause probable chez le fondateur : un conteneur `backend` arrêté, ou construit avant D-034 (bibliothèque `segno` absente, l'API s'arrête au démarrage). Correctif côté poste : `docker compose up -d --build`.

**Décision.**
1. **`fetchApi(chemin, init)`** dans `lib/api.ts` devient la porte d'entrée des appels du serveur Next.js à l'API. Elle pose le délai `DELAI_API` par défaut (l'appelant peut passer son propre signal). Une panne **réseau** (aucune réponse HTTP) devient une `ErreurApi(503, …, { cause })` dont le message dit l'adresse appelée et la raison, traduite par `raisonPanne()` :

   | Code | Message |
   |---|---|
   | `ENOTFOUND`, `EAI_AGAIN` | nom d'hôte introuvable (le conteneur backend est-il démarré ? `docker compose ps`) |
   | `ECONNREFUSED` | connexion refusée (l'API démarre encore, ou s'est arrêtée : `docker compose logs backend`) |
   | `TimeoutError` | pas de réponse dans le délai |

   Une réponse HTTP, même 500, n'est pas une panne réseau : elle est renvoyée telle quelle.
2. Les 8 appels passent par `fetchApi`. Les délais courts **choisis exprès** restent : 3 s pour le proxy de session, 1,5 s pour la balise d'audience, 8 s pour la commande.
3. **Catalogue indisponible** : signalé **une seule fois** au début de la panne (`console.warn`), puis « Catalogue de nouveau disponible. » au retour (`console.info`). `warn` et non `error` : le mode dégradé est prévu et la page fonctionne. Pas de limite « une fois par minute » : `Date.now()` est interdit pendant le prérendu (l'heure serait figée dans la page en cache), on suit donc l'**état** (en panne ou non) plutôt que l'heure.
4. Les actions qui rattrapent la panne pour afficher « service indisponible » (connexions, contact) **écrivent la raison** au journal au lieu d'un `catch {}` muet (règle 3 de D-035).
5. `docker-compose.yml` : le frontend attend que l'API soit **en bonne santé** (`service_healthy`), comme en production. Si l'API ne démarre pas, `docker compose up` le dit tout de suite.

**Vérifié.**
- API arrêtée, cache vide : l'accueil s'affiche sans erreur dans l'incrustation de Next.js. Le journal contient **une** ligne « Catalogue indisponible … nom d'hôte introuvable … ». `/boutique`, qui ne peut rien montrer sans catalogue, affiche sa page d'erreur et sa cause en clair.
- API redémarrée : « Catalogue de nouveau disponible. », 8 pages en 200 sans erreur de console.
- Parcours de l'en-tête (29 vérifications), `tsc`, `eslint`, build de production : tout passe.

**Conséquences.**
- + Une panne se diagnostique en lisant une ligne, avec la commande à lancer.
- + Un seul endroit décide du délai et de la forme des erreurs réseau.
- − L'état « en panne » est gardé par processus Node.js : avec plusieurs instances du site, chacune le signale une fois.

## D-038 — Mettre à jour le poste de développement en une commande

**Contexte.** Le fondateur demandait s'il fallait, à chaque modification, tout arrêter, faire `git pull` puis `docker compose up -d --build`. Ce n'est presque jamais nécessaire : en développement, `docker-compose.yml` partage le code avec les conteneurs (volumes `./backend:/app`, `./frontend:/app`), et `uvicorn --reload` comme `next dev` rechargent tout seuls. Mais quelques modifications demandent vraiment une action, et l'oublier donne des erreurs déroutantes (D-037 : une image sans `segno` après l'ajout de la double authentification).

**Options étudiées.**
- **Toujours `docker compose up -d --build`** : simple, mais reconstruit pour rien la plupart du temps. Et il **ne suffit pas** pour `package.json` : le volume anonyme `/app/node_modules` survit à la reconstruction et garde les anciens modules (il faut `-V`). Il ne suffit pas non plus pour une migration seule : l'image ne change pas, le conteneur n'est donc pas recréé, et `alembic upgrade head` ne tourne pas.
- **Docker Compose Watch** (`develop.watch`) : reconstruit automatiquement selon les fichiers modifiés. Mais il faut garder `docker compose watch` ouvert, et le comportement change pour tout le monde. À revoir si l'équipe grandit.
- **Un script qui lit le `git diff`** de la mise à jour et choisit : retenu. Une commande à retenir, et chaque règle est écrite et commentée.

**Décision.** `scripts/mettre_a_jour.sh` (Bash : Linux, macOS, WSL, Git Bash) et `scripts/mettre_a_jour.ps1` (Windows PowerShell 5.1 et PowerShell 7), même logique :
1. **Vérifier** : Docker répond ; aucun fichier suivi n'est modifié (sinon : « enregistrez ou mettez de côté ») ; la branche a une branche distante.
2. **Récupérer** : `git fetch`, puis `git pull --ff-only` seulement si la branche peut **avancer** simplement. Deux cas sans pull : commits locaux pas encore envoyés (« rien à récupérer »), branches qui ont divergé (« faites git pull vous-même »). Le script ne crée jamais de fusion et ne réécrit jamais l'historique.
3. **Choisir** d'après les fichiers changés : dépendances ou Dockerfile → `up -d --build <service>` (`-V` pour le frontend) ; migration → `restart backend` ; `docker-compose.yml` → `up -d` ; sinon rien.
4. Toujours `docker compose up -d` (démarre ce qui serait arrêté ; ne fait rien si tout tourne), puis **attendre** que l'API soit en bonne santé (120 s au plus). En cas d'échec, afficher les 30 dernières lignes de son journal.
5. `--essai` / `-Essai` montre tout ce qui serait fait, sans rien changer.

**Détails.**
- `.gitattributes` : `*.sh text eol=lf`. Sous Windows avec `core.autocrlf=true`, un script enregistré en CRLF ne s'exécute plus (`$'\r': command not found`), y compris les scripts de sauvegarde copiés dans l'image Docker.
- `mettre_a_jour.ps1` est enregistré en UTF-8 **avec BOM** : Windows PowerShell 5.1 lit un fichier UTF-8 sans BOM comme de l'ANSI, et les accents des messages deviennent illisibles. Pas de `$ErrorActionPreference = "Stop"` : sous 5.1, il transforme le `2>$null` d'une commande git en erreur fatale. On teste `$LASTEXITCODE`.
- L'intégration continue passe aussi `shellcheck` sur `scripts/*.sh`.

**Vérifié.** Banc d'essai (dépôt distant local et deux clones, Docker remplacé par `echo`), mêmes 8 scénarios pour les deux scripts : rien de neuf, code seul, dépendance + migration (en essai puis pour de vrai), migration seule, frontend + compose, fichier modifié en local (refus), commit local non envoyé, branches divergentes (refus). Puis exécution réelle sur le projet : Docker arrêté (message clair), puis Docker lancé (« API prête » en moins d'une seconde quand tout tourne). `shellcheck` propre.

**Conséquences.**
- + Une seule commande, sûre, qui explique ce qu'elle fait.
- + Les règles (« une migration demande un redémarrage ») sont écrites une fois, dans le script, et non dans la mémoire de chacun.
- − Deux scripts à garder identiques (Bash et PowerShell) : toute règle ajoutée à l'un doit l'être à l'autre.
- − Le script lit les fichiers changés, pas leur contenu : une modification de `Dockerfile` qui ne change rien reconstruit quand même (c'est seulement plus lent).

**Complément (même jour) : les images périmées.** Le fondateur a encore vu `API injoignable` après la fusion. La version 1 ne regardait que les fichiers changés **par le `git pull` en cours**. Or son image du backend datait d'avant D-034 (sans `segno`). Ce pull ne touchait pas `requirements.txt` : rien n'était reconstruit, et l'API continuait de s'arrêter au démarrage. Correctif :
- le script compare l'image aux fichiers de dépendances **actuels**. Il garde, après chaque mise à jour réussie, l'**empreinte** de `backend/Dockerfile` + `backend/requirements*.txt` et de `frontend/Dockerfile` + `frontend/package*.json` (identifiants `git hash-object`, identiques sous Bash et PowerShell) dans `.git/em2d-images/`, un dossier jamais commité ;
- empreinte différente ou absente → reconstruction. La **première utilisation** reconstruit donc les deux images une fois, et le script l'annonce ;
- `--tout` / `-Tout` force la reconstruction des deux images.

Vérifié sur le banc d'essai avec les deux scripts : essai sans enregistrement, première fois, rien de neuf, passage d'un script à l'autre sans reconstruction, empreinte périmée, dépendance ajoutée, `--tout`. Puis exécution réelle sur le projet.

---

## D-039 — « Votre portable » : un guide d'achat en 5 étapes sur les vrais produits

**Contexte.** Le lien rapide « Votre portable » (D-036) menait à `/boutique?categorie=ordinateurs-portables` : une liste filtrée, avec la colonne des catégories. Le fondateur a demandé une page à part : sans la colonne des catégories, un grand hero « Garantie 2 ans pour tous les ordinateurs PC et Mac », puis « Trouver l'ordinateur portable idéal en 5 étapes » avec des réponses illustrées comme des cartes produit. Maquettes faites dans le navigateur, avec les vrais composants, puis validées avant l'intégration.

**Choix du fondateur (questions posées avant les maquettes).**
- **Résultats : les vraies fiches.** Le guide montre les portables **en stock**, du plus adapté au moins adapté, et non des conseils génériques. Cela demande des caractéristiques que la table `produits` n'a pas.
- **Garantie : 2 ans sur le neuf seulement.** Le hero dit « sur tous les ordinateurs PC et Mac **neufs** ». La durée de garantie des reconditionnés n'est **pas** affichée.
- **Illustrations du site** (icônes Lucide sur fond pastel, comme les rayons et les services) plutôt que des photos à produire.
- **Questions 4 et 5 : budget puis mobilité.**

**Les 5 questions.**

| # | Question | Réponses | Critère rempli si… |
|---|---|---|---|
| 1 | Neuf ou reconditionné ? | Neuf · Reconditionné · Peu importe | même état, ou « peu importe » |
| 2 | Plutôt PC ou Mac ? | PC · Mac · Je ne sais pas | même système, ou « je ne sais pas » |
| 3 | Principalement pour… | Gaming · La maison, la famille · Bureau et études · Création de contenu · Données lourdes | l'usage figure dans la fiche |
| 4 | Budget (TTC) | < 300 000 · 300 000–600 000 · 600 000–1 000 000 · > 1 000 000 FCFA | prix ≤ plafond de la tranche (un portable **moins cher** compte) |
| 5 | Vous le transportez souvent ? | Tous les jours · De temps en temps · Il reste au bureau | poids ≤ 1,5 kg · ≤ 2,2 kg · toujours. Poids inconnu : non rempli |

« Peu importe » et « Bureau et études » ont été ajoutés aux réponses citées par le fondateur, et signalés lors de la présentation des maquettes.

**Options étudiées pour les données.**
- **Cinq colonnes facultatives sur `produits`** : vides pour 95 % des produits, et rien n'empêche un « usage » sur un routeur.
- **Un attribut libre (JSON)** : souple, mais ni contraintes dans la base ni requête simple.
- **Une table `fiches_portables` liée 1-1** (la clé primaire est la clé étrangère) : retenu. Les règles sont des contraintes `CHECK` (état, système, liste des usages, poids > 0, autonomie de 1 à 48 h).

**Options étudiées pour le guide.**
- **Composant client avec état React** : fluide, mais l'adresse ne garde rien (pas de retour arrière, pas de lien à partager), et du code de plus à envoyer au téléphone.
- **Un formulaire GET par étape, rendu par le serveur** : retenu. Les réponses sont dans l'adresse (`?etat=neuf&systeme=pc&…`), les précédentes voyagent en champs cachés, `?etape=usage` rouvre une question (bouton Précédent, pastilles « modifier »). Le retour arrière du navigateur marche, et l'adresse des résultats s'envoie par WhatsApp.

**Décision.**
- **Base** : migration `0010_fiches_portables.py`. **API** : `GET /api/guide-portable?etat=&systeme=&usage=&budget=&mobilite=` (public, 5 paramètres obligatoires à valeurs fermées, 422 sinon) renvoie au plus 6 portables publiés, actifs et en stock, avec `criteres` (vrai/faux par critère) et `score` (0 à 5). `fiche_portable` est ajoutée à `ProduitDetail`, et acceptée par la création et la modification d'un produit : absente = inchangée, objet = créée ou remplacée, `null` = supprimée (journal d'audit `produit.fiche_portable_modifiee`).
- **Classement** : (1) le plus de critères remplis ; (2) à égalité, ceux qui conviennent à l'**usage** d'abord, car un portable trop faible pour le travail demandé est un mauvais conseil même s'il est léger ; (3) le moins cher ; (4) le nom, pour un ordre **total** (deux appels donnent toujours le même ordre). Le premier porte « Notre conseil » s'il remplit au moins 4 critères.
- **Page** `/votre-portable` : hero statique (prérendu), guide sous `<Suspense>`, aucune colonne des catégories, lien « Voir tous les ordinateurs portables » en bas. `LIENS_RAPIDES` pointe vers elle.
- **Fiche produit** : badge « Neuf · Garantie 2 ans » ou « Reconditionné et testé par nos techniciens », bloc « Caractéristiques » (système, état, poids, autonomie, usages conseillés).
- **Back-office** : section repliable « Ordinateur portable : fiche du guide » dans le formulaire produit ; décocher « Proposer ce produit dans le guide » supprime la fiche. Messages clairs en français **avant** l'appel à l'API.

**Vérifié.**
- 30 tests (318 au total), dont la règle de score sans base de données, les 422, la contrainte `CHECK` seule, les trois cas du PATCH et le classement.
- 25 vérifications dans le navigateur : guide parcouru au clic, Précédent, pastille « modifier », adresse retouchée, carte vers la fiche produit, téléphone sans défilement horizontal.
- 9 vérifications du back-office, jusqu'au guide public mis à jour aussitôt (`updateTag`).
- Build de production.

**Limite constatée.** Sans JavaScript, la partie sous `<Suspense>` reste **cachée**. Le streaming de Next.js envoie ce contenu plus loin dans la page, et c'est un petit script qui le met à sa place. Le guide est donc concerné, comme les produits de `/boutique` (vérifié : 12 produits présents dans le HTML, 0 visible). Ce n'est pas propre au guide ; à traiter, si besoin, pour tout le site (les navigateurs en mode « économie de données » qui coupent le JavaScript).

**Conséquences.**
- + Le client est guidé vers des produits **réellement disponibles**, avec la raison de chaque proposition (critère par critère).
- + Les libellés vivent dans un seul fichier (`lib/guide-portable.ts`), lu par la page, la fiche produit et le back-office. Les valeurs sont écrites dans trois langages, au même endroit dans chacun : `Literal` Python, type TypeScript, `CHECK` SQL.
- − Les fiches se remplissent à la main pour chaque portable : sans fiche, un portable n'apparaît pas dans le guide (il reste dans la boutique).
- − Les seuils (1,5 kg, 2,2 kg, tranches de budget) sont des choix à revoir avec les ventes réelles.

**Complément (2026-12-28) : les questions s'enchaînent sans bouton.** Retour du fondateur : « pas besoin de cliquer sur Suivant ; quand une question est répondue, la suivante vient en dessous ». Le design est gardé tel quel.
- Les questions s'**empilent** : de la première jusqu'à la première sans réponse, puis les résultats sous les cinq. Une question répondue reste visible, réponse cochée, et se change d'un clic (les autres réponses sont gardées, les résultats se recalculent). Plus de « Suivant », de « Précédent » ni de paramètre `?etape=`.
- Un clic envoie le formulaire de la question avec `<Form>` de `next/form` : c'est toujours un GET, l'adresse garde les réponses (lien partageable, retour arrière), mais **sans recharger la page**. `scroll={false}` garde la position, puis `DefilementAuto` descend doucement vers la question apparue et y place le focus. Il ne bouge rien à l'ouverture d'un lien partagé.
- Clavier : envoyer à chaque flèche ferait changer de question en parcourant les réponses. Seul un choix **au pointeur** (souris, doigt) part tout de suite. Au clavier, on part avec Entrée ou le bouton « Valider ce choix », qui apparaît au focus.
- Vérifié : 22 vérifications dans le navigateur. Les questions apparaissent dessous et viennent en haut de l'écran, il n'y a pas de rechargement (un marqueur JavaScript survit), les 5 questions restent au-dessus des résultats, une réponse changée plus haut garde les autres, et le clavier fonctionne. Également : lien partagé sans défilement forcé, téléphone au toucher, build de production.

## D-040 — Guide « Votre portable » sans budget : tous les portables adaptés

**Contexte.** Demande du fondateur : « On supprime la question du budget. Une fois le formulaire validé, on présente toutes les machines adaptées à sa demande ; on n'a pas besoin de connaître son budget. » Le guide de D-039 posait 5 questions et montrait au plus 6 portables, classés par nombre de critères remplis, budget compris.

**Décision.**
- **4 questions** : état, système, usage, mobilité. La question budget, son critère (`PLAFONDS_BUDGET`) et le paramètre `budget` de l'API disparaissent. Un ancien lien partagé qui contient encore `budget=` marche toujours : le paramètre est ignoré par la page comme par l'API.
- **Tous les portables adaptés** : l'API renvoie ceux qui remplissent les 4 critères, triés du moins cher au plus cher (puis par nom : ordre total). Le premier porte « Notre conseil » : à besoins égaux, inutile de payer plus. Plus de limite à 6.
- **Aucun adapté ?** L'API renvoie les plus proches : ceux qui ont le meilleur score, ceux qui conviennent à l'usage d'abord. Le titre le dit (« Aucun ordinateur ne remplit tous vos critères »). Le client n'a jamais une page vide alors que le magasin a des portables en stock.
- **Garde-fou** `PLAFOND_RESULTATS_GUIDE = 60` : ce n'est pas une règle métier, c'est une limite de sécurité. Une réponse d'API publique ne doit jamais grossir sans borne avec le catalogue.

**Audit de sécurité du guide** (demandé en même temps) :

| Risque | Défense | Vérifié par |
|---|---|---|
| Valeur inventée ou injection SQL dans l'adresse (`?etat=neuf' OR '1'='1`) | La page ignore toute valeur hors liste (`lireReponses`) ; l'API la refuse (`Literal` → 422) **avant** toute requête ; l'ORM n'assemble jamais de SQL avec du texte reçu ; la base a ses `CHECK` | test pytest + navigateur |
| Script dans l'adresse (`?usage="><img onerror=…>`) | La valeur est écartée avant l'affichage ; React échappe de toute façon le texte ; CSP avec nonce (D-031) | navigateur : rien d'injecté, aucune alerte |
| Remplir le cache avec des milliers d'adresses différentes | Seules les combinaisons valides arrivent au cache : 3 × 3 × 5 × 3 = **135** au plus | lecture du code |
| Réponse énorme (catalogue qui grossit) | Garde-fou de 60 résultats | test pytest |
| Fuite d'informations internes | La réponse ne contient ni prix d'achat ni stock exact (seulement « Plus que 2 en stock ») ; seuls les produits publiés, actifs et en stock | tests pytest + navigateur |
| Attaque directe de l'API | Non publiée en production : Caddy n'expose que Next.js (D-027) | `caddy/Caddyfile` |
| Formulaire envoyé par un autre site (CSRF) | Le guide **lit** seulement (GET) : il n'écrit rien, ne connaît personne, ne pose aucun cookie | lecture du code |

Pas de limiteur de débit sur cette page, et c'est voulu. Elle ne sert que des données publiques, mises en cache, et n'a aucun secret à deviner (le limiteur de D-033 protège la connexion, où un essai répété **est** une attaque).

**Conséquences.**
- \+ Le client voit tout ce qui lui convient ; le guide ne cache plus un bon portable parce qu'il dépasse une tranche de prix choisie au hasard.
- \+ Un critère de moins, donc moins de « presque adaptés » ; le classement reste lisible.
- − Si le catalogue grossit, une longue liste peut lasser : on pourra alors ajouter un tri ou un filtre de prix **dans** les résultats, sans revenir à une question.
- Vérifié : 320 tests backend (dont 5 nouveaux : prix ignoré, plus proches, tous montrés, garde-fou, ancien lien), 27 vérifications dans le navigateur (parcours en 4 questions, ordre des prix, 6 adresses piégées, champs cachés, API, téléphone).
