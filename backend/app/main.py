from __future__ import annotations

import ipaddress
import socket
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from sqlalchemy import text

from app.config import APP_PORT, FRONTEND_DIST_DIR, STATIC_DIR
from app.database import Base, SessionLocal, engine
from app.routers import dashboard, exports, movements, orders, products, store
from app.seed import seed_database_if_empty
from app.services import store_service


def _ensure_sqlite_migrations() -> None:
    """Apply lightweight non-destructive column migrations on existing SQLite databases."""
    with engine.begin() as conn:
        cols = [row[1] for row in conn.execute(text("PRAGMA table_info(products)")).fetchall()]
        if cols and "size_system" not in cols:
            conn.execute(
                text("ALTER TABLE products ADD COLUMN size_system VARCHAR(20) NOT NULL DEFAULT 'european'")
            )
        order_cols = [row[1] for row in conn.execute(text("PRAGMA table_info(orders)")).fetchall()]
        if order_cols:
            if "delivery_zone" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN delivery_zone VARCHAR(40)"))
            if "promo_code" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN promo_code VARCHAR(40)"))
            if "discount_amount" not in order_cols:
                conn.execute(text("ALTER TABLE orders ADD COLUMN discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0"))


def _discover_lan_ips() -> list[str]:
    """Return local LAN IPv4 addresses without requiring internet access."""
    found: list[str] = []

    def add_ip(candidate: str) -> None:
        try:
            addr = ipaddress.ip_address(candidate)
        except ValueError:
            return
        if addr.version != 4 or addr.is_loopback or addr.is_link_local or addr.is_unspecified:
            return
        if candidate not in found:
            found.append(candidate)

    # Probe preferred outbound interface via local non-routed UDP socket (works offline)
    for target in ("10.255.255.255", "192.168.1.1"):
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
                s.settimeout(0.1)
                s.connect((target, 1))
                add_ip(s.getsockname()[0])
        except OSError:
            pass

    # Fallback: enumerate hostname IPv4 bindings
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            add_ip(str(info[4][0]))
    except OSError:
        pass

    return found


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    _ensure_sqlite_migrations()
    db = SessionLocal()
    try:
        seed_database_if_empty(db)
        store_service.get_or_create_settings(db)
        store_service.ensure_default_promos(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="EstouKids — API Gestion de Stock Mode & Chaussures",
    description="Backend FastAPI + SQLite/SQLAlchemy pour la gestion du stock EstouKids (local & hors ligne).",
    version="1.2.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_origin_regex=r"^https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+)(:\d+)?$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

app.include_router(products.router)
app.include_router(movements.router)
app.include_router(dashboard.router)
app.include_router(exports.router)
app.include_router(orders.router)
app.include_router(store.router)


@app.get("/api/health", tags=["Santé"])
def health_check():
    return {"status": "ok", "service": "atelier-stock-api"}


@app.get("/api/network-info", tags=["Santé"])
def network_info(request: Request):
    port = request.url.port or APP_PORT
    lan_ips = _discover_lan_ips()
    return {
        "port": port,
        "local_url": f"http://localhost:{port}",
        "lan_ips": lan_ips,
        "lan_urls": [f"http://{ip}:{port}" for ip in lan_ips],
        "standalone_frontend": (FRONTEND_DIST_DIR / "index.html").is_file(),
    }


# Serve compiled React frontend (standalone single-port offline mode)
@app.get("/{full_path:path}", include_in_schema=False)
def serve_frontend(full_path: str):
    if full_path.startswith("api/") or full_path == "api" or full_path.startswith("static/"):
        raise HTTPException(status_code=404, detail="Ressource introuvable.")

    index_file = FRONTEND_DIST_DIR / "index.html"
    if not index_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Frontend non compilé. Exécutez `npm run build` dans frontend/ pour le mode autonome.",
        )

    if full_path:
        candidate = (FRONTEND_DIST_DIR / full_path).resolve()
        dist_root = FRONTEND_DIST_DIR.resolve()
        if str(candidate).startswith(str(dist_root)) and candidate.is_file():
            headers = {"Cache-Control": "no-cache"} if candidate.name in {"sw.js", "index.html"} else {}
            return FileResponse(candidate, headers=headers)

    return FileResponse(index_file, headers={"Cache-Control": "no-cache"})
