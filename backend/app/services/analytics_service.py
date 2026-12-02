from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.config import AGE_CLOTHING_SIZES, AGE_SHOE_SIZES, CLOTHING_SIZES, SHOE_SIZES
from app.models import MovementType, Product, ProductType, ProductVariant, StockMovement
from app.schemas import (
    AlertItemOut,
    CatalogMetadataOut,
    CategoryBreakdownOut,
    DailySalesPointOut,
    DashboardOut,
    TopSellerOut,
    TypeSummaryOut,
)
from app.services.stock_service import SIZE_ORDER, serialize_movement


def get_alerts(
    db: Session,
    severity: str | None = None,
    product_type: ProductType | None = None,
) -> list[AlertItemOut]:
    stmt = (
        select(ProductVariant)
        .join(ProductVariant.product)
        .options(selectinload(ProductVariant.product))
        .where(ProductVariant.stock_quantity <= ProductVariant.min_stock_threshold)
    )
    if product_type:
        stmt = stmt.where(Product.product_type == product_type)
    if severity == "out_of_stock":
        stmt = stmt.where(ProductVariant.stock_quantity == 0)
    elif severity == "low_stock":
        stmt = stmt.where(ProductVariant.stock_quantity > 0)

    variants = list(db.scalars(stmt).unique().all())

    alerts: list[AlertItemOut] = []
    for v in variants:
        deficit = max(v.min_stock_threshold - v.stock_quantity, 0)
        # Suggested restock restores stock to at least 2.5x threshold (min 6 units)
        target_healthy = max(v.min_stock_threshold * 3, 8)
        suggested = max(target_healthy - v.stock_quantity, 1)
        purchase = float(v.effective_purchase_price)
        selling = float(v.effective_selling_price)
        alerts.append(
            AlertItemOut(
                variant_id=v.id,
                product_id=v.product.id,
                product_name=v.product.name,
                product_type=v.product.product_type,
                brand=v.product.brand,
                category=v.product.category,
                image_url=v.product.image_url,
                sku=v.sku,
                size=v.size,
                color=v.color,
                color_hex=v.color_hex,
                stock_quantity=v.stock_quantity,
                min_stock_threshold=v.min_stock_threshold,
                deficit=deficit,
                stock_status=v.stock_status,  # type: ignore[arg-type]
                purchase_price=purchase,
                selling_price=selling,
                suggested_restock_qty=suggested,
                estimated_restock_cost=round(suggested * purchase, 2),
            )
        )

    alerts.sort(
        key=lambda a: (
            0 if a.stock_status == "out_of_stock" else 1,
            a.stock_quantity,
            -a.deficit,
            a.product_name.lower(),
            SIZE_ORDER.get(a.size, 999),
        )
    )
    return alerts


def get_dashboard(db: Session) -> DashboardOut:
    products = list(
        db.scalars(select(Product).options(selectinload(Product.variants))).unique().all()
    )
    movements = list(
        db.scalars(
            select(StockMovement)
            .options(selectinload(StockMovement.variant).selectinload(ProductVariant.product))
            .order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
        )
        .unique()
        .all()
    )

    total_products = len(products)
    total_variants = 0
    total_units = 0
    total_purchase_value = 0.0
    total_selling_value = 0.0
    low_stock_count = 0
    out_of_stock_count = 0

    type_acc: dict[ProductType, dict[str, float | int]] = {
        ProductType.CLOTHING: {
            "product_count": 0,
            "variant_count": 0,
            "total_units": 0,
            "purchase_value": 0.0,
            "selling_value": 0.0,
            "alert_count": 0,
        },
        ProductType.SHOES: {
            "product_count": 0,
            "variant_count": 0,
            "total_units": 0,
            "purchase_value": 0.0,
            "selling_value": 0.0,
            "alert_count": 0,
        },
    }

    category_acc: dict[tuple[str, ProductType], dict[str, float | int]] = {}
    product_current_stock: dict[int, int] = {}

    for p in products:
        t_bucket = type_acc[p.product_type]
        t_bucket["product_count"] += 1

        cat_key = (p.category, p.product_type)
        if cat_key not in category_acc:
            category_acc[cat_key] = {
                "product_count": 0,
                "total_units": 0,
                "purchase_value": 0.0,
                "selling_value": 0.0,
            }
        category_acc[cat_key]["product_count"] += 1

        p_stock = 0
        for v in p.variants:
            total_variants += 1
            t_bucket["variant_count"] += 1
            qty = v.stock_quantity
            p_stock += qty
            total_units += qty
            t_bucket["total_units"] += qty
            category_acc[cat_key]["total_units"] += qty

            p_val = float(v.effective_purchase_price) * qty
            s_val = float(v.effective_selling_price) * qty
            total_purchase_value += p_val
            total_selling_value += s_val
            t_bucket["purchase_value"] += p_val
            t_bucket["selling_value"] += s_val
            category_acc[cat_key]["purchase_value"] += p_val
            category_acc[cat_key]["selling_value"] += s_val

            if v.stock_status == "out_of_stock":
                out_of_stock_count += 1
                t_bucket["alert_count"] += 1
            elif v.stock_status == "low_stock":
                low_stock_count += 1
                t_bucket["alert_count"] += 1

        product_current_stock[p.id] = p_stock

    total_purchase_value = round(total_purchase_value, 2)
    total_selling_value = round(total_selling_value, 2)
    potential_margin = round(total_selling_value - total_purchase_value, 2)
    potential_margin_rate = (
        round((potential_margin / total_selling_value) * 100, 1)
        if total_selling_value > 0
        else 0.0
    )

    # Sales & trend analytics
    total_units_sold = 0
    total_revenue = 0.0
    total_returns = 0

    sales_by_product: dict[int, dict[str, object]] = {}
    daily_map: dict[str, dict[str, float | int]] = defaultdict(
        lambda: {"units_sold": 0, "revenue": 0.0, "restocked_units": 0}
    )

    today = datetime.now(timezone.utc).date()
    start_day = today - timedelta(days=13)
    for offset in range(14):
        day_str = (start_day + timedelta(days=offset)).isoformat()
        _ = daily_map[day_str]

    for m in movements:
        variant = m.variant
        product = variant.product
        day_str = m.created_at.date().isoformat()

        if m.movement_type == MovementType.SALE:
            qty_sold = abs(m.quantity_delta)
            unit_sell = float(m.unit_price) if m.unit_price is not None else float(variant.effective_selling_price)
            unit_buy = float(variant.effective_purchase_price)
            rev = unit_sell * qty_sold
            profit = (unit_sell - unit_buy) * qty_sold

            total_units_sold += qty_sold
            total_revenue += rev

            if day_str in daily_map:
                daily_map[day_str]["units_sold"] += qty_sold
                daily_map[day_str]["revenue"] += rev

            entry = sales_by_product.setdefault(
                product.id,
                {
                    "product": product,
                    "units_sold": 0,
                    "units_returned": 0,
                    "revenue": 0.0,
                    "profit": 0.0,
                },
            )
            entry["units_sold"] = int(entry["units_sold"]) + qty_sold
            entry["revenue"] = float(entry["revenue"]) + rev
            entry["profit"] = float(entry["profit"]) + profit

        elif m.movement_type == MovementType.RETURN:
            qty_ret = abs(m.quantity_delta)
            total_returns += qty_ret
            unit_sell = float(m.unit_price) if m.unit_price is not None else float(variant.effective_selling_price)
            unit_buy = float(variant.effective_purchase_price)

            entry = sales_by_product.setdefault(
                product.id,
                {
                    "product": product,
                    "units_sold": 0,
                    "units_returned": 0,
                    "revenue": 0.0,
                    "profit": 0.0,
                },
            )
            entry["units_returned"] = int(entry["units_returned"]) + qty_ret
            entry["revenue"] = max(0.0, float(entry["revenue"]) - unit_sell * qty_ret)
            entry["profit"] = float(entry["profit"]) - (unit_sell - unit_buy) * qty_ret

        elif m.movement_type == MovementType.RESTOCK:
            if day_str in daily_map:
                daily_map[day_str]["restocked_units"] += max(m.quantity_delta, 0)

    top_sellers: list[TopSellerOut] = []
    for p_id, data in sales_by_product.items():
        p = data["product"]
        assert isinstance(p, Product)
        sold = int(data["units_sold"])
        returned = int(data["units_returned"])
        net_sold = max(sold - returned, 0)
        if sold <= 0:
            continue
        top_sellers.append(
            TopSellerOut(
                product_id=p.id,
                product_name=p.name,
                product_type=p.product_type,
                brand=p.brand,
                category=p.category,
                image_url=p.image_url,
                units_sold=sold,
                units_returned=returned,
                net_units_sold=net_sold,
                revenue=round(float(data["revenue"]), 2),
                estimated_profit=round(float(data["profit"]), 2),
                current_stock=product_current_stock.get(p_id, 0),
            )
        )

    top_sellers.sort(key=lambda item: (-item.net_units_sold, -item.revenue))
    top_sellers = top_sellers[:7]

    type_breakdown = [
        TypeSummaryOut(
            product_type=ProductType.CLOTHING,
            label="Vêtements",
            product_count=int(type_acc[ProductType.CLOTHING]["product_count"]),
            variant_count=int(type_acc[ProductType.CLOTHING]["variant_count"]),
            total_units=int(type_acc[ProductType.CLOTHING]["total_units"]),
            purchase_value=round(float(type_acc[ProductType.CLOTHING]["purchase_value"]), 2),
            selling_value=round(float(type_acc[ProductType.CLOTHING]["selling_value"]), 2),
            alert_count=int(type_acc[ProductType.CLOTHING]["alert_count"]),
        ),
        TypeSummaryOut(
            product_type=ProductType.SHOES,
            label="Chaussures",
            product_count=int(type_acc[ProductType.SHOES]["product_count"]),
            variant_count=int(type_acc[ProductType.SHOES]["variant_count"]),
            total_units=int(type_acc[ProductType.SHOES]["total_units"]),
            purchase_value=round(float(type_acc[ProductType.SHOES]["purchase_value"]), 2),
            selling_value=round(float(type_acc[ProductType.SHOES]["selling_value"]), 2),
            alert_count=int(type_acc[ProductType.SHOES]["alert_count"]),
        ),
    ]

    category_breakdown = [
        CategoryBreakdownOut(
            category=cat,
            product_type=p_type,
            product_count=int(vals["product_count"]),
            total_units=int(vals["total_units"]),
            purchase_value=round(float(vals["purchase_value"]), 2),
            selling_value=round(float(vals["selling_value"]), 2),
            potential_margin=round(float(vals["selling_value"]) - float(vals["purchase_value"]), 2),
        )
        for (cat, p_type), vals in category_acc.items()
    ]
    category_breakdown.sort(key=lambda c: -c.selling_value)

    sales_trend = [
        DailySalesPointOut(
            date=day_str,
            units_sold=int(vals["units_sold"]),
            revenue=round(float(vals["revenue"]), 2),
            restocked_units=int(vals["restocked_units"]),
        )
        for day_str, vals in sorted(daily_map.items())
    ]

    urgent_alerts = get_alerts(db)[:8]
    recent_movements = [serialize_movement(m) for m in movements[:10]]

    return DashboardOut(
        total_products=total_products,
        total_variants=total_variants,
        total_units_in_stock=total_units,
        total_purchase_value=total_purchase_value,
        total_selling_value=total_selling_value,
        potential_margin=potential_margin,
        potential_margin_rate=potential_margin_rate,
        low_stock_count=low_stock_count,
        out_of_stock_count=out_of_stock_count,
        total_alerts_count=low_stock_count + out_of_stock_count,
        total_units_sold=total_units_sold,
        total_revenue=round(total_revenue, 2),
        total_returns=total_returns,
        type_breakdown=type_breakdown,
        category_breakdown=category_breakdown,
        top_sellers=top_sellers,
        sales_trend=sales_trend,
        urgent_alerts=urgent_alerts,
        recent_movements=recent_movements,
    )


def get_catalog_metadata(db: Session) -> CatalogMetadataOut:
    brands = sorted(
        set(db.scalars(select(Product.brand).distinct()).all()),
        key=lambda x: x.lower(),
    )
    categories = sorted(
        set(db.scalars(select(Product.category).distinct()).all()),
        key=lambda x: x.lower(),
    )
    colors = sorted(
        set(db.scalars(select(ProductVariant.color).distinct()).all()),
        key=lambda x: x.lower(),
    )
    return CatalogMetadataOut(
        clothing_sizes=list(CLOTHING_SIZES),
        shoe_sizes=list(SHOE_SIZES),
        age_clothing_sizes=list(AGE_CLOTHING_SIZES),
        age_shoe_sizes=list(AGE_SHOE_SIZES),
        brands=brands,
        categories=categories,
        colors=colors,
    )
