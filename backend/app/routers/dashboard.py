from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ProductType
from app.schemas import AlertItemOut, DashboardOut
from app.services import analytics_service

router = APIRouter(prefix="/api/dashboard", tags=["Tableau de Bord & Alertes"])


@router.get("", response_model=DashboardOut)
def get_dashboard_overview(db: Session = Depends(get_db)):
    return analytics_service.get_dashboard(db)


@router.get("/alerts", response_model=list[AlertItemOut])
def list_alerts(
    severity: str | None = Query(default=None, pattern="^(low_stock|out_of_stock)$"),
    product_type: ProductType | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return analytics_service.get_alerts(db=db, severity=severity, product_type=product_type)
