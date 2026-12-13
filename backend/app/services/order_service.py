from __future__ import annotations

import secrets
from datetime import datetime, timezone
from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.models import (
    DeliveryMethod,
    MovementType,
    Order,
    OrderItem,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    ProductVariant,
    StockMovement,
)
from app.schemas import OrderCreateInput, OrderItemOut, OrderOut, OrderStatusUpdateInput
from app.services import payment_gateway

PAYMENT_PREFIXES: dict[PaymentMethod, str] = {
    PaymentMethod.WAVE: "WV",
    PaymentMethod.ORANGE_MONEY: "OM",
    PaymentMethod.MTN_MOMO: "MM",
    PaymentMethod.CARD: "CB",
    PaymentMethod.CASH_ON_DELIVERY: "COD",
}

PAYMENT_LABELS: dict[PaymentMethod, str] = {
    PaymentMethod.WAVE: "Wave Mobile Money",
    PaymentMethod.ORANGE_MONEY: "Orange Money",
    PaymentMethod.MTN_MOMO: "MTN MoMo",
    PaymentMethod.CARD: "Carte bancaire",
    PaymentMethod.CASH_ON_DELIVERY: "Paiement à la livraison",
}


def serialize_order_item(item: OrderItem) -> OrderItemOut:
    return OrderItemOut(
        id=item.id,
        variant_id=item.variant_id,
        product_id=item.product_id,
        product_name=item.product_name,
        brand=item.brand,
        product_type=item.product_type,
        sku=item.sku,
        size=item.size,
        color=item.color,
        color_hex=item.color_hex,
        image_url=item.image_url,
        quantity=item.quantity,
        unit_price=float(item.unit_price),
        line_total=float(item.line_total),
    )


def serialize_order(order: Order) -> OrderOut:
    return OrderOut(
        id=order.id,
        order_number=order.order_number,
        receipt_code=order.receipt_code,
        customer_name=order.customer_name,
        customer_phone=order.customer_phone,
        customer_email=order.customer_email,
        delivery_method=order.delivery_method,
        delivery_zone=order.delivery_zone,
        shipping_address=order.shipping_address,
        shipping_city=order.shipping_city,
        notes=order.notes,
        promo_code=order.promo_code,
        discount_amount=float(order.discount_amount or 0),
        payment_method=order.payment_method,
        payment_status=order.payment_status,
        payment_reference=order.payment_reference,
        payment_account_masked=order.payment_account_masked,
        order_status=order.order_status,
        currency=order.currency,
        subtotal=float(order.subtotal),
        shipping_fee=float(order.shipping_fee),
        total_amount=float(order.total_amount),
        items_count=sum(i.quantity for i in order.items),
        items=[serialize_order_item(i) for i in order.items],
        paid_at=order.paid_at,
        created_at=order.created_at,
        updated_at=order.updated_at,
    )


def _generate_order_number(db: Session) -> str:
    year = datetime.now(timezone.utc).year
    prefix = f"EST-{year}-"
    existing_count = db.scalar(
        select(func.count(Order.id)).where(Order.order_number.like(f"{prefix}%"))
    ) or 0
    seq = existing_count + 1
    while True:
        candidate = f"{prefix}{seq:04d}"
        exists = db.scalar(select(Order.id).where(Order.order_number == candidate))
        if not exists:
            return candidate
        seq += 1


def _mask_payment_account(
    method: PaymentMethod,
    phone: str | None,
    card_last4: str | None,
) -> str | None:
    if method == PaymentMethod.CARD:
        digits = "".join(ch for ch in (card_last4 or "") if ch.isdigit())[-4:]
        return f"•••• •••• •••• {digits or '4242'}"
    if method in (PaymentMethod.WAVE, PaymentMethod.ORANGE_MONEY, PaymentMethod.MTN_MOMO):
        raw = (phone or "").strip()
        digits = "".join(ch for ch in raw if ch.isdigit())
        if len(digits) >= 4:
            return f"••• •• {digits[-4:-2]} {digits[-2:]}"
        return raw or None
    return "Espèces / Mobile Money au livreur"


def create_order(db: Session, payload: OrderCreateInput) -> OrderOut:
    qty_by_variant: dict[int, int] = {}
    for item in payload.items:
        qty_by_variant[item.variant_id] = qty_by_variant.get(item.variant_id, 0) + item.quantity

    variant_ids = list(qty_by_variant.keys())
    variants = list(
        db.scalars(
            select(ProductVariant)
            .options(selectinload(ProductVariant.product))
            .where(ProductVariant.id.in_(variant_ids))
        )
        .unique()
        .all()
    )
    variant_map = {v.id: v for v in variants}

    for vid, requested_qty in qty_by_variant.items():
        variant = variant_map.get(vid)
        if not variant or not variant.product.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"L'article sélectionné (variante #{vid}) n'est plus disponible.",
            )
        if variant.stock_quantity < requested_qty:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Stock insuffisant pour {variant.product.name} ({variant.size} / {variant.color}) : "
                    f"{variant.stock_quantity} disponible(s), {requested_qty} demandé(s)."
                ),
            )

    now = datetime.now(timezone.utc)
    order_number = _generate_order_number(db)
    receipt_code = f"RC-{order_number}"
    pay_prefix = PAYMENT_PREFIXES[payload.payment_method]
    payment_ref = f"{pay_prefix}-{now.strftime('%Y%m%d')}-{secrets.token_hex(2).upper()}"

    is_instant_paid = payload.payment_method != PaymentMethod.CASH_ON_DELIVERY
    payment_status = PaymentStatus.PAID if is_instant_paid else PaymentStatus.PENDING_COD

    subtotal = Decimal("0")
    order_items: list[OrderItem] = []

    for vid, qty in qty_by_variant.items():
        variant = variant_map[vid]
        product = variant.product
        unit_price = variant.effective_selling_price
        line_total = unit_price * qty
        subtotal += line_total

        order_items.append(
            OrderItem(
                variant_id=variant.id,
                product_id=product.id,
                product_name=product.name,
                brand=product.brand,
                product_type=product.product_type,
                sku=variant.sku,
                size=variant.size,
                color=variant.color,
                color_hex=variant.color_hex,
                image_url=product.image_url,
                quantity=qty,
                unit_price=unit_price,
                line_total=line_total,
            )
        )

    applied_promo_code: str | None = None
    discount_amount = Decimal("0")

    shipping_fee = payment_gateway.get_delivery_fee(
        delivery_method=payload.delivery_method.value,
        zone_code=payload.delivery_zone,
    )

    total_amount = subtotal + shipping_fee

    order = Order(
        order_number=order_number,
        receipt_code=receipt_code,
        customer_name=payload.customer_name.strip(),
        customer_phone=payload.customer_phone.strip(),
        customer_email=payload.customer_email.strip() if payload.customer_email else None,
        delivery_method=payload.delivery_method,
        delivery_zone=payload.delivery_zone if payload.delivery_method == DeliveryMethod.DELIVERY else None,
        shipping_address=payload.shipping_address.strip() if payload.shipping_address else None,
        shipping_city=payload.shipping_city.strip() if payload.shipping_city else None,
        notes=payload.notes.strip() if payload.notes else None,
        promo_code=applied_promo_code,
        discount_amount=discount_amount,
        payment_method=payload.payment_method,
        payment_status=payment_status,
        payment_reference=payment_ref,
        payment_account_masked=_mask_payment_account(
            payload.payment_method,
            payload.payment_phone or payload.customer_phone,
            payload.card_last4,
        ),
        order_status=OrderStatus.CONFIRMED,
        currency="FCFA",
        subtotal=subtotal,
        shipping_fee=shipping_fee,
        total_amount=total_amount,
        paid_at=now if is_instant_paid else None,
        items=order_items,
    )
    db.add(order)
    db.flush()

    payment_label = PAYMENT_LABELS[payload.payment_method]
    for vid, qty in qty_by_variant.items():
        variant = variant_map[vid]
        prev_stock = variant.stock_quantity
        new_stock = prev_stock - qty
        variant.stock_quantity = new_stock
        db.add(
            StockMovement(
                variant_id=variant.id,
                movement_type=MovementType.SALE,
                quantity_delta=-qty,
                previous_stock=prev_stock,
                new_stock=new_stock,
                unit_price=variant.effective_selling_price,
                reference=order_number,
                note=f"Commande boutique en ligne EstouKids — {payload.customer_name.strip()} ({payment_label})",
            )
        )

    db.commit()
    return serialize_order(get_order_or_404(db, order.id))


def get_order_or_404(db: Session, order_id: int) -> Order:
    order = db.scalar(
        select(Order).options(selectinload(Order.items)).where(Order.id == order_id)
    )
    if not order:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Commande introuvable.")
    return order


def get_order_by_number_or_404(db: Session, order_number: str) -> Order:
    cleaned = order_number.strip().upper()
    order = db.scalar(
        select(Order)
        .options(selectinload(Order.items))
        .where(
            or_(
                func.upper(Order.order_number) == cleaned,
                func.upper(Order.receipt_code) == cleaned,
                func.upper(Order.payment_reference) == cleaned,
            )
        )
    )
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Aucune commande trouvée pour la référence « {order_number} ».",
        )
    return order


def list_orders_by_phone(db: Session, phone: str) -> list[OrderOut]:
    digits = "".join(ch for ch in phone if ch.isdigit())
    if len(digits) < 6:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Veuillez saisir au moins 6 chiffres du numéro de téléphone.",
        )
    tail = digits[-8:]
    all_recent = list(
        db.scalars(
            select(Order)
            .options(selectinload(Order.items))
            .order_by(Order.created_at.desc(), Order.id.desc())
            .limit(250)
        )
        .unique()
        .all()
    )
    matched = [
        serialize_order(o)
        for o in all_recent
        if tail in "".join(ch for ch in o.customer_phone if ch.isdigit())
    ]
    return matched


def list_orders(
    db: Session,
    order_status: OrderStatus | None = None,
    payment_status: PaymentStatus | None = None,
    search: str | None = None,
    limit: int = 100,
) -> list[OrderOut]:
    stmt = (
        select(Order)
        .options(selectinload(Order.items))
        .order_by(Order.created_at.desc(), Order.id.desc())
        .limit(limit)
    )
    if order_status:
        stmt = stmt.where(Order.order_status == order_status)
    if payment_status:
        stmt = stmt.where(Order.payment_status == payment_status)
    if search and search.strip():
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Order.order_number.ilike(q),
                Order.customer_name.ilike(q),
                Order.customer_phone.ilike(q),
                Order.payment_reference.ilike(q),
                Order.shipping_city.ilike(q),
            )
        )
    rows = list(db.scalars(stmt).unique().all())
    return [serialize_order(o) for o in rows]


def update_order_status(
    db: Session,
    order_id: int,
    payload: OrderStatusUpdateInput,
) -> OrderOut:
    order = get_order_or_404(db, order_id)
    was_cancelled = order.order_status == OrderStatus.CANCELLED

    if payload.order_status is not None:
        if was_cancelled and payload.order_status != OrderStatus.CANCELLED:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Une commande déjà annulée ne peut pas être réactivée.",
            )
        order.order_status = payload.order_status

        if not was_cancelled and payload.order_status == OrderStatus.CANCELLED:
            for item in order.items:
                if item.variant_id is None:
                    continue
                variant = db.scalar(
                    select(ProductVariant).where(ProductVariant.id == item.variant_id)
                )
                if not variant:
                    continue
                prev = variant.stock_quantity
                variant.stock_quantity = prev + item.quantity
                db.add(
                    StockMovement(
                        variant_id=variant.id,
                        movement_type=MovementType.RETURN,
                        quantity_delta=item.quantity,
                        previous_stock=prev,
                        new_stock=variant.stock_quantity,
                        unit_price=item.unit_price,
                        reference=order.order_number,
                        note=f"Réintégration stock suite à l'annulation de {order.order_number}",
                    )
                )
            if order.payment_status == PaymentStatus.PAID:
                order.payment_status = PaymentStatus.REFUNDED

    if payload.payment_status is not None:
        order.payment_status = payload.payment_status
        if payload.payment_status == PaymentStatus.PAID and order.paid_at is None:
            order.paid_at = datetime.now(timezone.utc)

    db.commit()
    return serialize_order(get_order_or_404(db, order_id))
