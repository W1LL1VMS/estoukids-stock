@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

if not exist "backend\.venv\Scripts\python.exe" (
    echo [Atelier Stock] Environnement Python non initialise. Lancement de l'installation...
    call "%~dp0installer_sur_nouveau_pc.bat"
    if errorlevel 1 (
        pause
        exit /b 1
    )
)

REM Libere le port 8000 si une ancienne instance tourne deja
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8000 " ^| findstr "LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
)

"backend\.venv\Scripts\python.exe" "backend\run_local.py" %*
if errorlevel 1 (
    echo.
    echo [Atelier Stock] Le serveur s'est arrete avec une erreur.
    pause
)
