@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ================================================================
echo   ATELIER STOCK — Preparation du pack 100%% hors ligne (cle USB)
echo ================================================================
echo.

echo [1/2] Compilation du frontend (frontend\dist)...
pushd frontend
call npm run build
if errorlevel 1 (
    popd
    echo [ERREUR] Echec de la compilation du frontend.
    pause
    exit /b 1
)
popd

echo [2/2] Telechargement des paquets Python hors ligne (backend\wheels)...
if not exist "backend\wheels" mkdir "backend\wheels"
"backend\.venv\Scripts\pip.exe" download -r backend\requirements.txt -d backend\wheels
if errorlevel 1 (
    echo [ERREUR] Impossible de telecharger les fichiers .whl.
    pause
    exit /b 1
)

echo.
echo ================================================================
echo   Pack hors ligne pret !
echo   Copiez ce dossier sur cle USB (sans frontend\node_modules ni backend\.venv).
echo   Sur le nouvel ordinateur (meme SANS internet) :
echo     1. Double-cliquez sur installer_sur_nouveau_pc.bat
echo     2. Double-cliquez sur demarrer_atelier.bat
echo ================================================================
pause
