# Atelier Stock — Gestion de Stock Mode & Chaussures

Application full-stack complète de gestion d'inventaire pour une boutique en ligne de vêtements (tailles **XS à XXL**) et de chaussures (pointures **EU 36 à 46**).

## Stack technique

- **Backend** : Python, FastAPI, SQLAlchemy 2.0, SQLite (`backend/data/atelier_stock.db`), Pydantic v2, OpenPyXL (exports Excel multi-onglets).
- **Frontend** : React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide Icons.

## Lancement rapide

### Option 1 : Un seul script PowerShell (Windows)

```powershell
.\start.ps1
```

### Option 2 : Deux terminaux séparés

**Terminal 1 — Backend (FastAPI sur le port 8000) :**

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Terminal 2 — Frontend (Vite sur le port 5173) :**

```powershell
cd frontend
npm run dev
```

Ouvrez ensuite **http://localhost:5173** dans votre navigateur (documentation interactive OpenAPI disponible sur **http://127.0.0.1:8000/docs**).

## Commandes utiles

- **Réinitialiser et re-seeder la base (15 articles réalistes)** :
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe seed_cli.py --reset
  ```
- **Lancer les tests backend** :
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe -m pytest -v
  ```
- **Build de production frontend** :
  ```powershell
  cd frontend
  npm run build
  ```
