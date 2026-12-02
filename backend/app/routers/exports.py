from __future__ import annotations

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.services import export_service

router = APIRouter(prefix="/api/exports", tags=["Exports CSV & Excel"])


@router.get("/csv")
def export_csv(db: Session = Depends(get_db)):
    data = export_service.generate_inventory_csv(db)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M")
    return Response(
        content=data,
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="inventaire_estoukids_{stamp}.csv"'},
    )


@router.get("/excel")
def export_excel(db: Session = Depends(get_db)):
    data = export_service.generate_inventory_excel(db)
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M")
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="inventaire_estoukids_{stamp}.xlsx"'},
    )
