from __future__ import annotations

import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import ProductType, ProductVariant


def _slug_code(value: str, length: int = 3) -> str:
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    alnum = re.sub(r"[^A-Za-z0-9]+", "", normalized).upper()
    if not alnum:
        return "X" * length
    return alnum[:length].ljust(length, "X")


def generate_unique_sku(
    db: Session,
    product_type: ProductType,
    brand: str,
    category: str,
    color: str,
    size: str,
    reserved_skus: set[str] | None = None,
) -> str:
    """Generate a readable, deterministic-prefix unique SKU.

    Example:
      - Clothing: VET-AMI-PUL-ECR-M-001
      - Shoes:    CHA-VEJ-SNK-BLA-42-001
    """
    type_code = "VET" if product_type == ProductType.CLOTHING else "CHA"
    brand_code = _slug_code(brand, 3)
    category_code = _slug_code(category, 3)
    color_code = _slug_code(color, 3)
    size_code = re.sub(r"[^A-Za-z0-9]+", "", size.upper())

    prefix = f"{type_code}-{brand_code}-{category_code}-{color_code}-{size_code}"
    existing = set(
        db.scalars(select(ProductVariant.sku).where(ProductVariant.sku.like(f"{prefix}-%"))).all()
    )
    if reserved_skus:
        existing.update(reserved_skus)

    seq = 1
    while True:
        candidate = f"{prefix}-{seq:03d}"
        if candidate not in existing:
            if reserved_skus is not None:
                reserved_skus.add(candidate)
            return candidate
        seq += 1
