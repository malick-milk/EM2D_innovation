# Met à jour le poste de développement (Windows) : récupère les dernières modifications
# (git pull) puis lance SEULEMENT la commande Docker nécessaire (D-038).
# Même logique que scripts/mettre_a_jour.sh.
#
#   powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1          met à jour
#   powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1 -Essai   montre ce qui arriverait
#   powershell -ExecutionPolicy Bypass -File scripts\mettre_a_jour.ps1 -Tout    reconstruit les deux images
#
#   Fichier modifié                                  Action
#   backend/requirements*.txt, backend/Dockerfile    reconstruire l'image du backend
#   frontend/package*.json, frontend/Dockerfile      reconstruire l'image du frontend (-V)
#   docker-compose.yml                               recréer les conteneurs concernés
#   backend/migrations/versions/                     redémarrer le backend (alembic upgrade head)
#
# Les images sont aussi comparées aux fichiers de dépendances ACTUELS (empreintes gardées
# dans .git/em2d-images, communes avec la version Bash) : une image construite avant une
# ancienne mise à jour est reconstruite même si ce git pull-ci ne touche pas ses dépendances.
#
# Variables pour les tests : $env:COMPOSE (commande Docker Compose), $env:ATTENTE_SANTE (secondes, 0 = ne pas attendre).
param([switch]$Essai, [switch]$Tout)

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
    if ($LASTEXITCODE -ne 0) {
        $aide = if ($arguments -contains "--build") { " La construction de l'image a échoué : souvent, pas d'accès Internet pour télécharger les bibliothèques. Les conteneurs en place n'ont pas été touchés ; relancez le script une fois le problème réglé." } else { "" }
        Echec "Échec de : $commande $($arguments -join ' ').$aide"
    }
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

# Empreinte des fichiers qui définissent une image : l'identifiant git de chacun (git
# hash-object, le même que dans la version Bash). Gardée après chaque mise à jour réussie.
$dossierEmpreintes = git rev-parse --git-path em2d-images
function Empreinte([string[]]$chemins) {
    $fichiersImage = @(git ls-files -- @chemins)
    if ($fichiersImage.Count -eq 0) { return "" }
    ((@(git hash-object -- @fichiersImage)) -join ' ') + ' '
}
$empreinteBackend  = Empreinte @("backend/Dockerfile", "backend/requirements*.txt")
$empreinteFrontend = Empreinte @("frontend/Dockerfile", "frontend/package*.json")
function ImageAJour($nom, $attendue) {
    $fichier = Join-Path $dossierEmpreintes $nom
    (Test-Path $fichier) -and ((Get-Content -Raw $fichier) -eq $attendue)
}
if (-not (ImageAJour "backend" $empreinteBackend))   { $reconstruireBackend = $true }
if (-not (ImageAJour "frontend" $empreinteFrontend)) { $reconstruireFrontend = $true }
if ($Tout) { $reconstruireBackend = $true; $reconstruireFrontend = $true }
$premiereFois = -not (Test-Path $dossierEmpreintes)

Etape "Mise à jour des conteneurs"
if ($premiereFois -and -not $Tout) {
    Info "Première utilisation : les images sont reconstruites une fois, pour être sûr qu'elles"
    Info "correspondent aux fichiers actuels (quelques minutes ; ensuite, seulement si besoin)."
}
$rienAFaire = $true
if ($reconstruireBackend) {
    Info "Image du backend à reconstruire (dépendances ou Dockerfile changés depuis sa construction)."
    DockerCompose @("up", "-d", "--build", "backend"); $rienAFaire = $false
}
if ($reconstruireFrontend) {
    # -V : le volume anonyme /app/node_modules garderait sinon les ANCIENS modules
    Info "Image du frontend à reconstruire (dépendances ou Dockerfile changés), avec -V."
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

# Les images correspondent maintenant aux fichiers : on garde leurs empreintes
if (-not $Essai) {
    New-Item -ItemType Directory -Force $dossierEmpreintes | Out-Null
    # -NoNewline + UTF-8 sans BOM : contenu identique à celui écrit par la version Bash
    [IO.File]::WriteAllText((Join-Path (Resolve-Path $dossierEmpreintes) "backend"), $empreinteBackend)
    [IO.File]::WriteAllText((Join-Path (Resolve-Path $dossierEmpreintes) "frontend"), $empreinteFrontend)
}

Etape "Terminé"
Info "Site : http://localhost:3000   API : http://localhost:8000/docs"
