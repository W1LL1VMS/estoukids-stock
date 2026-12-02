#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -x "backend/.venv/bin/python" ]; then
  echo "[Atelier Stock] Création de l'environnement Python..."
  python3 -m venv backend/.venv
  if [ -d "backend/wheels" ] && ls backend/wheels/*.whl >/dev/null 2>&1; then
    backend/.venv/bin/pip install --no-index --find-links=backend/wheels -r backend/requirements.txt
  else
    backend/.venv/bin/pip install -r backend/requirements.txt
  fi
fi

exec backend/.venv/bin/python backend/run_local.py "$@"
