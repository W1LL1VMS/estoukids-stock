from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import MovementType
from app.schemas import StockMovementCreateInput, StockMovementOut
from app.services import stock_service

router = APIRouter(prefix="/api/movements", tags=["Mouvements de Stock"])


@router.get("", response_model=list[StockMovementOut])
def list_movements(
    movement_type: MovementType | None = Query(default=None),
    variant_id: int | None = Query(default=None),
    product_id: int | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=120, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return stock_service.list_movements(
        db=db,
        movement_type=movement_type,
        variant_id=variant_id,
        product_id=product_id,
        search=search,
        limit=limit,
    )


@router.post("", response_model=StockMovementOut, status_code=status.HTTP_201_CREATED)
def create_movement(payload: StockMovementCreateInput, db: Session = Depends(get_db)):
    return stock_service.create_stock_movement(db, payload)
