# Vérifie que les prérequis du projet EM2D Innovation sont installés (Windows).
# Usage : powershell -ExecutionPolicy Bypass -File scripts\verifier_prerequis.ps1

$script:manquants = 0

function Ok($nom, $info)        { Write-Host ("  [OK]          {0,-16} {1}" -f $nom, $info) -ForegroundColor Green }
function Manquant($nom, $info)  { Write-Host ("  [MANQUANT]    {0,-16} {1}" -f $nom, $info) -ForegroundColor Red; $script:manquants++ }
function AVerifier($nom, $info) { Write-Host ("  [A VERIFIER]  {0,-16} {1}" -f $nom, $info) -ForegroundColor Yellow }
function Existe($cmd)           { [bool](Get-Command $cmd -ErrorAction SilentlyContinue) }

Write-Host "Vérification des prérequis EM2D Innovation`n"

# Git
if (Existe git) {
    Ok "Git" ((git --version) -replace 'git version ', '')
    if (-not (git config --global user.email)) { AVerifier "Git config" "user.email non configuré" }
} else { Manquant "Git" "voir docs/PREREQUIS_INSTALLATION.md §1" }

# Python
$py = $null
foreach ($c in @('python', 'py', 'python3')) {
    if (Existe $c) {
        $v = & $c -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')" 2>$null
        if ($LASTEXITCODE -eq 0 -and $v) { $py = $c; break }
    }
}
if ($py) {
    if ([version]$v -ge [version]'3.12') { Ok "Python" "$v ($py)" } else { Manquant "Python" "$v trouvé, 3.12 minimum requis" }
} else { Manquant "Python" "voir §2 (ou alias Microsoft Store à désactiver)" }

# Node.js / npm
if (Existe node) {
    $v = (node --version).TrimStart('v')
    if ([int]($v.Split('.')[0]) -ge 22) { Ok "Node.js" $v } else { Manquant "Node.js" "$v trouvé, 22 minimum requis" }
} else { Manquant "Node.js" "voir §3" }
if (Existe npm) { Ok "npm" (npm --version) } else { Manquant "npm" "livré avec Node.js" }

# Docker
if (Existe docker) {
    Ok "Docker" ((docker --version) -replace 'Docker version ([^,]+).*', '$1')
    docker compose version *> $null
    if ($LASTEXITCODE -eq 0) { Ok "Docker Compose" (docker compose version --short) } else { Manquant "Docker Compose" "plugin absent" }
    docker info *> $null
    if ($LASTEXITCODE -eq 0) { Ok "Docker service" "en marche" } else { AVerifier "Docker service" "installé mais pas démarré (lancer Docker Desktop)" }
} else { Manquant "Docker" "voir §4" }

# WSL
if (Existe wsl) { Ok "WSL" "présent" } else { AVerifier "WSL" "absent (requis par Docker Desktop)" }

# VS Code
if (Existe code) { Ok "VS Code" ((code --version)[0]) } else { AVerifier "VS Code" "commande 'code' introuvable" }

Write-Host ""
if ($script:manquants -eq 0) { Write-Host "Tout est prêt." -ForegroundColor Green }
else { Write-Host "$($script:manquants) élément(s) manquant(s). Voir docs\PREREQUIS_INSTALLATION.md" -ForegroundColor Red; exit 1 }
