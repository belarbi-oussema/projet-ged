$ErrorActionPreference = 'Stop'

$projectRoot = Join-Path $PSScriptRoot 'ged-projet'
$backend = Join-Path $projectRoot 'ged-back'
$frontend = Join-Path $projectRoot 'ged-front'

function Get-RequiredCommand([string]$Name, [string]$Hint) {
    $command = Get-Command $Name -ErrorAction SilentlyContinue
    if (-not $command) {
        throw "$Name est introuvable. $Hint"
    }

    if ($command.Source) {
        return $command.Source
    }

    return $Name
}

function Invoke-Step(
    [string]$Title,
    [string]$WorkingDirectory,
    [string]$Command,
    [string[]]$Arguments
) {
    Write-Host "`n==> $Title" -ForegroundColor Cyan
    Push-Location $WorkingDirectory
    try {
        & $Command @Arguments
        if ($LASTEXITCODE -ne 0) {
            throw "La commande a échoué avec le code $LASTEXITCODE : $Command $($Arguments -join ' ')"
        }
    } finally {
        Pop-Location
    }
}

try {
    $php = Get-RequiredCommand 'php' 'Installez PHP 8.2+ et ajoutez php.exe au PATH.'
    $composer = Get-RequiredCommand 'composer' 'Installez Composer et ajoutez-le au PATH.'
    $node = Get-RequiredCommand 'node' 'Installez Node.js 20+ et ajoutez-le au PATH.'
    $npm = Get-RequiredCommand 'npm' 'Installez Node.js 20+ avec npm et ajoutez-le au PATH.'

    $phpVersionId = & $php -r 'echo PHP_VERSION_ID;'
    if ($LASTEXITCODE -ne 0 -or [int]$phpVersionId -lt 80200) {
        throw 'PHP 8.2 ou ultérieur est requis.'
    }

    & $php -r "exit(extension_loaded('pdo_sqlite') ? 0 : 1);"
    if ($LASTEXITCODE -ne 0) {
        throw 'L’extension PHP pdo_sqlite est requise.'
    }

    $nodeVersion = (& $node --version).Trim().TrimStart('v')
    if ($LASTEXITCODE -ne 0 -or [int]$nodeVersion.Split('.')[0] -lt 20) {
        throw 'Node.js 20 ou ultérieur est requis.'
    }

    $requiredPaths = @(
        (Join-Path $backend 'artisan'),
        (Join-Path $backend '.env.example'),
        (Join-Path $frontend 'package.json')
    )
    $missingPaths = $requiredPaths | Where-Object { -not (Test-Path -LiteralPath $_) }
    if ($missingPaths) {
        throw "Le clone est incomplet. Fichier(s) manquant(s) : $($missingPaths -join ', ')"
    }

    $envFile = Join-Path $backend '.env'
    if (-not (Test-Path -LiteralPath $envFile)) {
        Copy-Item -LiteralPath (Join-Path $backend '.env.example') -Destination $envFile
        Write-Host 'Fichier .env créé depuis .env.example.'
    }

    Invoke-Step 'Installation des dépendances Laravel' $backend $composer @('install', '--no-interaction')

    $appKey = Get-Content -LiteralPath $envFile |
        Where-Object { $_ -match '^APP_KEY=' } |
        Select-Object -First 1
    if (-not $appKey -or $appKey -eq 'APP_KEY=') {
        Invoke-Step 'Génération de la clé Laravel' $backend $php @('artisan', 'key:generate', '--force')
    } else {
        Write-Host 'Une clé APP_KEY existe déjà ; elle est conservée.'
    }

    $databaseFile = Join-Path $backend 'database\database.sqlite'
    if (-not (Test-Path -LiteralPath $databaseFile)) {
        New-Item -ItemType File -Path $databaseFile | Out-Null
    }

    Invoke-Step 'Application des migrations et création des comptes de démonstration' `
        $backend $php @('artisan', 'migrate', '--seed', '--force')
    Invoke-Step 'Installation des dépendances Angular' $frontend $npm @('install')

    Write-Host "`nInstallation terminée." -ForegroundColor Green
    Write-Host 'Pour lancer les tests puis les services, exécutez .\lancer-ged.bat depuis la racine.'
} catch {
    Write-Error $_
    exit 1
}
