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

## Installation après clonage ou téléchargement ZIP

Installer PHP 8.2 ou ultérieur avec `pdo_sqlite`, Composer, Node.js 20 ou
ultérieur et npm. Ajouter PHP, Composer et Node.js au `PATH`.

Après avoir cloné le dépôt ou extrait le ZIP, ouvrir PowerShell à la racine du
projet et exécuter :

```powershell
.\setup-ged.ps1
```

Le script installe les dépendances Laravel et Angular, crée `.env` à partir de
`.env.example` si nécessaire, génère la clé Laravel, crée la base SQLite et
applique les migrations avec les données de démonstration.

## Lancement

Depuis la racine :

```powershell
.\lancer-ged.bat
```

Le script lance d’abord les tests backend ciblés, puis ouvre trois fenêtres
pour Laravel, le planificateur des rappels et Angular. Les rappels d’échéance
sont synchronisés chaque jour à 08:00 ; laisser la fenêtre du planificateur
ouverte. Pour démarrer les services sans relancer les tests, utiliser
`.\start-ged.ps1`.

Comptes de démonstration créés par le seeder :

| Rôle | Adresse | Mot de passe |
|---|---|---|
| Administrateur | `admin@ged.test` | `password` |
| Utilisateur | `user@ged.test` | `password` |

Ces comptes sont réservés aux essais locaux. Remplacer leurs mots de passe
avant tout déploiement ou accès partagé.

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
├── setup-ged.ps1       Installation des dépendances après clonage
└── GUIDE-DEMARRAGE.md  Guide de démonstration
```

Les fichiers `.env`, la base SQLite locale, les journaux, les fichiers déposés,
les caches, les sorties de compilation et les répertoires de dépendances ne sont
pas destinés à la remise.
Le dossier local `sauvegarde-design-avant` contient une ancienne maquette ; il
est conservé comme archive et exclu du suivi de versions.
