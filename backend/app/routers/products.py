from __future__ import annotations

import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from sqlalchemy.orm import Session

from app.config import ALLOWED_IMAGE_EXTENSIONS, MAX_IMAGE_UPLOAD_BYTES, UPLOADS_DIR
from app.database import get_db
from app.models import ProductType
from app.schemas import (
    CatalogMetadataOut,
    ProductCreateInput,
    ProductOut,
    ProductUpdateInput,
    VariantCreateInput,
    VariantOut,
    VariantUpdateInput,
)
from app.services import analytics_service, stock_service

router = APIRouter(prefix="/api/products", tags=["Catalogue & Variantes"])


@router.get("/metadata", response_model=CatalogMetadataOut)
def get_metadata(db: Session = Depends(get_db)):
    return analytics_service.get_catalog_metadata(db)


@router.post("/upload-image", status_code=status.HTTP_201_CREATED)
async def upload_product_image(file: UploadFile = File(...)):
    original_name = file.filename or "image.png"
    ext = Path(original_name).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Format non supporté ({ext}). Formats acceptés : {', '.join(sorted(ALLOWED_IMAGE_EXTENSIONS))}.",
        )
    content = await file.read()
    if len(content) > MAX_IMAGE_UPLOAD_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="L'image dépasse la taille maximale autorisée (5 Mo).",
        )
    filename = f"{uuid.uuid4().hex}{ext}"
    dest = UPLOADS_DIR / filename
    dest.write_bytes(content)
    return {"image_url": f"/static/uploads/{filename}", "filename": filename}


@router.get("", response_model=list[ProductOut])
def list_products(
    search: str | None = Query(default=None, description="Recherche par SKU, nom, marque ou couleur"),
    product_type: ProductType | None = Query(default=None),
    category: str | None = Query(default=None),
    brand: str | None = Query(default=None),
    size: str | None = Query(default=None),
    color: str | None = Query(default=None),
    stock_status: str | None = Query(default=None, pattern="^(in_stock|low_stock|out_of_stock|alert)$"),
    db: Session = Depends(get_db),
):
    return stock_service.list_products(
        db=db,
        search=search,
        product_type=product_type,
        category=category,
        brand=brand,
        size=size,
        color=color,
        stock_status=stock_status,
    )


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    return stock_service.serialize_product(stock_service.get_product_or_404(db, product_id))


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(payload: ProductCreateInput, db: Session = Depends(get_db)):
    return stock_service.create_product(db, payload)


@router.patch("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, payload: ProductUpdateInput, db: Session = Depends(get_db)):
    return stock_service.update_product(db, product_id, payload)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db)):
    stock_service.delete_product(db, product_id)
    return None


@router.post("/{product_id}/variants", response_model=VariantOut, status_code=status.HTTP_201_CREATED)
def add_variant(product_id: int, payload: VariantCreateInput, db: Session = Depends(get_db)):
    return stock_service.add_variant_to_product(db, product_id, payload)


@router.patch("/variants/{variant_id}", response_model=VariantOut)
def update_variant(variant_id: int, payload: VariantUpdateInput, db: Session = Depends(get_db)):
    return stock_service.update_variant(db, variant_id, payload)


@router.delete("/variants/{variant_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_variant(variant_id: int, db: Session = Depends(get_db)):
    stock_service.delete_variant(db, variant_id)
    return None
