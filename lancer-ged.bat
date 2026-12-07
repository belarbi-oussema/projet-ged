@echo off
setlocal

set "PROJECT_ROOT=%~dp0"
set "BACKEND=%PROJECT_ROOT%ged-projet\ged-back"
set "FRONTEND=%PROJECT_ROOT%ged-projet\ged-front"

if not exist "%BACKEND%\artisan" (
    echo ERREUR : le projet Laravel est introuvable dans "%BACKEND%".
    exit /b 1
)

if not exist "%FRONTEND%\package.json" (
    echo ERREUR : le projet Angular est introuvable dans "%FRONTEND%".
    exit /b 1
)

set "PHP_EXE=php"
where php >nul 2>nul
if errorlevel 1 (
    if exist "C:\XAMP\php\php.exe" (
        set "PHP_EXE=C:\XAMP\php\php.exe"
    ) else (
        echo ERREUR : PHP est introuvable dans le PATH et dans C:\XAMP\php\php.exe.
        exit /b 1
    )
)

where npx >nul 2>nul
if errorlevel 1 (
    echo ERREUR : npx est introuvable. Verifiez votre installation de Node.js.
    exit /b 1
)

echo Execution des tests backend dont le nom commence par Document...
pushd "%BACKEND%"
"%PHP_EXE%" artisan test --filter=Document
set "TEST_EXIT_CODE=%ERRORLEVEL%"
popd

if not "%TEST_EXIT_CODE%"=="0" (
    echo ERREUR : les tests ont echoue. Les serveurs ne seront pas demarres.
    exit /b %TEST_EXIT_CODE%
)

echo Tests reussis. Demarrage des serveurs...
start "GED - Laravel" /D "%BACKEND%" cmd.exe /k ""%PHP_EXE%" artisan serve"
start "GED - Rappels" /D "%BACKEND%" cmd.exe /k ""%PHP_EXE%" artisan schedule:work"
start "GED - Angular" /D "%FRONTEND%" cmd.exe /k "npx ng serve --open"

echo Application : http://localhost:4200
echo API GraphQL : http://localhost:8000/graphql
echo Rappels d'echeance : execution quotidienne a 08:00 tant que le terminal GED - Rappels reste ouvert.
exit /b 0
