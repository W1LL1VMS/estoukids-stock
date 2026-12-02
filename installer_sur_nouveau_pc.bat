@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ================================================================
echo   ATELIER STOCK — Installation locale sur cet ordinateur
echo ================================================================
echo.

where py >nul 2>&1
if %errorlevel%==0 (
    set "PY_CMD=py -3"
) else (
    where python >nul 2>&1
    if %errorlevel%==0 (
        set "PY_CMD=python"
    ) else (
        echo [ERREUR] Python 3 n'est pas installe sur cet ordinateur.
        echo Installez Python 3.11+ depuis python.org en cochant "Add Python to PATH",
        echo puis relancez ce script.
        pause
        exit /b 1
    )
)

echo [1/3] Creation de l'environnement virtuel Python...
%PY_CMD% -m venv backend\.venv
if errorlevel 1 (
    echo [ERREUR] Impossible de creer backend\.venv.
    pause
    exit /b 1
)

echo [2/3] Installation des dependances backend...
if exist "backend\wheels\*.whl" (
    echo     Mode 100%% HORS LIGNE detecte ^(backend\wheels^)...
    "backend\.venv\Scripts\pip.exe" install --no-index --find-links="backend\wheels" -r backend\requirements.txt
) else (
    echo     Installation via Internet ^(PyPI^)...
    "backend\.venv\Scripts\pip.exe" install -r backend\requirements.txt
)

if errorlevel 1 (
    echo [ERREUR] L'installation des dependances Python a echoue.
    pause
    exit /b 1
)

echo [3/3] Verification de l'interface compilee...
if not exist "frontend\dist\index.html" (
    echo     Compilation du frontend React...
    where npm >nul 2>&1
    if %errorlevel%==0 (
        pushd frontend
        call npm install && call npm run build
        popd
    ) else (
        echo [ATTENTION] frontend\dist est absent et Node.js/npm n'est pas installe.
        echo Copiez le dossier frontend\dist deja compile depuis le PC principal.
    )
) else (
    echo     Interface compilee prete ^(frontend\dist^). Aucun besoin de Node.js !
)

echo.
echo ================================================================
echo   Installation terminee !
echo   1. Double-cliquez sur "demarrer_atelier.bat" pour lancer l'app.
echo   2. Pour autoriser l'acces des telephones sur le Wi-Fi :
echo      clic droit sur "autoriser_telephones_parefeu.bat" -^> Executer en administrateur.
echo ================================================================
echo.
pause
