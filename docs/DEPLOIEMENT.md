# Mise en production d'EM2D Innovation (étape 6, D-027)

Ce guide met la V1 en ligne sur un serveur à soi, de zéro jusqu'au premier test de restauration. Il se suit dans l'ordre. Compter une demi-journée la première fois.

> Tout ce qui est décrit ici a été exécuté de bout en bout sur une copie de la production (en local, `DOMAINE=localhost`) : démarrage, HTTPS, création de l'administrateur, produit avec photo, dépense avec pièce, sauvegarde, test de restauration, destruction complète puis restauration.

---

## 1. Vue d'ensemble

```mermaid
flowchart LR
    V[Visiteur] -->|HTTPS 443| C[Caddy<br/>certificat Let's Encrypt]
    C -->|/media/*| M[(photos<br/>lecture seule)]
    C -->|tout le reste| F[Next.js]
    F -->|réseau interne| A[API FastAPI]
    A --> P[(PostgreSQL)]
    A --> R[(Redis)]
    S[Sauvegarde<br/>chaque nuit] -->|pg_dump + fichiers<br/>chiffrés avec age| D[(sauvegardes/)]
    S -.->|copie| X[(stockage distant)]
```

| Service | Rôle | Joignable depuis Internet ? |
|---|---|---|
| `caddy` | HTTPS automatique, redirection HTTP → HTTPS, en-têtes de sécurité, photos | **Oui, seul** (ports 80 et 443) |
| `frontend` | Site Next.js (boutique + back-office) | Non : seulement par Caddy |
| `backend` | API FastAPI | Non : seulement par Next.js, sur un réseau interne |
| `db`, `redis` | Base de données, limiteur | Non : réseau interne sans accès Internet |
| `sauvegarde` | Sauvegarde quotidienne chiffrée, copie hors du serveur | Non (accès sortant seul) |

L'API n'est **pas publiée** : le navigateur ne lui parle jamais directement (tout passe par les Server Actions de Next.js), sauf pour les photos, que Caddy sert lui-même.

---

## 2. Ce qu'il faut avant de commencer

| Élément | Recommandation | Pourquoi |
|---|---|---|
| Un serveur (VPS) | Ubuntu 24.04 LTS, 2 processeurs, **4 Go de mémoire**, 40 Go de disque | La construction du site (`next build`) demande de la mémoire ; avec 2 Go, ajouter un fichier d'échange (§4.4) |
| Où ? | Un centre de données proche (Europe de l'Ouest ou Afrique de l'Ouest) | Temps de réponse depuis Dakar |
| Un nom de domaine | `em2d.sn` (registre .sn : NIC Sénégal, via un bureau d'enregistrement agréé) ou un `.com` | L'adresse du site, et le certificat HTTPS |
| Un stockage distant | Un « bucket » privé compatible S3, chez un autre fournisseur que le serveur | Si le serveur disparaît, les sauvegardes ne disparaissent pas avec lui |
| Une clé USB ou un gestionnaire de mots de passe | — | Pour la clé privée des sauvegardes (§5.3) |

---

## 3. Nom de domaine et DNS

Chez le bureau d'enregistrement du domaine, créer deux enregistrements qui pointent vers l'adresse IP du serveur :

| Type | Nom | Valeur |
|---|---|---|
| `A` | `@` (le domaine lui-même) | adresse IPv4 du serveur |
| `A` | `www` | adresse IPv4 du serveur |

Si le serveur a une IPv6, ajouter les mêmes en `AAAA`. Vérifier depuis son PC (la propagation peut prendre de quelques minutes à quelques heures) :

```bash
nslookup em2d.sn
```

**Les DNS doivent pointer vers le serveur avant le premier démarrage** : Caddy demande le certificat à Let's Encrypt, qui vérifie que le domaine mène bien à ce serveur.

---

## 4. Préparer le serveur

### 4.1 Un utilisateur à soi, connexion par clé SSH

Depuis son PC (PowerShell ou terminal), créer une clé si on n'en a pas, puis l'envoyer au serveur :

```bash
ssh-keygen -t ed25519
ssh root@ADRESSE_IP
```

Sur le serveur :

```bash
adduser em2d
usermod -aG sudo em2d
mkdir -p /home/em2d/.ssh && cp ~/.ssh/authorized_keys /home/em2d/.ssh/ && chown -R em2d:em2d /home/em2d/.ssh
```

Vérifier dans un **second** terminal que `ssh em2d@ADRESSE_IP` fonctionne, puis interdire la connexion par mot de passe et celle de root, dans `/etc/ssh/sshd_config` :

```
PasswordAuthentication no
PermitRootLogin no
```

```bash
sudo systemctl restart ssh
```

### 4.2 Pare-feu et mises à jour de sécurité automatiques

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443
sudo ufw enable
sudo apt update && sudo apt install -y unattended-upgrades
sudo dpkg-reconfigure -plow unattended-upgrades
```

> Docker ouvre lui-même les ports qu'un conteneur publie, sans passer par `ufw`. Ici, seul Caddy publie des ports (80 et 443) : c'est voulu. Ne jamais ajouter de `ports:` aux autres services de `docker-compose.prod.yml`.

### 4.3 Docker

Suivre la page officielle « Install Docker Engine on Ubuntu » (docs.docker.com), méthode « apt repository ». En résumé :

```bash
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker em2d
```

Se déconnecter puis se reconnecter, et vérifier : `docker compose version`.

### 4.4 Fichier d'échange (serveur à 2 Go de mémoire seulement)

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

---

## 5. Installer EM2D

### 5.1 Le code

```bash
git clone https://github.com/malick-milk/EM2D_innovation.git ~/em2d
cd ~/em2d
```

### 5.2 Les secrets

```bash
cp .env.example .env
chmod 600 .env
python3 -c "import secrets; print(secrets.token_urlsafe(24))"
python3 -c "import secrets; print(secrets.token_urlsafe(48))"
```

Dans `.env`, décommenter et remplir : `DOMAINE`, `EMAIL_ACME`, `POSTGRES_PASSWORD` (premier nombre aléatoire), `JWT_CLE` (second), et les coordonnées `ENTREPRISE_*`. Laisser `ENTREPRISE_NINEA` et `ENTREPRISE_RCCM` **vides** tant que l'entreprise n'est pas immatriculée : aucune facture ne sera émise (D-021), les commandes livrées attendront dans « Factures ».

Un oubli ne passe pas inaperçu : `docker compose` refuse de démarrer et dit quelle variable manque.

### 5.3 La paire de clés des sauvegardes

Les sauvegardes sont chiffrées avec **age** et une paire de clés :

- la clé **publique** (`age1…`) va dans `.env` : le serveur peut chiffrer ;
- la clé **privée** (`AGE-SECRET-KEY-…`) ne reste **jamais** sur le serveur : elle seule permet de relire une sauvegarde. Si le serveur est piraté, les archives (et leurs copies distantes) restent illisibles.

```bash
docker build -t em2d-sauvegarde ./sauvegarde
docker run --rm em2d-sauvegarde age-keygen
```

(On passe par `docker` directement : `docker compose` refuserait de démarrer tant que `AGE_DESTINATAIRE` n'est pas dans `.env`, ce qui est justement ce qu'on fabrique.) La commande affiche la clé publique, puis trois lignes. Copier la ligne `AGE-SECRET-KEY-…` **hors du serveur** : dans un gestionnaire de mots de passe **et** sur une clé USB rangée à part (une seule copie perdue = sauvegardes perdues). Mettre la ligne `public key: age1…` dans `.env` (`AGE_DESTINATAIRE=age1…`). Puis effacer le terminal : `clear`.

### 5.4 Premier démarrage

```bash
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

La première construction prend plusieurs minutes. Ne pas ajouter `--wait` : la sauvegarde n'est « en bonne santé » qu'après sa première sauvegarde. Suivre l'obtention du certificat :

```bash
docker compose -f docker-compose.prod.yml logs -f caddy
```

Une ligne `certificate obtained successfully` : le site répond en HTTPS sur `https://DOMAINE`.

### 5.5 Le premier administrateur

```bash
docker compose -f docker-compose.prod.yml exec backend python -m app.modules.auth.creer_admin
```

Puis se connecter sur `https://DOMAINE/admin`, créer les comptes de l'équipe (Utilisateurs), les catégories, les zones de livraison et les produits. Les données de démonstration sont **refusées** en production.

---

## 6. Sauvegardes

### 6.1 Ce qui est sauvegardé, et quand

Chaque nuit à `HEURE_SAUVEGARDE` (02:30 par défaut, heure de Dakar), le service `sauvegarde` écrit dans `~/em2d/sauvegardes/quotidien/` une archive `em2d-AAAA-MM-JJ_HHMM.tar.age` qui contient :

| Fichier | Contenu |
|---|---|
| `base.dump` | toute la base (`pg_dump`, format « custom ») |
| `fichiers.tar` | photos produits et pièces justificatives |
| `manifeste.txt` | version du schéma, lignes par table, nombre de fichiers : le témoin du test de restauration |
| `sommes.sha256` | empreintes, pour détecter une archive abîmée |

Le 1er du mois, une copie va dans `mensuel/`. Rotation : 14 jours pour les quotidiennes, 12 mois pour les mensuelles (`CONSERVER_JOURS`, `CONSERVER_MOIS`).

Juste après la sauvegarde, `purger.sh` supprime les mesures d'audience de plus de 13 mois (D-029) et l'écrit au journal (« Purge : N mesure(s) … »). Pour la lancer à la main : `docker compose -f docker-compose.prod.yml exec sauvegarde purger.sh`.

Faire la première sauvegarde tout de suite, à la main :

```bash
docker compose -f docker-compose.prod.yml exec sauvegarde sauvegarder.sh
```

### 6.2 Copie hors du serveur (fortement recommandée)

Sans copie distante, un disque perdu ou un compte d'hébergement fermé emporte la boutique **et** ses sauvegardes. Le journal le rappelle chaque nuit (« ATTENTION : pas de copie hors du serveur »).

1. Chez un fournisseur de stockage compatible S3 (pas le même que le serveur), créer un bucket **privé** et une clé d'accès limitée à ce bucket, si possible **sans droit de suppression**.
2. Copier l'exemple et le remplir :
   ```bash
   cp .env.sauvegarde.example .env.sauvegarde && chmod 600 .env.sauvegarde
   ```
3. Dans `.env` : `RCLONE_DESTINATION=distant:nom-du-bucket`.
4. Redémarrer le service et tester :
   ```bash
   docker compose -f docker-compose.prod.yml up -d sauvegarde
   docker compose -f docker-compose.prod.yml exec sauvegarde sauvegarder.sh
   ```

La copie utilise `rclone copy` et non `sync` : effacer les archives du serveur n'efface **pas** les copies distantes. Régler la durée de conservation chez le fournisseur (règle de « cycle de vie » du bucket, par exemple 90 jours).

### 6.3 Test de restauration (chaque trimestre, cahier 6.2)

Une sauvegarde jamais relue n'est qu'un espoir. Le test déchiffre la dernière archive, vérifie les empreintes, la restaure dans une base **temporaire** (la production n'est pas touchée), compare avec le manifeste, puis supprime la base temporaire.

Copier la clé privée sur le serveur le temps du test, dans un fichier lisible par soi seul :

```bash
nano ~/cle-em2d.txt && chmod 600 ~/cle-em2d.txt
docker compose -f docker-compose.prod.yml run --rm -v ~/cle-em2d.txt:/cle.txt:ro sauvegarde tester_restauration.sh
shred -u ~/cle-em2d.txt
```

Résultat attendu (exemple du test réel) :

```
Archive déchiffrée, sommes de contrôle correctes
Base restaurée dans em2d_test_restauration
Schéma : 0005 (identique)
Tables : 25 tables, 39 lignes (identiques)
Fichiers : 2 (identiques)
RESTAURATION TESTÉE AVEC SUCCÈS : em2d-2026-12-17_0936.tar.age
```

Une mauvaise clé ou une archive abîmée font échouer le test avec un message clair (vérifié). Noter la date du test dans le tableau §10.

---

## 7. Restauration après un incident

À n'utiliser qu'en cas de perte réelle (serveur détruit, données effacées par erreur) : **tout ce qui a été saisi depuis la sauvegarde est perdu**.

1. Sur un serveur neuf, refaire §4 et §5.1 à §5.4 (même `.env`, sans recréer d'administrateur), puis récupérer l'archive depuis le stockage distant dans `~/em2d/sauvegardes/quotidien/`.
2. Arrêter tout ce qui utilise la base :
   ```bash
   docker compose -f docker-compose.prod.yml stop caddy frontend backend sauvegarde
   ```
3. Restaurer (la commande demande de taper `RESTAURER`) :
   ```bash
   docker compose -f docker-compose.prod.yml run --rm -v ~/cle-em2d.txt:/cle.txt:ro restauration /sauvegardes/quotidien/em2d-AAAA-MM-JJ_HHMM.tar.age
   ```
4. Relancer, vérifier le site, effacer la clé :
   ```bash
   docker compose -f docker-compose.prod.yml up -d
   shred -u ~/cle-em2d.txt
   ```

Au démarrage, l'API applique les migrations manquantes (`alembic upgrade head`) : une sauvegarde faite avant une mise à jour se restaure sur la version récente du code.

---

## 8. Mettre à jour le site

```bash
cd ~/em2d
docker compose -f docker-compose.prod.yml exec sauvegarde sauvegarder.sh
git pull
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml ps
```

La sauvegarde **avant** la mise à jour permet de revenir en arrière. Les migrations de base s'appliquent toutes seules au redémarrage de l'API. Ne déployer que ce qui est sur `main` avec une **coche verte** dans l'onglet « Actions » de GitHub (intégration continue, D-027).

`--build` est indispensable : quand `requirements.txt` ou `package.json` change (par exemple `segno` et `cryptography`, ajoutés pour la double authentification, D-034), seule une reconstruction de l'image installe les nouvelles bibliothèques. Sans elle, l'API refuse de démarrer (`ModuleNotFoundError`).

Après la mise à jour qui apporte D-034 : se connecter, ouvrir **Mon compte** et activer la double authentification du compte administrateur (SECURITY_GUIDE.md §6).

---

## 9. Surveiller

| Quoi | Commande | Signal d'alerte |
|---|---|---|
| État des services | `docker compose -f docker-compose.prod.yml ps` | un service `unhealthy` ou `restarting` |
| Sauvegarde de la nuit | `docker compose -f docker-compose.prod.yml logs --tail 20 sauvegarde` | `ÉCHEC`, ou `sauvegarde` en `unhealthy` (aucune réussite depuis 26 h) |
| Erreurs du site | `docker compose -f docker-compose.prod.yml logs --tail 50 frontend backend` | `Catalogue indisponible`, traces d'erreur |
| Incidents de l'API (D-035) | `docker compose -f docker-compose.prod.yml logs backend \| grep -E "ERROR\|WARNING"` | `Incident … erreur inattendue` (un bug, avec sa pile d'appels) ; `base de données indisponible` ou `Redis indisponible` répétés |
| Erreur signalée par un client | `docker compose -f docker-compose.prod.yml logs backend \| grep -A 30 <référence>` (référence à 8 caractères, message de l'API) ou `logs frontend \| grep -B 5 -A 30 <référence>` (référence en chiffres, page « Réessayer ») | la pile d'appels qui explique l'erreur |
| Politique de sécurité (CSP) | `docker compose -f docker-compose.prod.yml logs frontend \| grep "CSP bloquée"` | Des lignes répétées sur une même page : une ressource légitime est bloquée (à ajouter à la politique, D-031) ; isolées et venant d'extensions du navigateur : sans gravité |
| Espace disque | `df -h /` | plus de 80 % utilisés |
| Disponibilité vue de l'extérieur | un service gratuit de surveillance qui appelle `https://DOMAINE` toutes les 5 minutes | alerte par e-mail ou SMS |

Les journaux Docker sont plafonnés (3 × 10 Mo par service) : ils ne rempliront pas le disque.

**Niveau du journal technique** : `JOURNAL_NIVEAU=DEBUG` dans `.env` puis `docker compose -f docker-compose.prod.yml up -d backend` le temps d'une enquête, et retour à `INFO` ensuite (le niveau DEBUG est bavard).

**Arrêt propre** : `docker compose stop` envoie SIGTERM au processus n° 1 du conteneur. Les commandes de l'API commencent par `exec uvicorn` pour qu'uvicorn **soit** ce processus : il termine les requêtes en cours puis ferme PostgreSQL et Redis (ligne `Arrêt : connexions PostgreSQL et Redis fermées` dans le journal). Sans `exec`, c'est `sh` qui reçoit le signal, ne le transmet pas, et Docker tue tout au bout de 10 secondes (D-035).

---

## 10. Liste de contrôle de mise en ligne

- [ ] DNS `@` et `www` vers le serveur (§3)
- [ ] Connexion SSH par clé, mot de passe et root interdits, pare-feu actif (§4)
- [ ] `.env` rempli, `chmod 600`, secrets générés aléatoirement (§5.2)
- [ ] Clé privée age hors du serveur, en deux exemplaires (§5.3)
- [ ] `https://DOMAINE` répond, `http://` redirige vers `https://` (§5.4)
- [ ] Administrateur créé, comptes de l'équipe créés (§5.5)
- [ ] Première sauvegarde faite à la main (§6.1)
- [ ] Copie distante configurée et vérifiée chez le fournisseur (§6.2)
- [ ] **Premier test de restauration réussi** (§6.3)
- [ ] Surveillance extérieure active (§9)
- [ ] NINEA et RCCM dans `.env` dès l'immatriculation, puis `up -d` (factures, D-021)

| Date | Test de restauration | Archive testée | Fait par |
|---|---|---|---|
| | | | |
