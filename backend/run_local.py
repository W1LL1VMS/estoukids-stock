from __future__ import annotations

import argparse
import os
import sys
import threading
import time
import webbrowser
from pathlib import Path

# Ensure backend directory is on sys.path regardless of CWD
BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import uvicorn  # noqa: E402

from app.config import APP_PORT, DATABASE_PATH, FRONTEND_DIST_DIR  # noqa: E402
from app.main import _discover_lan_ips  # noqa: E402


def _open_browser_later(url: str, delay: float = 1.5) -> None:
    def _worker() -> None:
        time.sleep(delay)
        try:
            webbrowser.open(url)
        except Exception:
            pass

    threading.Thread(target=_worker, daemon=True).start()


def main() -> None:
    parser = argparse.ArgumentParser(description="Lance Atelier Stock en mode local et réseau Wi-Fi (hors ligne).")
    parser.add_argument("--port", type=int, default=APP_PORT, help="Port HTTP local (défaut: 8000)")
    parser.add_argument("--no-browser", action="store_true", help="Ne pas ouvrir automatiquement le navigateur")
    args = parser.parse_args()

    os.environ["ATELIER_PORT"] = str(args.port)
    lan_ips = _discover_lan_ips()
    local_url = f"http://localhost:{args.port}"

    print("=" * 64)
    print("  ESTOUKIDS — Gestion de Stock (Local & Hors ligne)")
    print("=" * 64)
    print(f"  Sur cet ordinateur : {local_url}")
    if lan_ips:
        for ip in lan_ips:
            print(f"  Sur les téléphones : http://{ip}:{args.port}")
    else:
        print("  Sur les téléphones : connectez ce PC à un Wi-Fi / partage de connexion")
    print(f"  Base de données    : {DATABASE_PATH}")
    if not (FRONTEND_DIST_DIR / "index.html").is_file():
        print("  [!] frontend/dist absent : lancez `npm run build` dans frontend/")
    print("  Appuyez sur Ctrl+C pour arrêter le serveur.")
    print("=" * 64)

    if not args.no_browser:
        _open_browser_later(local_url)

    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=args.port,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()
