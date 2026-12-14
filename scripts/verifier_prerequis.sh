#!/usr/bin/env bash
# Vérifie que les prérequis du projet EM2D Innovation sont installés.
# Usage : bash scripts/verifier_prerequis.sh

manquants=0

ok()       { printf '  [OK]          %-16s %s\n' "$1" "$2"; }
manquant() { printf '  [MANQUANT]    %-16s %s\n' "$1" "$2"; manquants=$((manquants + 1)); }
averifier(){ printf '  [A VERIFIER]  %-16s %s\n' "$1" "$2"; }

# Compare deux versions "X.Y" : renvoie 0 si $1 >= $2
version_ge() {
  [ "$(printf '%s\n%s\n' "$2" "$1" | sort -V | head -n1)" = "$2" ]
}

echo "Vérification des prérequis EM2D Innovation"
echo

# Git
if command -v git >/dev/null 2>&1; then
  ok "Git" "$(git --version | awk '{print $3}')"
  [ -z "$(git config --global user.email)" ] && averifier "Git config" "user.email non configuré"
else
  manquant "Git" "voir docs/PREREQUIS_INSTALLATION.md §1"
fi

# Python (python3 puis python)
PY=""
for candidat in python3 python; do
  if command -v "$candidat" >/dev/null 2>&1 && "$candidat" -c 'import sys' >/dev/null 2>&1; then
    PY="$candidat"; break
  fi
done
if [ -n "$PY" ]; then
  v=$("$PY" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
  if version_ge "$v" "3.12"; then ok "Python" "$v ($PY)"; else manquant "Python" "$v trouvé, 3.12 minimum requis"; fi
  if "$PY" -m venv --help >/dev/null 2>&1; then ok "venv" "disponible"; else manquant "venv" "installer python3-venv"; fi
else
  manquant "Python" "voir §2"
fi

# Node.js / npm
if command -v node >/dev/null 2>&1; then
  v=$(node --version | sed 's/^v//')
  if version_ge "$v" "22"; then ok "Node.js" "$v"; else manquant "Node.js" "$v trouvé, 22 minimum requis"; fi
else
  manquant "Node.js" "voir §3"
fi
if command -v npm >/dev/null 2>&1; then ok "npm" "$(npm --version)"; else manquant "npm" "livré avec Node.js"; fi

# Docker
if command -v docker >/dev/null 2>&1; then
  ok "Docker" "$(docker --version | awk '{print $3}' | tr -d ',')"
  if docker compose version >/dev/null 2>&1; then
    ok "Docker Compose" "$(docker compose version --short 2>/dev/null)"
  else
    manquant "Docker Compose" "plugin 'docker compose' absent"
  fi
  if docker info >/dev/null 2>&1; then
    ok "Docker service" "en marche"
  else
    averifier "Docker service" "installé mais pas démarré (lancer Docker Desktop)"
  fi
else
  manquant "Docker" "voir §4"
fi

# VS Code (facultatif pour le script)
if command -v code >/dev/null 2>&1; then
  ok "VS Code" "$(code --version 2>/dev/null | head -n1)"
else
  averifier "VS Code" "commande 'code' introuvable (normal si non ajoutée au PATH)"
fi

echo
if [ "$manquants" -eq 0 ]; then
  echo "Tout est prêt."
else
  echo "$manquants élément(s) manquant(s). Voir docs/PREREQUIS_INSTALLATION.md"
  exit 1
fi
