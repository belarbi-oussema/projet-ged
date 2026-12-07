# Guide de démonstration

## Démarrer

Depuis la racine :

```powershell
.\start-ged.ps1
```

Le script ouvre les terminaux Laravel, planificateur et Angular. Garder les
trois fenêtres ouvertes pendant la démonstration, puis accéder à
http://localhost:4200. Les comptes de démonstration sont définis dans
`ged-projet\ged-back\database\seeders\DatabaseSeeder.php`.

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
L’installation, les prérequis et les tests sont décrits dans le
[README principal](./README.md).
