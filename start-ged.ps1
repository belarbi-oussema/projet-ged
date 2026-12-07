$projectRoot = Join-Path $PSScriptRoot 'ged-projet'
$backend = Join-Path $projectRoot 'ged-back'
$frontend = Join-Path $projectRoot 'ged-front'

$requiredPaths = @(
    (Join-Path $backend 'artisan'),
    (Join-Path $backend 'vendor\autoload.php'),
    (Join-Path $frontend 'package.json'),
    (Join-Path $frontend 'node_modules\.bin\ng.cmd')
)

$missingPaths = $requiredPaths | Where-Object { -not (Test-Path -LiteralPath $_) }
if ($missingPaths) {
    Write-Host 'Le projet ou ses dépendances sont incomplets.' -ForegroundColor Red
    Write-Host 'Consultez README.md pour installer les dependances requises.' -ForegroundColor Yellow
    $missingPaths | ForEach-Object { Write-Host "  - $_" }
    exit 1
}

$phpCommand = Get-Command php -ErrorAction SilentlyContinue
if ($phpCommand) {
    $phpExe = $phpCommand.Source
} elseif (Test-Path -LiteralPath 'C:\XAMP\php\php.exe') {
    $phpExe = 'C:\XAMP\php\php.exe'
} else {
    Write-Host 'PHP est introuvable dans le PATH et dans C:\XAMP\php\php.exe.' -ForegroundColor Red
    exit 1
}

if (-not (Get-Command npx -ErrorAction SilentlyContinue)) {
    Write-Host 'npx est introuvable. Vérifiez votre installation de Node.js.' -ForegroundColor Red
    exit 1
}

Start-Process -FilePath 'powershell.exe' `
    -WorkingDirectory $backend `
    -ArgumentList @('-NoExit', '-Command', "& '$phpExe' artisan serve")

Start-Process -FilePath 'powershell.exe' `
    -WorkingDirectory $backend `
    -ArgumentList @('-NoExit', '-Command', "& '$phpExe' artisan schedule:work")

Start-Process -FilePath 'powershell.exe' `
    -WorkingDirectory $frontend `
    -ArgumentList @('-NoExit', '-Command', 'npx ng serve --open')

Write-Host 'Laravel, le planificateur et Angular démarrent dans trois fenêtres PowerShell.' -ForegroundColor Green
Write-Host 'Application : http://localhost:4200'
Write-Host 'API GraphQL : http://localhost:8000/graphql'
Write-Host 'Les rappels d''échéance sont synchronisés chaque jour à 08:00.'
