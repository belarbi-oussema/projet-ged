# Guide d’installation et de démonstration

## Installer après clonage ou téléchargement ZIP

Installer PHP 8.2 ou ultérieur avec `pdo_sqlite`, Composer, Node.js 20 ou
ultérieur et npm. Ajouter ces outils au `PATH`.

Depuis PowerShell, à la racine du dossier cloné ou extrait :

```powershell
.\setup-ged.ps1
```

Le script installe les dépendances, crée le fichier `.env` si nécessaire,
prépare la base SQLite et charge les données de démonstration.

## Démarrer

Exécuter à la racine :

```powershell
.\lancer-ged.bat
```

Les tests backend ciblés sont exécutés avant le démarrage. En cas de succès,
trois fenêtres s’ouvrent : Laravel, le planificateur et Angular. Garder ces
fenêtres ouvertes, puis accéder à http://localhost:4200.

Comptes créés par le seeder :

| Rôle | Adresse | Mot de passe |
|---|---|---|
| Administrateur | `admin@ged.test` | `password` |
| Utilisateur | `user@ged.test` | `password` |

Ces comptes sont destinés à une démonstration locale. Ne pas les utiliser sur
un déploiement partagé ou public.

## Parcours

1. Se connecter et consulter le tableau de bord.
2. Déposer un document de démonstration non confidentiel.
3. Rechercher le document et essayer les filtres.
4. Présenter le partage, les versions et les échéances.
5. Présenter l’administration avec un compte administrateur.

L’analyse externe Anthropic est facultative et transmet le contenu pris en
charge à un service tiers. Utiliser des documents non confidentiels pour la
démonstration lorsque cette intégration est activée.

Pour arrêter les services, faire `Ctrl+C` dans chacun des trois terminaux.
Pour démarrer sans relancer les tests, exécuter `.\start-ged.ps1`. Les détails
de l’installation et les prérequis sont décrits dans le
[README principal](./README.md).
