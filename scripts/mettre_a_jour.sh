#!/usr/bin/env bash
# Met à jour le poste de développement : récupère les dernières modifications (git pull)
# puis lance SEULEMENT la commande Docker nécessaire (D-038).
#
#   bash scripts/mettre_a_jour.sh          met à jour
#   bash scripts/mettre_a_jour.sh --essai  montre ce qui arriverait, sans rien changer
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
# Variables pour les tests : COMPOSE (commande Docker Compose), ATTENTE_SANTE (secondes, 0 = ne pas attendre).
set -euo pipefail

COMPOSE=${COMPOSE:-docker compose}
ATTENTE_SANTE=${ATTENTE_SANTE:-120}
ESSAI=false
case "${1:-}" in
  --essai) ESSAI=true ;;
  "") ;;
  *) echo "Usage : bash scripts/mettre_a_jour.sh [--essai]" >&2; exit 2 ;;
esac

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
touche '^docker-compose\.yml$' && compose_modifie=true
touche '^backend/migrations/versions/' && migration=true

etape "Mise à jour des conteneurs"
rien_a_faire=true
if $reconstruire_backend; then
  info "Dépendances ou Dockerfile du backend modifiés : reconstruction de l'image."
  compose up -d --build backend
  rien_a_faire=false
fi
if $reconstruire_frontend; then
  # -V (--renew-anon-volumes) : le volume anonyme /app/node_modules survivrait sinon à la
  # reconstruction et garderait les ANCIENS modules
  info "Dépendances ou Dockerfile du frontend modifiés : reconstruction de l'image (-V)."
  compose up -d --build -V frontend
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

etape "Terminé"
info "Site : http://localhost:3000   API : http://localhost:8000/docs"
