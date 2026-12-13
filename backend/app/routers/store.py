from __future__ import annotations

from decimal import Decimal

from fastapi import APIRouter, Depends, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import OrderStatus, PaymentStatus
from app.schemas import (
    DeliveryZoneOut,
    PaymentGatewayStatusOut,
    PromoCodeCreateInput,
    PromoCodeOut,
    PromoToggleInput,
    PromoValidateInput,
    PromoValidateOut,
    StoreSettingsOut,
    StoreSettingsUpdateInput,
)
from app.services import order_service, payment_gateway, store_service

router = APIRouter(prefix="/api/store", tags=["Boutique, Promos & Paiements"])


@router.get("/settings", response_model=StoreSettingsOut)
def get_store_settings(db: Session = Depends(get_db)):
    return store_service.serialize_settings(store_service.get_or_create_settings(db))


@router.patch("/settings", response_model=StoreSettingsOut)
def update_store_settings(payload: StoreSettingsUpdateInput, db: Session = Depends(get_db)):
    return store_service.update_settings(db, payload)


@router.get("/zones", response_model=list[DeliveryZoneOut])
def get_delivery_zones():
    return [
        DeliveryZoneOut(
            code=z.code,
            label=z.label,
            cities=z.cities,
            fee=z.fee,
            eta=z.eta,
        )
        for z in payment_gateway.DELIVERY_ZONES
    ]


@router.get("/promos", response_model=list[PromoCodeOut])
def list_promo_codes(active_only: bool = False, db: Session = Depends(get_db)):
    return store_service.list_promos(db, active_only=active_only)


@router.post("/promos", response_model=PromoCodeOut, status_code=status.HTTP_201_CREATED)
def create_promo_code(payload: PromoCodeCreateInput, db: Session = Depends(get_db)):
    return store_service.create_promo(db, payload)


@router.patch("/promos/{promo_id}", response_model=PromoCodeOut)
def toggle_promo_code(promo_id: int, payload: PromoToggleInput, db: Session = Depends(get_db)):
    return store_service.toggle_promo(db, promo_id, payload.is_active)


@router.delete("/promos/{promo_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_promo_code(promo_id: int, db: Session = Depends(get_db)):
    store_service.delete_promo(db, promo_id)
    return None


@router.post("/promos/validate", response_model=PromoValidateOut)
def validate_promo_code(payload: PromoValidateInput, db: Session = Depends(get_db)):
    return store_service.validate_promo_preview(
        db=db,
        code=payload.code,
        subtotal=Decimal(str(payload.subtotal)),
    )


@router.get("/payment-gateway", response_model=PaymentGatewayStatusOut)
def get_payment_gateway_config():
    return PaymentGatewayStatusOut(**payment_gateway.get_gateway_status())


@router.post("/webhooks/cinetpay")
async def cinetpay_webhook(request: Request, db: Session = Depends(get_db)):
    """Production webhook receiver for CinetPay payment notifications."""
    try:
        body = await request.json()
    except Exception:
        form = await request.form()
        body = dict(form)

    order_number = str(body.get("cpm_trans_id") or body.get("transaction_id") or "").strip()
    trans_status = str(body.get("cpm_result") or body.get("status") or "").strip().upper()

    if not order_number:
        return {"received": True, "updated": False}

    try:
        order = order_service.get_order_by_number_or_404(db, order_number)
    except Exception:
        return {"received": True, "updated": False}

    if trans_status in ("00", "ACCEPTED", "PAID"):
        order_service.update_order_status(
            db,
            order.id,
            order_service.OrderStatusUpdateInput(
                payment_status=PaymentStatus.PAID,
                order_status=OrderStatus.CONFIRMED,
            ),
        )
        return {"received": True, "updated": True, "order_number": order_number}
    return {"received": True, "updated": False, "order_number": order_number}
