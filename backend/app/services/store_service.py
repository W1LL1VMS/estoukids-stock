from __future__ import annotations

from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import PromoCode, PromoType, StoreSettings
from app.schemas import (
    PromoCodeCreateInput,
    PromoCodeOut,
    PromoValidateOut,
    StoreSettingsOut,
    StoreSettingsUpdateInput,
)

DEFAULT_PROMOS: list[dict] = [
    {
        "code": "BIENVENUE10",
        "description": "10% de réduction de bienvenue dès 10 000 FCFA",
        "promo_type": PromoType.PERCENT,
        "value": Decimal("10"),
        "min_order_amount": Decimal("10000"),
    },
    {
        "code": "ESTOU2000",
        "description": "2 000 FCFA offerts dès 15 000 FCFA d'achat",
        "promo_type": PromoType.FIXED,
        "value": Decimal("2000"),
        "min_order_amount": Decimal("15000"),
    },
    {
        "code": "LIVRAISON0",
        "description": "Livraison express offerte sans minimum",
        "promo_type": PromoType.FREE_SHIPPING,
        "value": Decimal("0"),
        "min_order_amount": Decimal("0"),
    },
]


def get_or_create_settings(db: Session) -> StoreSettings:
    settings = db.get(StoreSettings, 1)
    if not settings:
        settings = StoreSettings(id=1)
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def serialize_settings(s: StoreSettings) -> StoreSettingsOut:
    return StoreSettingsOut(
        store_name=s.store_name,
        tagline=s.tagline,
        announcement_bar=s.announcement_bar,
        whatsapp_phone=s.whatsapp_phone,
        contact_email=s.contact_email,
        store_address=s.store_address,
        instagram_handle=s.instagram_handle,
        free_shipping_threshold=float(s.free_shipping_threshold),
    )


def update_settings(db: Session, payload: StoreSettingsUpdateInput) -> StoreSettingsOut:
    settings = get_or_create_settings(db)
    data = payload.model_dump(exclude_unset=True)
    for k, v in data.items():
        if isinstance(v, str):
            v = v.strip()
        setattr(settings, k, v)
    db.commit()
    db.refresh(settings)
    return serialize_settings(settings)


def ensure_default_promos(db: Session) -> None:
    count = db.scalar(select(func.count(PromoCode.id))) or 0
    if count > 0:
        return
    for spec in DEFAULT_PROMOS:
        db.add(PromoCode(**spec))
    db.commit()


def serialize_promo(p: PromoCode) -> PromoCodeOut:
    return PromoCodeOut(
        id=p.id,
        code=p.code,
        description=p.description,
        promo_type=p.promo_type,
        value=float(p.value),
        min_order_amount=float(p.min_order_amount),
        max_uses=p.max_uses,
        uses_count=p.uses_count,
        is_active=p.is_active,
        created_at=p.created_at,
    )


def list_promos(db: Session, active_only: bool = False) -> list[PromoCodeOut]:
    ensure_default_promos(db)
    stmt = select(PromoCode).order_by(PromoCode.created_at.desc(), PromoCode.id.desc())
    if active_only:
        stmt = stmt.where(PromoCode.is_active.is_(True))
    return [serialize_promo(p) for p in db.scalars(stmt).all()]


def create_promo(db: Session, payload: PromoCodeCreateInput) -> PromoCodeOut:
    code = payload.code.strip().upper()
    existing = db.scalar(select(PromoCode).where(func.upper(PromoCode.code) == code))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Le code promo « {code} » existe déjà.",
        )
    promo = PromoCode(
        code=code,
        description=payload.description.strip(),
        promo_type=payload.promo_type,
        value=payload.value,
        min_order_amount=payload.min_order_amount,
        max_uses=payload.max_uses,
        is_active=True,
    )
    db.add(promo)
    db.commit()
    db.refresh(promo)
    return serialize_promo(promo)


def toggle_promo(db: Session, promo_id: int, is_active: bool) -> PromoCodeOut:
    promo = db.get(PromoCode, promo_id)
    if not promo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Code promo introuvable.")
    promo.is_active = is_active
    db.commit()
    db.refresh(promo)
    return serialize_promo(promo)


def delete_promo(db: Session, promo_id: int) -> None:
    promo = db.get(PromoCode, promo_id)
    if not promo:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Code promo introuvable.")
    db.delete(promo)
    db.commit()


def evaluate_promo(
    db: Session,
    code: str,
    subtotal: Decimal,
) -> tuple[PromoCode, Decimal, bool]:
    """Validate promo code against subtotal. Returns (promo, discount_fcfa, grants_free_shipping)."""
    ensure_default_promos(db)
    clean = code.strip().upper()
    promo = db.scalar(select(PromoCode).where(func.upper(PromoCode.code) == clean))
    if not promo or not promo.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Code promo « {clean} » invalide ou expiré.",
        )
    if promo.max_uses is not None and promo.uses_count >= promo.max_uses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Le code promo « {clean} » a atteint sa limite d'utilisation.",
        )
    if subtotal < promo.min_order_amount:
        min_fmt = f"{int(promo.min_order_amount):,}".replace(",", " ")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Minimum d'achat de {min_fmt} FCFA requis pour le code « {clean} ».",
        )

    if promo.promo_type == PromoType.PERCENT:
        discount = (subtotal * promo.value / Decimal("100")).quantize(Decimal("1"))
        return promo, min(discount, subtotal), False
    if promo.promo_type == PromoType.FIXED:
        return promo, min(promo.value, subtotal), False
    return promo, Decimal("0"), True


def validate_promo_preview(db: Session, code: str, subtotal: Decimal) -> PromoValidateOut:
    promo, discount, free_ship = evaluate_promo(db, code, subtotal)
    return PromoValidateOut(
        valid=True,
        code=promo.code,
        description=promo.description,
        promo_type=promo.promo_type,
        discount_amount=float(discount),
        free_shipping=free_ship,
    )
