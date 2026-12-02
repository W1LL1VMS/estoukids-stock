import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BASE_DIR.parent
DATA_DIR = Path(os.environ.get("ATELIER_DATA_DIR", str(BASE_DIR / "data")))
STATIC_DIR = BASE_DIR / "static"
PRODUCTS_STATIC_DIR = STATIC_DIR / "products"
UPLOADS_DIR = STATIC_DIR / "uploads"
FRONTEND_DIST_DIR = PROJECT_ROOT / "frontend" / "dist"
APP_PORT = int(os.environ.get("ATELIER_PORT", "8000"))

DATA_DIR.mkdir(parents=True, exist_ok=True)
PRODUCTS_STATIC_DIR.mkdir(parents=True, exist_ok=True)
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)

DATABASE_PATH = DATA_DIR / "atelier_stock.db"
DATABASE_URL = f"sqlite:///{DATABASE_PATH.as_posix()}"

CLOTHING_SIZES: tuple[str, ...] = ("XS", "S", "M", "L", "XL", "XXL")
SHOE_SIZES: tuple[str, ...] = tuple(str(size) for size in range(18, 47))
AGE_CLOTHING_SIZES: tuple[str, ...] = (
    "0-3M",
    "3-6M",
    "6-9M",
    "9-12M",
    "12-18M",
    "18-24M",
    "2A",
    "3A",
    "4A",
    "5A",
    "6A",
    "8A",
    "10A",
    "12A",
    "14A",
    "16A",
)
AGE_SHOE_SIZES: tuple[str, ...] = (
    "0-3M",
    "3-6M",
    "6-12M",
    "12-18M",
    "18-24M",
    "2A",
    "3A",
    "4A",
    "5A",
    "6A",
    "8A",
    "10A",
    "12A",
    "14A",
)
SIZE_SYSTEMS: tuple[str, ...] = ("european", "age")

CLOTHING_CATEGORIES: tuple[str, ...] = (
    "Vestes & Manteaux",
    "T-Shirts & Tops",
    "Pulls & Maille",
    "Chemises & Surchemises",
    "Pantalons & Jeans",
    "Robes & Jupes",
    "Sweats & Hoodies",
)

SHOE_CATEGORIES: tuple[str, ...] = (
    "Sneakers",
    "Boots & Bottines",
    "Mocassins & Derbies",
    "Running & Trail",
    "Sandales & Mules",
)

ALLOWED_IMAGE_EXTENSIONS: set[str] = {".png", ".jpg", ".jpeg", ".webp", ".svg"}
MAX_IMAGE_UPLOAD_BYTES: int = 5 * 1024 * 1024  # 5 MB
