# Lanceur rapide Windows pour Atelier Stock (FastAPI + React/Vite)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "=================================================" -ForegroundColor DarkYellow
Write-Host "  ATELIER STOCK — Mode & Chaussures (Full-Stack) " -ForegroundColor White
Write-Host "=================================================" -ForegroundColor DarkYellow
Write-Host ""
Write-Host "Backend API  : http://127.0.0.1:8000 (Swagger : /docs)" -ForegroundColor Cyan
Write-Host "Frontend Web : http://localhost:5173" -ForegroundColor Green
Write-Host ""

$backendCmd = "Set-Location '$Root\backend'; .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000"
$frontendCmd = "Set-Location '$Root\frontend'; npm run dev"

Start-Process powershell -ArgumentList "-NoExit", "-Command", $backendCmd
Start-Process powershell -ArgumentList "-NoExit", "-Command", $frontendCmd

Write-Host "Les deux serveurs ont ete lances dans des fenetres dediees." -ForegroundColor Green
