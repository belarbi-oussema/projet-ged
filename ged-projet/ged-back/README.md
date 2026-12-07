# API GED

API Laravel 12 avec Lighthouse GraphQL, Sanctum et SQLite.

## Installation

Prérequis : PHP 8.2 ou ultérieur avec `pdo_sqlite` et `sqlite3`, et Composer.
Depuis ce dossier :

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
composer install
php artisan key:generate
if (-not (Test-Path .\database\database.sqlite)) {
    New-Item -ItemType File -Path .\database\database.sqlite | Out-Null
}
php artisan migrate --seed
```

Lancer l’API avec `php artisan serve`. GraphQL est disponible à
http://localhost:8000/graphql.

## Développement

```powershell
php artisan test
php artisan documents:clean-summaries --dry-run
```

Le schéma est dans `graphql/schema.graphql`. Les résolveurs, services,
migrations et tests se trouvent respectivement dans `app/GraphQL`,
`app/Services`, `database/migrations` et `tests`.

## Analyse des documents

L’analyse locale prend en charge les formats textuels, les images raster avec
Tesseract et les PDF. Pour les PDF numérisés, installer Poppler (`pdftotext`,
`pdftoppm`) et Tesseract avec les langues `fra` et `eng`. Le repli OCR traite
au maximum les trois premières pages.

La clé `ANTHROPIC_API_KEY` active l’analyse externe. Les contenus envoyés à
Anthropic doivent respecter les règles de confidentialité du projet.

## Rappels d’échéance

La commande `php artisan documents:sync-expiring` crée des notifications pour
les documents actifs arrivant à échéance dans les 30 jours. En développement,
`php artisan schedule:work` exécute la planification quotidienne à 08:00.
Les scripts de lancement à la racine ouvrent un terminal dédié.
