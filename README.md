# GED

Application de gestion électronique des documents composée d’une API Laravel
et d’une interface Angular.

## Technologies et fonctions

- API : PHP 8.2+, Laravel 12, Lighthouse GraphQL, Sanctum et SQLite.
- Interface : Angular 19, Angular Material et Apollo Angular.
- Dépôt, recherche, filtres, partage, versions et échéances des documents.
- Analyse de contenu et recherche assistées par IA.

## Prérequis

PHP 8.2 ou ultérieur avec `pdo_sqlite`, Composer, Node.js 20 ou ultérieur et
npm. Pour l’OCR local des PDF numérisés, installer Poppler et Tesseract avec
les langues française et anglaise.

L’intégration Anthropic est facultative. Si `ANTHROPIC_API_KEY` est configurée,
les contenus pris en charge sont transmis à l’API Anthropic. Ne pas l’activer
avec des documents confidentiels sans autorisation.

## Installation

Depuis la racine du projet :

```powershell
cd .\ged-projet\ged-back
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
composer install
php artisan key:generate
if (-not (Test-Path .\database\database.sqlite)) {
    New-Item -ItemType File -Path .\database\database.sqlite | Out-Null
}
php artisan migrate --seed

cd ..\ged-front
npm ci
```

## Lancement

Depuis la racine :

```powershell
.\start-ged.ps1
```

Le script ouvre trois fenêtres pour Laravel, le planificateur des rappels et
Angular. Les rappels d’échéance sont synchronisés chaque jour à 08:00 ; laisser
la fenêtre du planificateur ouverte.

Pour lancer les tests backend avant le démarrage, utiliser `lancer-ged.bat`.
Le script s’arrête si les tests ciblés échouent.

| Service | Adresse |
|---|---|
| Application | http://localhost:4200 |
| API GraphQL | http://localhost:8000/graphql |

## Vérification

```powershell
cd .\ged-projet\ged-back
php artisan test

cd ..\ged-front
npm run build
```

## Structure

```text
stage4/
├── ged-projet/
│   ├── ged-back/       API, schéma GraphQL, migrations et tests
│   └── ged-front/      Application Angular
├── lancer-ged.bat      Tests ciblés puis lancement des services
├── start-ged.ps1       Lancement des services
├── setup-ged.ps1       Initialisation d’une nouvelle copie du projet
└── GUIDE-DEMARRAGE.md  Guide de démonstration
```

Les fichiers `.env`, la base SQLite locale, les journaux, les fichiers déposés,
les caches, les sorties de compilation et les répertoires de dépendances ne sont
pas destinés à la remise.
Le dossier local `sauvegarde-design-avant` contient une ancienne maquette ; il
est conservé comme archive et exclu du suivi de versions.
