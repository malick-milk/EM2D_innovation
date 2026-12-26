#!/usr/bin/env bash
# Met à jour le poste de développement : récupère les dernières modifications (git pull)
# puis lance SEULEMENT la commande Docker nécessaire (D-038).
#
#   bash scripts/mettre_a_jour.sh          met à jour
#   bash scripts/mettre_a_jour.sh --essai  montre ce qui arriverait, sans rien changer
#   bash scripts/mettre_a_jour.sh --tout   reconstruit les deux images quoi qu'il arrive
#
# Le code est partagé avec les conteneurs (volumes de docker-compose.yml) et se recharge
# tout seul : la plupart des mises à jour ne demandent rien d'autre que le git pull.
#
#   Fichier modifié                             Action
#   backend/requirements*.txt, backend/Dockerfile   reconstruire l'image du backend
#   frontend/package*.json, frontend/Dockerfile     reconstruire l'image du frontend (-V)
#   docker-compose.yml                              recréer les conteneurs concernés
#   backend/migrations/versions/                    redémarrer le backend (alembic upgrade head)
#
# Les images sont aussi comparées aux fichiers de dépendances ACTUELS (empreintes gardées
# dans .git/em2d-images, jamais commitées) : une image construite avant une ancienne
# mise à jour est reconstruite même si ce git pull-ci ne touche pas ses dépendances.
#
# Variables pour les tests : COMPOSE (commande Docker Compose), ATTENTE_SANTE (secondes, 0 = ne pas attendre).
set -euo pipefail

COMPOSE=${COMPOSE:-docker compose}
ATTENTE_SANTE=${ATTENTE_SANTE:-120}
ESSAI=false
TOUT=false
for option in "$@"; do
  case "$option" in
    --essai) ESSAI=true ;;
    --tout) TOUT=true ;;
    *) echo "Usage : bash scripts/mettre_a_jour.sh [--essai] [--tout]" >&2; exit 2 ;;
  esac
done

# Toujours depuis la racine du dépôt, d'où que le script soit lancé
cd "$(dirname "$0")/.."

etape() { printf '\n\033[1m▸ %s\033[0m\n' "$1"; }
info()  { printf '  %s\n' "$1"; }
echec() { printf '\n\033[31m✗ %s\033[0m\n' "$1" >&2; exit 1; }

# $COMPOSE contient deux mots (« docker compose ») : on le découpe exprès.
compose() {
  # shellcheck disable=SC2086
  if $ESSAI; then info "(essai) $COMPOSE $*"; else $COMPOSE "$@"; fi
}

# --- 1. Vérifications : ne jamais mélanger une mise à jour avec un travail en cours ---------
etape "Vérifications"
branche=$(git rev-parse --abbrev-ref HEAD)
info "Branche : $branche"
if ! git diff --quiet || ! git diff --cached --quiet; then
  git status --short
  echec "Des fichiers suivis sont modifiés. Enregistrez-les (git commit) ou mettez-les de côté (git stash), puis relancez."
fi
# shellcheck disable=SC2086
$COMPOSE ls >/dev/null 2>&1 \
  || echec "Docker ne répond pas. Lancez Docker Desktop (ou le service docker), attendez qu'il soit prêt, puis relancez."
git rev-parse --abbrev-ref '@{u}' >/dev/null 2>&1 \
  || echec "La branche $branche n'a pas de branche distante associée (git push -u origin $branche)."

# --- 2. Récupérer les modifications ---------------------------------------------------------
etape "Récupération des modifications"
avant=$(git rev-parse HEAD)
git fetch --quiet
distante=$(git rev-parse '@{u}')
if [ "$avant" = "$distante" ]; then
  info "Déjà à jour ($(git log -1 --format='%h %s'))."
  fichiers=""
elif git merge-base --is-ancestor "$distante" "$avant"; then
  info "Rien à récupérer : vos commits locaux ne sont pas encore envoyés (git push)."
  fichiers=""
else
  if ! git merge-base --is-ancestor "$avant" "$distante"; then
    echec "Votre branche et la branche distante ont divergé (des commits locaux non envoyés). Faites git pull vous-même pour choisir comment les réunir."
  fi
  info "$(git rev-list --count "$avant..$distante") commit(s) à récupérer :"
  git log --format='    %h %s' "$avant..$distante"
  fichiers=$(git diff --name-only "$avant" "$distante")
  if $ESSAI; then
    info "(essai) git pull --ff-only"
  else
    # --ff-only : avance simplement la branche, sans jamais créer de fusion surprise
    git pull --ff-only --quiet
  fi
fi

# --- 3. Décider ce qu'il faut faire ---------------------------------------------------------
# <<< plutôt qu'un tube : avec pipefail, grep -q qui s'arrête tôt peut faire échouer printf
touche() { grep -Eq "$1" <<<"$fichiers"; }
reconstruire_backend=false; reconstruire_frontend=false; compose_modifie=false; migration=false
touche '^backend/(requirements[^/]*\.txt|Dockerfile)$' && reconstruire_backend=true
touche '^frontend/(package(-lock)?\.json|Dockerfile)$' && reconstruire_frontend=true

# Empreinte des fichiers qui définissent une image : l'identifiant git de chacun (git
# hash-object, le même sous Bash et PowerShell). Gardée après chaque mise à jour réussie.
DOSSIER_EMPREINTES=$(git rev-parse --git-path em2d-images)
empreinte() { git ls-files -z -- "$@" | xargs -0 git hash-object -- | tr '\n' ' '; }
EMPREINTE_BACKEND=$(empreinte backend/Dockerfile 'backend/requirements*.txt')
EMPREINTE_FRONTEND=$(empreinte frontend/Dockerfile 'frontend/package*.json')
image_a_jour() { [ "$(cat "$DOSSIER_EMPREINTES/$1" 2>/dev/null)" = "$2" ]; }
image_a_jour backend "$EMPREINTE_BACKEND" || reconstruire_backend=true
image_a_jour frontend "$EMPREINTE_FRONTEND" || reconstruire_frontend=true
if $TOUT; then reconstruire_backend=true; reconstruire_frontend=true; fi
[ -d "$DOSSIER_EMPREINTES" ] || premiere_fois=true
touche '^docker-compose\.yml$' && compose_modifie=true
touche '^backend/migrations/versions/' && migration=true

etape "Mise à jour des conteneurs"
if [ "${premiere_fois:-false}" = true ] && ! $TOUT; then
  info "Première utilisation : les images sont reconstruites une fois, pour être sûr qu'elles"
  info "correspondent aux fichiers actuels (quelques minutes ; ensuite, seulement si besoin)."
fi
rien_a_faire=true
if $reconstruire_backend; then
  info "Image du backend à reconstruire (dépendances ou Dockerfile changés depuis sa construction)."
  compose up -d --build backend \
    || echec "La construction de l'image a échoué (voir ci-dessus). Souvent : pas d'accès Internet pour télécharger les bibliothèques. Les conteneurs en place n'ont pas été touchés ; relancez le script une fois le problème réglé."
  rien_a_faire=false
fi
if $reconstruire_frontend; then
  # -V (--renew-anon-volumes) : le volume anonyme /app/node_modules survivrait sinon à la
  # reconstruction et garderait les ANCIENS modules
  info "Image du frontend à reconstruire (dépendances ou Dockerfile changés), avec -V."
  compose up -d --build -V frontend \
    || echec "La construction de l'image a échoué (voir ci-dessus). Souvent : pas d'accès Internet pour télécharger les bibliothèques. Les conteneurs en place n'ont pas été touchés ; relancez le script une fois le problème réglé."
  rien_a_faire=false
fi
if $compose_modifie; then
  info "docker-compose.yml modifié : Docker Compose recrée les conteneurs concernés."
  rien_a_faire=false
fi
if $migration && ! $reconstruire_backend; then
  # Les migrations s'appliquent au démarrage du backend (alembic upgrade head, Dockerfile)
  info "Nouvelle migration de la base : redémarrage du backend."
  compose restart backend
  rien_a_faire=false
fi
$rien_a_faire && info "Seulement du code : le rechargement à chaud s'en charge, rien à reconstruire."

# Démarre ce qui serait arrêté et applique docker-compose.yml ; ne fait rien si tout tourne
compose up -d

# --- 4. Attendre que l'API réponde ----------------------------------------------------------
if ! $ESSAI && [ "$ATTENTE_SANTE" -gt 0 ]; then
  etape "Santé de l'API"
  conteneur=$($COMPOSE ps -q backend)
  for ((s = 0; s < ATTENTE_SANTE; s += 2)); do
    etat=$(docker inspect -f '{{.State.Health.Status}}' "$conteneur" 2>/dev/null || echo absent)
    [ "$etat" = healthy ] && break
    sleep 2
  done
  if [ "$etat" != healthy ]; then
    $COMPOSE logs --tail 30 backend >&2 || true
    echec "L'API n'est pas prête après ${ATTENTE_SANTE} s (état : $etat). Lisez le journal ci-dessus."
  fi
  info "API prête."
fi

# Les images correspondent maintenant aux fichiers : on garde leurs empreintes
if ! $ESSAI; then
  mkdir -p "$DOSSIER_EMPREINTES"
  printf '%s' "$EMPREINTE_BACKEND" > "$DOSSIER_EMPREINTES/backend"
  printf '%s' "$EMPREINTE_FRONTEND" > "$DOSSIER_EMPREINTES/frontend"
fi

etape "Terminé"
info "Site : http://localhost:3000   API : http://localhost:8000/docs"
