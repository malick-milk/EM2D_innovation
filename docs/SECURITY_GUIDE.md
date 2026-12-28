# Guide de sécurité — EM2D Innovation

Ce guide décrit comment la plateforme protège les comptes, les données et le back-office. Il répond à la section 6.3 du cahier des charges et sera complété à chaque étape. Décisions liées : D-007, D-016, D-031, D-032, D-033.

---

## 1. Le parcours de connexion

```mermaid
sequenceDiagram
    participant N as Navigateur
    participant F as Next.js (serveur)
    participant A as API FastAPI
    N->>F: formulaire de connexion (Server Action)
    F->>A: POST /api/auth/connexion + X-Forwarded-For
    A->>A: limiteur (10 essais / 15 min / IP), Argon2
    A-->>F: jeton d'accès (15 min) + jeton de renouvellement (7 j)
    F-->>N: 2 cookies httpOnly, SameSite=Lax (Secure en production)
    N->>F: GET /admin/produits (cookies envoyés automatiquement)
    F->>A: GET /api/admin/produits, Authorization: Bearer <accès>
    A->>A: vérifie la signature, l'expiration, le compte actif, le rôle
    A-->>F: données
    F-->>N: page HTML
```

**Quand le jeton d'accès expire** (le navigateur efface le cookie après 15 minutes), `frontend/src/proxy.ts` s'exécute avant la page : il échange le jeton de renouvellement contre deux nouveaux jetons et les enregistre. L'utilisateur ne voit rien. Sans jeton de renouvellement valide, il est renvoyé vers la page de connexion. Le proxy est le **seul** endroit qui renouvelle (D-032) : voir « Sessions révocables » ci-dessous.

### Pourquoi deux jetons ?

| | Jeton d'accès | Jeton de renouvellement |
|---|---|---|
| Durée | 15 minutes | 7 jours |
| Envoyé | À chaque appel de l'API | Seulement à `/api/auth/renouveler` |
| Si on le vole | Utilisable 15 minutes au plus | Ne donne pas accès aux données directement |

Un jeton contient un champ `type` : l'API refuse un jeton de renouvellement utilisé comme jeton d'accès, et inversement (testé dans `test_auth.py`).

### Sessions révocables (D-032)

Chaque connexion crée une ligne dans `sessions_connexion`, et les deux jetons portent son identifiant (`sid`). L'API vérifie cette ligne **à chaque appel** :

| Événement | Effet |
|---|---|
| « Se déconnecter » | La session est révoquée : ses jetons, même copiés ailleurs, répondent 401 aussitôt |
| « Déconnecter tous mes appareils » / « Déconnecter partout » | Toutes les sessions du compte sont révoquées (journal d'audit) |
| Compte désactivé | Ses sessions sont révoquées (une réactivation ne les rouvre pas) |
| Renouvellement | **Rotation** : nouveau jeton de renouvellement, l'ancien ne vaut plus rien |
| Ancien jeton de renouvellement présenté plus de 60 s après sa rotation | Copie détectée : **toute la session** est révoquée, alerte `session.reutilisation` au journal d'audit |
| 7 jours sans visite, ou 30 jours après la connexion | La session expire |

```mermaid
sequenceDiagram
    participant P as Propriétaire
    participant V as Voleur (a copié R1)
    participant A as API
    P->>A: renouveler(R1)
    A-->>P: R2 (R1 devient « précédent »)
    V->>A: renouveler(R1), 10 minutes plus tard
    A->>A: R1 n'est plus le jeton courant : réutilisation
    A-->>V: 401, session révoquée
    P->>A: renouveler(R2)
    A-->>P: 401 : se reconnecter (le voleur n'a pas le mot de passe)
```

![Mon compte : « Déconnecter tous mes appareils » à côté de « Se déconnecter »](assets/sessions/compte.png)

![En-tête du back-office : « Déconnecter partout »](assets/sessions/entete-admin.png)

**Pourquoi 60 secondes de grâce ?** Deux onglets peuvent renouveler avec le même jeton au même instant. La ligne de la session est verrouillée (`FOR UPDATE`) : le second attend, puis reçoit **les mêmes jetons** que le premier, au lieu d'une alarme.

**Pourquoi `jetonAcces()` ne renouvelle plus.** Pendant l'affichage d'une page, Next.js interdit d'écrire un cookie. Un renouvellement fait à ce moment-là serait perdu pour le navigateur : il garderait l'ancien jeton, et la détection de réutilisation le prendrait pour un voleur. Seul le proxy renouvelle, et il passe avant chaque page, Server Action et Route Handler.

### Connexion renforcée (D-033)

| Règle | Valeur |
|---|---|
| Essais par adresse IP | 10 par quart d'heure (tous essais) |
| Échecs par compte visé | 5 par quart d'heure, toutes IP confondues ; une réussite remet à zéro |
| Compte bloqué | 429 « Trop de tentatives sur ce compte. Réessayez dans 15 minutes. », même avec le bon mot de passe, même pour un compte qui n'existe pas |
| Mot de passe | 12 caractères minimum, et ni courant, ni mot courant + chiffres, ni nom ou e-mail, ni suite |

![Inscription refusée : le message apparaît sous le champ](assets/connexion/inscription-faible.png)

![Page Sécurité du back-office](assets/connexion/securite.png)

### Double authentification (D-034)

Pour l'équipe, facultative, activée dans **Mon compte** :

```
Mot de passe correct ──► compte protégé ? ── non ──► session ouverte
                                │
                               oui
                                ▼
            jeton d'étape (5 min, cookie httpOnly em2d_etape)
                                ▼
     page « Code de vérification » : code à 6 chiffres OU code de secours
                                ▼
                          session ouverte
```

| Règle | Valeur |
|---|---|
| Algorithme | TOTP, RFC 6238 : HMAC-SHA1, pas de 30 s, 6 chiffres, tolérance ±1 pas |
| Rejeu | Un code déjà accepté (ou plus ancien) est refusé : `totp_dernier_pas` |
| Codes faux | 5 par compte et par quart d'heure, puis 429 (comme les mots de passe) |
| Secret | Chiffré en base (Fernet), clé dérivée de `JWT_CLE` par HKDF |
| Codes de secours | 10, montrés une fois, stockés en SHA-256, usage unique ; régénérables avec un code |
| Activation | Ferme les **autres** sessions (un intrus déjà entré est mis dehors) |
| Désactivation | Mot de passe **et** code exigés |
| Téléphone perdu | Code de secours ; sinon un administrateur réinitialise (page Utilisateurs) ; pour l'administrateur seul, la commande du serveur (§4) |

> ⚠️ **Ne changez pas `JWT_CLE` à la légère** : en plus de déconnecter tout le monde, cela rend les secrets de double authentification indéchiffrables. Chaque compte protégé devra être réinitialisé (§4).

![Activation : QR code et clé](assets/double-auth/activation.png)

![Page Code de vérification](assets/double-auth/page-code.png)

### Pourquoi des cookies httpOnly et pas `localStorage` ?

Un cookie `httpOnly` est **invisible pour le JavaScript de la page**. Si un jour une faille XSS permet d'injecter un script, ce script ne pourra pas lire les jetons pour les envoyer ailleurs. Avec `localStorage`, il le pourrait.

---

## 2. Les rôles (matrice V1)

L'API vérifie le rôle **à chaque appel** (`exiger_role`, dans `backend/app/modules/auth/dependances.py`). Le frontend cache les menus inutiles, mais ce n'est qu'un confort : la vraie barrière est l'API.

| Action | Administrateur | Gestionnaire | Comptable | Client |
|---|:-:|:-:|:-:|:-:|
| Voir la boutique, envoyer un message | ✓ | ✓ | ✓ | ✓ (et les visiteurs) |
| Lire le catalogue du back-office (prix d'achat, marges) | ✓ | ✓ | ✓ | ✗ |
| Créer, modifier, archiver un produit ; gérer les photos | ✓ | ✓ | ✗ | ✗ |
| Lire et traiter les messages de contact | ✓ | ✓ | ✗ | ✗ |
| Commander (aussi sans compte), suivre par lien secret | ✓ | ✓ | ✓ | ✓ (et les visiteurs) |
| Voir **ses** commandes (« Mon compte ») | — | — | — | ✓ (seulement celles passées connecté) |
| Lire les commandes et les fiches clients | ✓ | ✓ | ✓ | ✗ |
| Changer le statut d'une commande, gérer les zones de livraison | ✓ | ✓ | ✗ | ✗ |
| Enregistrer un paiement reçu | ✓ | ✓ | ✓ | ✗ |
| Rembourser un paiement | ✓ | ✗ | ✓ | ✗ |
| Lire les factures et avoirs, télécharger le PDF | ✓ | ✓ | ✓ | ✓ (seulement ceux de **ses** commandes) |
| Émettre un avoir ; émettre les factures en attente | ✓ | ✗ | ✓ | ✗ |
| Lire le stock, sa valeur, les alertes, les fournisseurs et les bons de commande | ✓ | ✓ | ✓ | ✗ |
| Fournisseurs, prix d'achat, bons de commande, réceptions | ✓ | ✓ | ✗ | ✗ |
| Mouvement de stock manuel, inventaire initial | ✓ | ✓ | ✗ | ✗ |
| Saisir une vente (comptoir, téléphone) | ✓ | ✓ | ✗ | ✗ |
| Contrôle de cohérence du stock | ✓ | ✗ | ✗ | ✗ |
| Lire les devis, télécharger leur PDF | ✓ | ✓ | ✓ | ✗ |
| Créer, modifier, envoyer, refuser un devis ; l'accepter (il devient une commande) | ✓ | ✓ | ✗ | ✗ |
| Dépenses : saisir, corriger, supprimer, joindre et lire la pièce justificative | ✓ | ✗ | ✓ | ✗ |
| Revenus divers : saisir, corriger, supprimer ; vue consolidée des revenus | ✓ | ✗ | ✓ | ✗ |
| Indicateurs financiers (KPI), rapports Excel et PDF | ✓ | ✗ | ✓ | ✗ |
| Audience du site (visites, sources, entonnoir, recherches) | ✓ | ✓ | ✗ | ✗ |
| Créer, désactiver un compte, changer un rôle | ✓ | ✗ | ✗ | ✗ |
| Modifier son propre compte depuis la gestion des comptes | ✗ (évite de s'enfermer dehors) | ✗ | ✗ | ✗ |

Une facture n'est jamais émise à la main : c'est le passage à « livrée » qui la déclenche (D-015, D-021). Les finances (résultat, charges, marges globales) sont réservées à la comptabilité et à l'administrateur (D-025) : le gestionnaire voit les marges produit par produit pour fixer ses prix, pas les comptes de l'entreprise. Un compte client qui ouvre `/admin` est renvoyé vers `/compte` ; un membre de l'équipe qui se connecte sur `/connexion` est envoyé vers `/admin`.

**Code de retour :** `401` = pas connecté (ou session expirée), `403` = connecté mais rôle insuffisant.

Dans le back-office, un `403` affiche une page claire au lieu d'une erreur technique (`admin/(connecte)/error.tsx`) ; ici, un gestionnaire qui ouvre `/admin/finances` :

![Page affichée quand le rôle ne suffit pas](assets/etape-5/acces-refuse.png)

---

## 3. Protections en place (étapes 1 à 6)

| Menace | Protection | Où |
|---|---|---|
| Vol de la base de données | Mots de passe hachés avec **Argon2id** (lent exprès), jamais stockés ni journalisés en clair | `auth/service.py` |
| Deviner un mot de passe (force brute) | 10 tentatives par IP et par quart d'heure ; 12 caractères minimum | `auth/routes.py`, `core/limiteur.py` |
| Force brute répartie sur des milliers d'adresses (botnet) | 5 **échecs par compte** visé en 15 minutes, toutes IP confondues ; compte bloqué refusé avant même de vérifier le mot de passe ; même réponse pour un compte inconnu (D-033) | `core/limiteur.py` (`CompteurEchecs`), `auth/routes.py` |
| Mot de passe trop facile à deviner | Refus des mots de passe des listes de fuites, d'un mot courant suivi de chiffres, du nom ou de l'e-mail, des suites et répétitions ; phrase de passe conseillée (D-033) | `auth/mots_de_passe.py` |
| Attaque qui passe inaperçue | Connexions refusées, blocages, jetons réutilisés écrits au journal d'audit et montrés dans la page **Sécurité** du back-office (D-033) | `auth/securite.py`, `/admin/securite` |
| Savoir si un e-mail a un compte | Même message et **même durée** de réponse, que l'e-mail existe ou non | `auth/service.py` (`_HACHAGE_FACTICE`) |
| Jeton falsifié ou expiré | Signature HS256 vérifiée, algorithme imposé, expiration contrôlée | `auth/service.py` (`decoder_jeton`) |
| Jeton copié qui reste valable après la déconnexion | Chaque jeton porte sa session (`sid`), vérifiée à chaque appel ; la déconnexion la révoque ; « déconnecter partout » ferme tous les appareils (D-032) | `auth/sessions.py`, `auth/dependances.py` |
| Jeton de renouvellement volé et rejoué | Rotation à chaque usage ; un ancien jeton qui revient révoque toute la session et alerte le journal d'audit ; renouvellements simultanés sérialisés par `FOR UPDATE` (D-032) | `auth/sessions.py` (`renouveler`) |
| Compte d'un employé parti | Désactivation : effet **immédiat**, l'API recharge l'utilisateur à chaque appel | `auth/service.py` (`utilisateur_actif`) |
| Clé de signature oubliée en production | L'API refuse de démarrer avec la clé de développement | `core/config.py` |
| Vol de jeton par un script (XSS) | Jetons en cookies `httpOnly` ; React échappe tout texte affiché (un message de contact ne peut pas injecter de HTML) | `frontend/src/lib/session.ts` |
| Requête forgée depuis un autre site (CSRF) | Cookies `SameSite=Lax` ; Next.js vérifie l'origine de chaque Server Action | Next.js |
| Injection SQL | Requêtes SQLAlchemy paramétrées ; la recherche passe le texte en paramètre (testé avec `'; DROP TABLE produits; --`) | `catalogue/service.py` |
| Fichier piégé déguisé en image | Format lu dans les **premiers octets** du fichier, pas dans son nom ; 2 Mo maximum ; nom de fichier aléatoire | `catalogue/service.py` (`format_image`) |
| Robots sur le formulaire de contact | Champ piège invisible + 5 messages par IP et par heure | `contact/` |
| Adresse IP falsifiée pour contourner le limiteur | `X-Forwarded-For` lu depuis la fin et seulement s'il vient d'un intermédiaire de confiance | `core/limiteur.py` (`adresse_client`) |
| Effacer ses traces | Journal d'audit en **ajout seul** (déclencheur PostgreSQL) : création de compte, changement de rôle, prix, archivage, photos | `core/audit.py` |
| Commander un produit à 1 FCFA en modifiant le panier | Le cookie du panier ne contient **aucun prix** ; l'API recalcule tout depuis le catalogue (étape 2) | `commandes/service.py` (`calculer`) |
| Changer l'adresse d'un autre client en tapant son e-mail | Une commande sans compte se **rattache** à la fiche existante mais ne la **modifie** jamais ; le contact de livraison est copié sur la commande | `clients/service.py` (D-018) |
| Voir l'historique d'un autre en créant un compte avec son e-mail | « Mes commandes » ne montre que les commandes passées connecté (`passee_par_id`) | `commandes/routes.py` |
| Deviner la commande d'un autre | Suivi par UUID aléatoire (122 bits) ; la commande d'un autre compte répond 404, pas 403 (on ne confirme pas qu'elle existe) | `commandes/routes.py` |
| Inonder le back-office de fausses commandes ou de comptes | 10 commandes et 5 créations de compte par IP et par heure ; champ piège | `commandes/routes.py`, `clients/routes.py` |
| Sauter une étape (livrer une commande non confirmée) | Machine à états côté serveur, testée ; chaque changement journalisé | `commandes/service.py` (`TRANSITIONS`) |
| Encaisser deux fois le même paiement Wave / Orange Money | `reference_externe` **unique** en base ; référence obligatoire pour Wave, Orange Money, virement et chèque ; montant plafonné au reste à payer (étape 3) | `commandes/paiements.py` |
| Effacer un encaissement gênant | Un paiement ne se supprime pas : il passe à « remboursé » (comptable seul), avec motif dans le journal d'audit | `commandes/paiements.py` |
| Retoucher une facture après coup | Factures en **ajout seul** et lignes de la commande **figées** dès l'émission (déclencheurs PostgreSQL) ; annulation par avoir uniquement | migration `0003` (D-021) |
| Télécharger la facture d'un autre client en changeant l'id dans l'URL (IDOR) | L'API vérifie que la facture appartient à **la** commande du compte connecté, sinon 404 ; pas de PDF sur le lien de suivi public (adresse, téléphone) | `erp/routes.py` |
| Facture gardée par un cache partagé | PDF servi avec `Cache-Control: private, no-store` | `erp/routes.py`, `frontend/src/lib/pdf.ts` |
| Facture émise avec un NINEA d'exemple | L'API refuse de démarrer en production avec les valeurs « EXEMPLE » ; sans NINEA ni RCCM, aucune facture n'est émise | `core/config.py` |
| Vendre deux fois le dernier article (deux confirmations à la même seconde) | Verrou de ligne `SELECT … FOR UPDATE` dans l'ordre des identifiants ; stock relu après l'attente ; `CHECK (stock_actuel >= 0)` en dernier rempart ; testé avec deux connexions réelles | `erp/stock.py` (D-022) |
| Maquiller une perte de stock | Mouvements en **ajout seul** (déclencheur) ; ajustement signé et motivé ; `v_controle_stock` détecte toute écriture directe dans `produits.stock_actuel` | migration `0004`, `/api/admin/stock/controle` |
| Deviner le stock exact d'un concurrent | La boutique ne dit que « en stock », « plus que N » (N ≤ 3) ou « rupture » ; ni quantité ni seuil d'alerte | `catalogue/service.py` (D-022) |
| Recevoir plus que commandé pour gonfler le stock | Quantité reçue plafonnée au reste à recevoir (service et `CHECK` en base) | `erp/achats.py` |
| Lire la facture d'électricité ou la fiche de paie jointe à une dépense | Pièces justificatives rangées **hors** du dossier public (`DOSSIER_PIECES`), servies seulement par l'API après contrôle du rôle comptable ; nom de fichier aléatoire (UUID) ; `Cache-Control: private, no-store` (étape 5) | `erp/finances.py`, `erp/routes_gestion.py` |
| Faux PDF contenant du HTML ou du JavaScript | Type lu dans les **premiers octets** (`%PDF-` ou image reconnue), 5 Mo maximum ; réponse avec `X-Content-Type-Options: nosniff`, relayée telle quelle par Next.js | `erp/finances.py` (`joindre_piece`), `frontend/src/lib/pdf.ts` |
| Sortir du dossier des pièces (`../../etc/passwd`) | Le nom stocké est généré par le serveur ; à la lecture, le chemin résolu (`Path.resolve`) doit avoir **exactement** le dossier des pièces pour parent | `erp/finances.py` (`chemin_piece`) |
| Accepter deux fois un devis (deux commandes) | Transition contrôlée par le service et `commandes.devis_id` **unique** en base | `erp/devis.py`, migration `0005` |
| Vendre au prix d'un devis périmé | Un devis dont la date est passée est « expiré » (calculé) : il ne peut plus être accepté | `erp/devis.py` (`statut_effectif`) |
| Effacer une dépense gênante sans trace | Création, correction et suppression écrites au journal d'audit (avant / après) | `erp/finances.py` |
| Rapport financier envoyé à n'importe qui | Rapports Excel et PDF servis à la demande, au rôle comptable, jamais stockés ni mis en cache | `erp/routes_gestion.py` |
| Injecter du SQL par le paramètre de tri (`?tri=nom;DROP TABLE`) | `tri` est un `Literal` : FastAPI refuse toute autre valeur (422). Chaque valeur pointe vers un `ORDER BY` écrit d'avance (`ORDRES`), le texte reçu n'entre jamais dans le SQL ; côté Next.js, une valeur inconnue dans l'URL retombe sur le tri par défaut (D-028) | `catalogue/service.py`, `boutique/page.tsx` |
| Suivre un client à la trace, revendre ses données | Mesure d'audience **sans cookie** et **sans IP** : empreinte `sha256(sel du jour \| IP \| navigateur)`, sel aléatoire gardé 48 h dans Redis puis oublié ; seul le **domaine** d'origine est gardé ; purge à 13 mois (D-029) | `audience/collecte.py`, `sauvegarde/scripts/purger.sh` |
| Lien secret de suivi de commande recopié dans les statistiques | `/suivi/<jeton>` est enregistré `/suivi` : le jeton n'entre jamais dans la table `visites` (testé) | `audience/collecte.py` (`enregistrer`) |
| Statistiques gonflées par un autre site ou un script | `/mesure` n'accepte que les requêtes de **notre** origine et 2 000 octets au plus ; l'API limite à 600 mesures par IP et par heure et écarte les robots connus ; les visites de l'équipe connectée ne sont pas comptées | `frontend/src/app/mesure/route.ts`, `audience/routes.py` |
| Fausser la recherche avec `%`, `_` ou une expression régulière | Le texte reçu passe en paramètre, puis par `compacter()`, qui ne garde que `a-z` et `0-9`, avant d'entrer dans un `LIKE` ou un `~` : aucun caractère spécial n'y arrive ; un mot fait de ponctuation seule est écarté (sinon `'%%'` trouverait tout) ; 6 mots au plus (testé avec `%`, `_`, `\`, `' OR 1=1 --`) (D-030) | `catalogue/service.py` (`_mot_present`) |
| Script injecté qui charge un programme d'ailleurs ou envoie les données de la page | **Politique de sécurité du contenu** (CSP) : scripts, images et connexions limités au site, pas de `<base>`, formulaires vers le site seulement, pas de cadre ni de plugin ; violations journalisées (`/csp-rapport`) ; vérifié avec une injection simulée (D-031) | `frontend/next.config.ts`, `src/app/csp-rapport/route.ts` |
| Introduire par mégarde du HTML non échappé | Règle ESLint `react/no-danger` : `dangerouslySetInnerHTML` interdit, l'intégration continue échoue (D-031) | `frontend/eslint.config.mjs` |
| Fichier piégé servi comme photo | CSP propre aux photos : `default-src 'none'; sandbox`, en plus de la vérification du format à l'envoi et de `nosniff` (D-031) | `caddy/Caddyfile` |
| Mot de passe d'un membre de l'équipe volé (hameçonnage, réutilisation) | **Double authentification** TOTP : sans le téléphone (ou un code de secours), le mot de passe ne suffit pas ; rappel « Protéger mon compte » tant qu'elle est désactivée (D-034) | `auth/totp.py`, `auth/double_auth.py` |
| Copie de la base volée, pour générer les codes | Secrets TOTP chiffrés (Fernet, clé dérivée de `JWT_CLE`, qui n'est pas dans la base) ; codes de secours en empreinte SHA-256 (D-034) | `auth/totp.py` (`chiffrer`) |
| Code TOTP intercepté puis rejoué, ou deviné | Anti-rejeu (`totp_dernier_pas`, verrou `FOR UPDATE`) ; 5 codes faux par compte et par quart d'heure : deviner prendrait environ 2 ans en moyenne, mot de passe déjà volé, et chaque essai s'affiche dans la page Sécurité (D-034) | `auth/double_auth.py`, `auth/routes.py` |
| Fuite d'informations techniques | Messages d'erreur génériques ; `/api/sante` ne donne jamais le détail d'une panne | `systeme/routes.py` |
| Pile d'appels, requête SQL ou chemin de fichier affiché après un bug | Filet global : toute exception imprévue répond **500 générique + référence d'incident** ; le détail part au journal technique sous la même référence, jamais au navigateur. Côté Next.js, seule l'empreinte (`digest`) de l'erreur serveur est montrée (D-035) | `core/erreurs.py`, `app/global-error.tsx`, `components/reference-erreur.tsx` |
| Bug déguisé en panne, panne passée sous silence | Exceptions attrapées **étroitement** (`RedisError`, pas `Exception`) : un bug remonte jusqu'au filet ; chaque panne Redis ou PostgreSQL est écrite au journal, une fois par minute au plus (D-035) | `core/limiteur.py`, `core/journalisation.py` |
| Blocage **définitif** d'une adresse ou d'un compte par un compteur Redis resté sans expiration | `EXPIRE … NX` à chaque requête : l'expiration est reposée si elle manque, la fenêtre n'est jamais prolongée (D-035) | `core/limiteur.py` (`_compter`) |
| Pièce justificative perdue, photo tronquée ou fichier orphelin après une erreur | Écriture atomique (`os.replace`) ; un fichier remplacé n'est effacé **qu'après** le commit, un nouveau fichier est effacé si la transaction est annulée (D-035) | `core/fichiers.py`, `erp/finances.py`, `catalogue/service.py` |
| Épuisement des connexions (API lente ou figée, corps de réponse jamais lus, sessions non rendues) | Délai sur chaque appel Next.js → API (10 s, 30 s pour les fichiers) ; corps lus ou annulés sur chaque chemin ; `get_db` annule puis ferme dans un `finally` ; pools fermés à l'arrêt (D-035) | `frontend/src/lib/api.ts`, `lib/session.ts`, `core/database.py`, `main.py` |
| Corps énorme envoyé à `/mesure` ou `/csp-rapport` pour saturer la mémoire | Taille annoncée (`Content-Length`) refusée **avant** la lecture, puis taille réelle vérifiée (D-035) | `frontend/src/app/mesure/route.ts`, `csp-rapport/route.ts` |
| Valeur arbitraire glissée dans l'adresse pour préremplir un formulaire (`/contact?sujet=…`) | Le paramètre n'est retenu que s'il figure dans la liste fermée des sujets (`sujetValide`), sinon ignoré ; l'API revalide de toute façon (`Literal`) (D-036) | `frontend/src/app/(boutique)/contact/sujets.ts`, `contact/schemas.py` |
| Valeur inventée dans l'adresse du guide (`?usage=cuisine`) ou fiche portable incohérente | Trois barrières : la page ignore une valeur hors liste (`lireReponses`), l'API la refuse (`Literal`, 422), la base aussi (`CHECK`), même pour un `INSERT` écrit à la main. Le guide public ne renvoie que `ProduitResume`, sans prix d'achat (D-039) | `lib/guide-portable.ts`, `catalogue/schemas.py`, migration `0010` |
| Guide « Votre portable » : script ou injection SQL dans l'adresse, cache rempli d'adresses inventées, réponse énorme (D-040) | Valeur hors liste ignorée avant affichage et avant le cache (135 combinaisons au plus) ; 422 à l'API avant toute requête ; React échappe le texte ; garde-fou de 60 résultats ; ni prix d'achat ni stock exact dans la réponse | `lib/guide-portable.ts`, `catalogue/routes.py`, `catalogue/service.py` (`PLAFOND_RESULTATS_GUIDE`), `tests/test_guide_portable.py` |
| Écoute ou modification du trafic (Wi-Fi public) | HTTPS obligatoire : HTTP redirigé (308), HSTS un an, cookies `Secure` (étape 6) | `caddy/Caddyfile` |
| Attaque directe de l'API, de la base ou de Redis | Rien n'est publié sauf Caddy (80, 443) ; API, base et Redis sur un réseau Docker interne sans accès Internet ; l'API répond 404 vue de l'extérieur | `docker-compose.prod.yml` |
| Site affiché dans un cadre piégé, type de fichier deviné | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, `Permissions-Policy` ; ni `Server` ni `X-Powered-By` | `caddy/Caddyfile`, `next.config.ts` |
| Démarrer la production avec un secret oublié | `${VAR:?…}` : `docker compose` refuse de démarrer et nomme la variable manquante | `docker-compose.prod.yml` |
| Vol ou fuite d'une sauvegarde | Archives chiffrées avec la clé **publique** age ; la clé privée n'est jamais sur le serveur ; fichiers en `600` | `sauvegarde/` (D-027) |
| Pirate du serveur qui efface aussi les sauvegardes | Copie distante avec `rclone copy` (jamais `sync`), clé d'accès sans droit de suppression conseillée | `sauvegarder.sh` |
| Code de l'API modifié par l'API elle-même | En production, le code appartient à root ; l'utilisateur de l'API n'écrit que dans `media/` et `pieces/` | `backend/Dockerfile` (cible `prod`) |

---

## 4. Créer le premier administrateur

Aucun compte n'existe au départ, et aucune route publique ne permet d'en créer un : il se crée en ligne de commande, sur le serveur.

```bash
docker compose exec backend python -m app.modules.auth.creer_admin
```

Le mot de passe est saisi sans s'afficher (`getpass`) : il n'apparaît ni à l'écran, ni dans l'historique du terminal.

Si l'administrateur (seul de son rôle) perd son téléphone **et** ses codes de secours, ou si `JWT_CLE` a changé, sa double authentification s'efface aussi depuis le serveur (D-034) :

```bash
docker compose exec backend python -m app.modules.auth.reinitialiser_double_auth admin@em2d.sn
```

Ses sessions sont fermées et l'action est journalisée (alerte dans la page Sécurité, sans auteur : c'est le serveur).

---

## 5. Limites connues (à traiter plus tard)

| Limite | Risque | Piste |
|---|---|---|
| Réponse de renouvellement perdue (coupure réseau), puis nouvel essai plus de 60 s après | La session est fermée comme si le jeton avait été volé : il faut se reconnecter | Accepté : rare, et c'est le prix de la détection de réutilisation (D-032) |
| Blocage volontaire d'un compte (5 faux mots de passe toutes les 15 min) | Le vrai titulaire ne peut plus se connecter pendant l'attaque | Visible dans la page Sécurité ; relâcher plus tard la limite pour les comptes protégés par la double authentification (D-033, D-034) |
| Pas de liste des sessions ouvertes dans l'interface | On ferme tout, ou rien, sauf la session en cours | Page « Mes appareils » (adresse IP, date) si le besoin apparaît : les données sont déjà dans `sessions_connexion` |
| Double authentification facultative | Un membre de l'équipe qui ne l'active pas reste protégé par son seul mot de passe | Rappel dans l'en-tête et colonne dans la page Utilisateurs ; la rendre obligatoire pour l'administrateur si besoin (D-034) |
| TOTP et hameçonnage en temps réel | Un faux site qui relaie aussitôt mot de passe **et** code ouvre une session | Passkeys (WebAuthn), liées au vrai nom de domaine (D-034) |
| Sauvegarde une fois par nuit | Une panne grave fait perdre la journée en cours | Archivage continu des journaux PostgreSQL si le volume le justifie |
| Pas de réinitialisation de mot de passe par e-mail | Un administrateur doit le faire | Avec l'envoi d'e-mails (service d'envoi à choisir) |
| E-mail des comptes clients non vérifié | Une commande peut être rattachée à la fiche d'un autre ; l'historique d'avant le compte reste masqué | Vérification d'e-mail avec l'envoi d'e-mails (D-018) |
| `/mesure` est public | Un script patient, qui change d'adresse IP, peut gonfler les visites | Ce sont des statistiques : le chiffre d'affaires reste celui des commandes. Détecter les pics anormaux si besoin |
| CSP avec `'unsafe-inline'` pour les scripts | Un script **en ligne** injecté s'exécuterait (mais ne pourrait rien charger ni envoyer ailleurs) | Nonces quand Next.js les permettra avec le prérendu partiel, ou SRI quand il ne sera plus expérimental (D-031) |
| Les pièces justificatives sont en clair sur le disque du serveur | Une copie du disque les expose (les **sauvegardes**, elles, sont chiffrées depuis l'étape 6) | Disque chiffré chez l'hébergeur, si proposé |

---

## 6. Mise en production (étape 6, D-027)

Le guide complet est [DEPLOIEMENT.md](DEPLOIEMENT.md). Liste de contrôle de sécurité :

- [x] `JWT_CLE` longue et aléatoire : obligatoire, le démarrage est refusé sinon.
- [x] `ENVIRONNEMENT=production` (cookies `Secure`, données de démonstration interdites) : fixé dans `docker-compose.prod.yml`.
- [x] HTTPS obligatoire (Caddy) ; le port 8000 de l'API n'est pas exposé.
- [x] `PROXIES_DE_CONFIANCE` : la valeur par défaut (réseaux privés) convient, car seul Next.js, sur le réseau interne, peut joindre l'API ; Caddy remplace l'en-tête `X-Forwarded-For` envoyé par le visiteur par son adresse réelle.
- [x] Mot de passe PostgreSQL obligatoire ; ports de la base et de Redis non exposés.
- [x] Sauvegardes chiffrées, restauration testée (vérifiée de bout en bout, D-027).
- [x] Dépendances sans faille connue : `npm audit --omit=dev` et `pip-audit -r requirements.txt` (0 le 2026-12-20). À relancer avant chaque mise à jour.
- [x] Politique de sécurité du contenu (CSP), vérifiée en build de production (D-031).
- [x] Connexion renforcée : échecs par compte, mots de passe faibles refusés, page Sécurité (D-033). Après le déploiement, consulter la page Sécurité chaque semaine.
- [x] Sessions révocables : déconnexion immédiate, rotation du jeton de renouvellement, détection de réutilisation (D-032). Au déploiement, tous les comptes se reconnectent une fois.
- [x] Double authentification disponible pour l'équipe, testée de bout en bout (D-034).
- [x] Erreurs et ressources (D-035) : 500 avec référence, détail au journal seulement ; fichiers liés aux transactions ; arrêt propre des conteneurs. En cas de signalement d'un client, chercher sa référence : `docker compose logs backend | grep <référence>` (ou `frontend` pour une référence de page).
- [ ] Après le déploiement : **l'activer sur le compte administrateur**, ranger ses codes de secours hors ligne (papier, gestionnaire de mots de passe), puis la faire activer par chaque membre de l'équipe (colonne de la page Utilisateurs).
- [ ] Sur le serveur : connexion SSH par clé seulement, root interdit, pare-feu, mises à jour automatiques (DEPLOIEMENT.md §4).
- [ ] Clé privée age en deux exemplaires hors du serveur (DEPLOIEMENT.md §5.3).
- [ ] Premier test de restauration sur le vrai serveur, puis chaque trimestre (DEPLOIEMENT.md §6.3).
