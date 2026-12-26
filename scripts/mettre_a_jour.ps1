# Met à jour le poste de développement (Windows) : récupère les dernières modifications
# (git pull) puis lance SEULEMENT la commande Docker nécessaire (D-038).
# Même logique que scripts/mettre_a_jour.sh.
#
#   powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1          met à jour
#   powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1 -Essai   montre ce qui arriverait
#
#   Fichier modifié                                  Action
#   backend/requirements*.txt, backend/Dockerfile    reconstruire l'image du backend
#   frontend/package*.json, frontend/Dockerfile      reconstruire l'image du frontend (-V)
#   docker-compose.yml                               recréer les conteneurs concernés
#   backend/migrations/versions/                     redémarrer le backend (alembic upgrade head)
#
# Variables pour les tests : $env:COMPOSE (commande Docker Compose), $env:ATTENTE_SANTE (secondes, 0 = ne pas attendre).
param([switch]$Essai)

# Pas de $ErrorActionPreference = "Stop" : sous Windows PowerShell 5.1, il transformerait le
# simple « 2>$null » d'une commande git en erreur fatale. On teste $LASTEXITCODE à la place.
[Console]::OutputEncoding = [Text.Encoding]::UTF8   # accents des messages de git

$Compose = if ($env:COMPOSE) { $env:COMPOSE } else { "docker compose" }
$AttenteSante = if ($env:ATTENTE_SANTE) { [int]$env:ATTENTE_SANTE } else { 120 }

# Toujours depuis la racine du dépôt, d'où que le script soit lancé
Set-Location (Split-Path -Parent $PSScriptRoot)

function Etape($texte) { Write-Host "`n> $texte" -ForegroundColor Cyan }
function Info($texte)  { Write-Host "  $texte" }
function Echec($texte) { Write-Host "`nx $texte" -ForegroundColor Red; exit 1 }

# Lance une commande externe et s'arrête si elle échoue (PowerShell ne le fait pas seul)
function Lancer([string]$commande, [string[]]$arguments) {
    & $commande @arguments
    if ($LASTEXITCODE -ne 0) { Echec "Échec de : $commande $($arguments -join ' ')" }
}

function DockerCompose([string[]]$arguments) {
    if ($Essai) { Info "(essai) $Compose $($arguments -join ' ')"; return }
    $mots = $Compose -split ' '                      # « docker compose » = commande + 1er argument
    Lancer $mots[0] (@($mots | Select-Object -Skip 1) + $arguments)
}

# --- 1. Vérifications : ne jamais mélanger une mise à jour avec un travail en cours ---------
Etape "Vérifications"
$branche = git rev-parse --abbrev-ref HEAD
Info "Branche : $branche"
git diff --quiet; $modifie = $LASTEXITCODE -ne 0
git diff --cached --quiet; $indexe = $LASTEXITCODE -ne 0
if ($modifie -or $indexe) {
    git status --short
    Echec "Des fichiers suivis sont modifiés. Enregistrez-les (git commit) ou mettez-les de côté (git stash), puis relancez."
}
$motsCompose = $Compose -split ' '
& $motsCompose[0] (@($motsCompose | Select-Object -Skip 1) + @("ls")) 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Echec "Docker ne répond pas. Lancez Docker Desktop, attendez qu'il soit prêt, puis relancez." }
git rev-parse --abbrev-ref "@{u}" 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) { Echec "La branche $branche n'a pas de branche distante associée (git push -u origin $branche)." }

# --- 2. Récupérer les modifications ---------------------------------------------------------
Etape "Récupération des modifications"
$avant = git rev-parse HEAD
Lancer git @("fetch", "--quiet")
$distante = git rev-parse "@{u}"
$fichiers = @()
if ($avant -eq $distante) {
    Info "Déjà à jour ($(git log -1 --format='%h %s'))."
} else {
    git merge-base --is-ancestor $distante $avant
    if ($LASTEXITCODE -eq 0) {
        Info "Rien à récupérer : vos commits locaux ne sont pas encore envoyés (git push)."
    } else {
        git merge-base --is-ancestor $avant $distante
        if ($LASTEXITCODE -ne 0) {
            Echec "Votre branche et la branche distante ont divergé (des commits locaux non envoyés). Faites git pull vous-même pour choisir comment les réunir."
        }
        Info "$(git rev-list --count "$avant..$distante") commit(s) à récupérer :"
        git log --format="    %h %s" "$avant..$distante"
        $fichiers = @(git diff --name-only $avant $distante)
        if ($Essai) { Info "(essai) git pull --ff-only" }
        else { Lancer git @("pull", "--ff-only", "--quiet") }   # avance simplement, sans fusion surprise
    }
}

# --- 3. Décider ce qu'il faut faire ---------------------------------------------------------
function Touche($motif) { [bool]($fichiers | Where-Object { $_ -match $motif }) }
$reconstruireBackend  = Touche '^backend/(requirements[^/]*\.txt|Dockerfile)$'
$reconstruireFrontend = Touche '^frontend/(package(-lock)?\.json|Dockerfile)$'
$composeModifie       = Touche '^docker-compose\.yml$'
$migration            = Touche '^backend/migrations/versions/'

Etape "Mise à jour des conteneurs"
$rienAFaire = $true
if ($reconstruireBackend) {
    Info "Dépendances ou Dockerfile du backend modifiés : reconstruction de l'image."
    DockerCompose @("up", "-d", "--build", "backend"); $rienAFaire = $false
}
if ($reconstruireFrontend) {
    # -V : le volume anonyme /app/node_modules garderait sinon les ANCIENS modules
    Info "Dépendances ou Dockerfile du frontend modifiés : reconstruction de l'image (-V)."
    DockerCompose @("up", "-d", "--build", "-V", "frontend"); $rienAFaire = $false
}
if ($composeModifie) {
    Info "docker-compose.yml modifié : Docker Compose recrée les conteneurs concernés."
    $rienAFaire = $false
}
if ($migration -and -not $reconstruireBackend) {
    Info "Nouvelle migration de la base : redémarrage du backend."
    DockerCompose @("restart", "backend"); $rienAFaire = $false
}
if ($rienAFaire) { Info "Seulement du code : le rechargement à chaud s'en charge, rien à reconstruire." }

# Démarre ce qui serait arrêté et applique docker-compose.yml ; ne fait rien si tout tourne
DockerCompose @("up", "-d")

# --- 4. Attendre que l'API réponde ----------------------------------------------------------
if (-not $Essai -and $AttenteSante -gt 0) {
    Etape "Santé de l'API"
    $mots = $Compose -split ' '
    $conteneur = & $mots[0] (@($mots | Select-Object -Skip 1) + @("ps", "-q", "backend"))
    $etat = "absent"
    for ($s = 0; $s -lt $AttenteSante; $s += 2) {
        $etat = docker inspect -f '{{.State.Health.Status}}' $conteneur 2>$null
        if ($etat -eq "healthy") { break }
        Start-Sleep -Seconds 2
    }
    if ($etat -ne "healthy") {
        & $mots[0] (@($mots | Select-Object -Skip 1) + @("logs", "--tail", "30", "backend"))
        Echec "L'API n'est pas prête après $AttenteSante s (état : $etat). Lisez le journal ci-dessus."
    }
    Info "API prête."
}

Etape "Terminé"
Info "Site : http://localhost:3000   API : http://localhost:8000/docs"
