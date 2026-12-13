from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status
from fastapi.responses import Response
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import OrderStatus, PaymentStatus
from app.schemas import OrderCreateInput, OrderOut, OrderStatusUpdateInput
from app.services import order_service, receipt_service, store_service

router = APIRouter(prefix="/api/orders", tags=["Commandes, Paiements & Reçus"])


@router.get("", response_model=list[OrderOut])
def list_orders(
    order_status: OrderStatus | None = Query(default=None),
    payment_status: PaymentStatus | None = Query(default=None),
    search: str | None = Query(default=None, description="Recherche par n° commande, nom client, téléphone ou réf. paiement"),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    return order_service.list_orders(
        db=db,
        order_status=order_status,
        payment_status=payment_status,
        search=search,
        limit=limit,
    )


@router.post("", response_model=OrderOut, status_code=status.HTTP_201_CREATED)
def create_order(payload: OrderCreateInput, db: Session = Depends(get_db)):
    return order_service.create_order(db, payload)


@router.get("/lookup/{order_number}", response_model=OrderOut)
def lookup_order(order_number: str, db: Session = Depends(get_db)):
    return order_service.serialize_order(order_service.get_order_by_number_or_404(db, order_number))


@router.get("/by-phone/{phone}", response_model=list[OrderOut])
def list_customer_orders_by_phone(phone: str, db: Session = Depends(get_db)):
    return order_service.list_orders_by_phone(db, phone)


@router.get("/{order_number}/receipt.pdf")
def download_receipt_pdf(order_number: str, db: Session = Depends(get_db)):
    order = order_service.get_order_by_number_or_404(db, order_number)
    settings = store_service.get_or_create_settings(db)
    pdf_bytes = receipt_service.generate_order_receipt_pdf(order, settings=settings)
    safe_name = order.order_number.replace("/", "-")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="Recu_EstouKids_{safe_name}.pdf"'},
    )


@router.get("/{order_id}", response_model=OrderOut)
def get_order(order_id: int, db: Session = Depends(get_db)):
    return order_service.serialize_order(order_service.get_order_or_404(db, order_id))


@router.patch("/{order_id}", response_model=OrderOut)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdateInput,
    db: Session = Depends(get_db),
):
    return order_service.update_order_status(db, order_id, payload)
