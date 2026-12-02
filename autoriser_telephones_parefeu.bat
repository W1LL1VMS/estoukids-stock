@echo off
chcp 65001 >nul
echo ================================================================
echo   ATELIER STOCK — Ouverture du port 8000 (Reseau Local Wi-Fi)
echo ================================================================
echo.

net session >nul 2>&1
if not %errorlevel%==0 (
    echo [ERREUR] Ce script doit etre lance en tant qu'administrateur.
    echo Faites un clic droit sur ce fichier -^> "Executer en tant qu'administrateur".
    echo.
    pause
    exit /b 1
)

netsh advfirewall firewall delete rule name="Atelier Stock (Port 8000)" >nul 2>&1
netsh advfirewall firewall delete rule name="EstouKids (Port 8000)" >nul 2>&1
netsh advfirewall firewall add rule name="EstouKids (Port 8000)" dir=in action=allow protocol=TCP localport=8000 profile=any

if %errorlevel%==0 (
    echo [OK] Le port 8000 est maintenant ouvert pour les telephones sur votre Wi-Fi local.
) else (
    echo [ERREUR] Impossible d'ajouter la regle pare-feu.
)
echo.
pause
