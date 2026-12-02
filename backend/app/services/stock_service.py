from __future__ import annotations

from decimal import Decimal

from fastapi import HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from app.config import AGE_CLOTHING_SIZES, AGE_SHOE_SIZES, CLOTHING_SIZES, SHOE_SIZES
from app.models import MovementType, Product, ProductType, ProductVariant, StockMovement
from app.schemas import (
    ProductCreateInput,
    ProductOut,
    ProductUpdateInput,
    StockMovementCreateInput,
    StockMovementOut,
    VariantCreateInput,
    VariantOut,
    VariantUpdateInput,
    validate_size_for_type,
)
from app.services.sku_service import generate_unique_sku

SIZE_ORDER: dict[str, int] = {
    **{s: idx for idx, s in enumerate(CLOTHING_SIZES)},
    **{s: idx + 50 for idx, s in enumerate(AGE_CLOTHING_SIZES)},
    **{s: idx + 120 for idx, s in enumerate(AGE_SHOE_SIZES)},
    **{s: idx + 200 for idx, s in enumerate(SHOE_SIZES)},
}


def serialize_variant(variant: ProductVariant) -> VariantOut:
    purchase = float(variant.effective_purchase_price)
    selling = float(variant.effective_selling_price)
    purchase_val = round(purchase * variant.stock_quantity, 2)
    selling_val = round(selling * variant.stock_quantity, 2)
    return VariantOut(
        id=variant.id,
        product_id=variant.product_id,
        sku=variant.sku,
        size=variant.size,
        color=variant.color,
        color_hex=variant.color_hex,
        purchase_price=purchase,
        selling_price=selling,
        stock_quantity=variant.stock_quantity,
        min_stock_threshold=variant.min_stock_threshold,
        stock_status=variant.stock_status,  # type: ignore[arg-type]
        stock_purchase_value=purchase_val,
        stock_selling_value=selling_val,
        potential_margin=round(selling_val - purchase_val, 2),
        created_at=variant.created_at,
        updated_at=variant.updated_at,
    )


def serialize_product(product: Product) -> ProductOut:
    sorted_variants = sorted(
        product.variants,
        key=lambda v: (v.color.lower(), SIZE_ORDER.get(v.size, 999), v.size),
    )
    variant_outs = [serialize_variant(v) for v in sorted_variants]

    total_stock = sum(v.stock_quantity for v in variant_outs)
    low_stock = sum(1 for v in variant_outs if v.stock_status == "low_stock")
    out_of_stock = sum(1 for v in variant_outs if v.stock_status == "out_of_stock")
    total_purchase_val = round(sum(v.stock_purchase_value for v in variant_outs), 2)
    total_selling_val = round(sum(v.stock_selling_value for v in variant_outs), 2)

    purchase = float(product.purchase_price)
    selling = float(product.selling_price)
    unit_margin = round(selling - purchase, 2)
    margin_rate = round(((selling - purchase) / selling) * 100, 1) if selling > 0 else 0.0

    colors = list(dict.fromkeys(v.color for v in variant_outs))
    sizes = sorted(
        list(dict.fromkeys(v.size for v in variant_outs)),
        key=lambda s: SIZE_ORDER.get(s, 999),
    )

    return ProductOut(
        id=product.id,
        name=product.name,
        product_type=product.product_type,
        size_system=product.size_system if product.size_system in ("european", "age") else "european",  # type: ignore[arg-type]
        brand=product.brand,
        category=product.category,
        description=product.description,
        purchase_price=purchase,
        selling_price=selling,
        unit_margin=unit_margin,
        margin_rate=margin_rate,
        image_url=product.image_url,
        is_active=product.is_active,
        total_stock=total_stock,
        low_stock_variants=low_stock,
        out_of_stock_variants=out_of_stock,
        total_purchase_value=total_purchase_val,
        total_selling_value=total_selling_val,
        colors=colors,
        sizes=sizes,
        variants=variant_outs,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def serialize_movement(movement: StockMovement) -> StockMovementOut:
    variant = movement.variant
    product = variant.product
    return StockMovementOut(
        id=movement.id,
        variant_id=movement.variant_id,
        sku=variant.sku,
        product_id=product.id,
        product_name=product.name,
        product_type=product.product_type,
        brand=product.brand,
        size=variant.size,
        color=variant.color,
        color_hex=variant.color_hex,
        movement_type=movement.movement_type,
        quantity_delta=movement.quantity_delta,
        previous_stock=movement.previous_stock,
        new_stock=movement.new_stock,
        unit_price=float(movement.unit_price) if movement.unit_price is not None else None,
        reference=movement.reference,
        note=movement.note,
        created_at=movement.created_at,
    )


def list_products(
    db: Session,
    search: str | None = None,
    product_type: ProductType | None = None,
    category: str | None = None,
    brand: str | None = None,
    size: str | None = None,
    color: str | None = None,
    stock_status: str | None = None,
) -> list[ProductOut]:
    stmt = select(Product).options(selectinload(Product.variants)).order_by(Product.created_at.desc(), Product.id.desc())

    if product_type:
        stmt = stmt.where(Product.product_type == product_type)
    if category:
        stmt = stmt.where(Product.category == category)
    if brand:
        stmt = stmt.where(Product.brand == brand)

    if search and search.strip():
        q = f"%{search.strip()}%"
        matching_product_ids = (
            select(ProductVariant.product_id)
            .where(or_(ProductVariant.sku.ilike(q), ProductVariant.color.ilike(q)))
        )
        stmt = stmt.where(
            or_(
                Product.name.ilike(q),
                Product.brand.ilike(q),
                Product.category.ilike(q),
                Product.id.in_(matching_product_ids),
            )
        )

    products = list(db.scalars(stmt).unique().all())

    results: list[ProductOut] = []
    size_norm = size.strip().upper() if size and size.strip() else None
    color_norm = color.strip().lower() if color and color.strip() else None

    for product in products:
        matching_variants = product.variants
        if size_norm:
            matching_variants = [v for v in matching_variants if v.size.upper() == size_norm]
        if color_norm:
            matching_variants = [v for v in matching_variants if v.color.lower() == color_norm]
        if stock_status == "out_of_stock":
            matching_variants = [v for v in matching_variants if v.stock_quantity == 0]
        elif stock_status == "low_stock":
            matching_variants = [
                v for v in matching_variants if 0 < v.stock_quantity <= v.min_stock_threshold
            ]
        elif stock_status == "alert":
            matching_variants = [
                v for v in matching_variants if v.stock_quantity <= v.min_stock_threshold
            ]
        elif stock_status == "in_stock":
            matching_variants = [
                v for v in matching_variants if v.stock_quantity > v.min_stock_threshold
            ]

        if (size_norm or color_norm or stock_status) and not matching_variants:
            continue

        results.append(serialize_product(product))

    return results


def get_product_or_404(db: Session, product_id: int) -> Product:
    product = db.scalar(
        select(Product).options(selectinload(Product.variants)).where(Product.id == product_id)
    )
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Article introuvable.")
    return product


def create_product(db: Session, payload: ProductCreateInput) -> ProductOut:
    product = Product(
        name=payload.name.strip(),
        product_type=payload.product_type,
        size_system=payload.size_system,
        brand=payload.brand.strip(),
        category=payload.category.strip(),
        description=payload.description.strip() if payload.description else None,
        purchase_price=payload.purchase_price,
        selling_price=payload.selling_price,
        image_url=payload.image_url.strip() if payload.image_url else None,
    )
    db.add(product)
    db.flush()

    reserved_skus: set[str] = set()
    for v_in in payload.variants:
        sku = generate_unique_sku(
            db=db,
            product_type=product.product_type,
            brand=product.brand,
            category=product.category,
            color=v_in.color,
            size=v_in.size,
            reserved_skus=reserved_skus,
        )
        variant = ProductVariant(
            product_id=product.id,
            sku=sku,
            size=v_in.size,
            color=v_in.color,
            color_hex=v_in.color_hex,
            purchase_price=v_in.purchase_price,
            selling_price=v_in.selling_price,
            stock_quantity=v_in.stock_quantity,
            min_stock_threshold=v_in.min_stock_threshold,
        )
        db.add(variant)
        db.flush()

        if v_in.stock_quantity > 0:
            db.add(
                StockMovement(
                    variant_id=variant.id,
                    movement_type=MovementType.RESTOCK,
                    quantity_delta=v_in.stock_quantity,
                    previous_stock=0,
                    new_stock=v_in.stock_quantity,
                    unit_price=variant.effective_purchase_price,
                    reference="INIT-CATALOGUE",
                    note="Stock initial à la création de l'article",
                )
            )

    db.commit()
    return serialize_product(get_product_or_404(db, product.id))


def update_product(db: Session, product_id: int, payload: ProductUpdateInput) -> ProductOut:
    product = get_product_or_404(db, product_id)
    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip() or None
        setattr(product, field, value)
    db.commit()
    return serialize_product(get_product_or_404(db, product_id))


def delete_product(db: Session, product_id: int) -> None:
    product = get_product_or_404(db, product_id)
    db.delete(product)
    db.commit()


def add_variant_to_product(db: Session, product_id: int, payload: VariantCreateInput) -> VariantOut:
    product = get_product_or_404(db, product_id)
    try:
        valid_size = validate_size_for_type(payload.size, product.product_type)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc

    existing = db.scalar(
        select(ProductVariant).where(
            ProductVariant.product_id == product.id,
            ProductVariant.size == valid_size,
            func.lower(ProductVariant.color) == payload.color.lower(),
        )
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Une variante taille {valid_size} / couleur {payload.color} existe déjà pour cet article.",
        )

    sku = generate_unique_sku(
        db=db,
        product_type=product.product_type,
        brand=product.brand,
        category=product.category,
        color=payload.color,
        size=valid_size,
    )
    variant = ProductVariant(
        product_id=product.id,
        sku=sku,
        size=valid_size,
        color=payload.color,
        color_hex=payload.color_hex,
        purchase_price=payload.purchase_price,
        selling_price=payload.selling_price,
        stock_quantity=payload.stock_quantity,
        min_stock_threshold=payload.min_stock_threshold,
    )
    db.add(variant)
    db.flush()

    if payload.stock_quantity > 0:
        db.add(
            StockMovement(
                variant_id=variant.id,
                movement_type=MovementType.RESTOCK,
                quantity_delta=payload.stock_quantity,
                previous_stock=0,
                new_stock=payload.stock_quantity,
                unit_price=variant.effective_purchase_price,
                reference="INIT-VARIANTE",
                note="Stock initial à l'ajout de la variante",
            )
        )

    db.commit()
    db.refresh(variant)
    variant.product = product
    return serialize_variant(variant)


def update_variant(db: Session, variant_id: int, payload: VariantUpdateInput) -> VariantOut:
    variant = db.scalar(
        select(ProductVariant)
        .options(selectinload(ProductVariant.product))
        .where(ProductVariant.id == variant_id)
    )
    if not variant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variante introuvable.")

    update_data = payload.model_dump(exclude_unset=True)
    if "size" in update_data and update_data["size"] is not None:
        try:
            valid_size = validate_size_for_type(update_data["size"], variant.product.product_type)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
        next_color = (update_data.get("color") or variant.color).strip()
        conflict = db.scalar(
            select(ProductVariant).where(
                ProductVariant.product_id == variant.product_id,
                ProductVariant.id != variant.id,
                ProductVariant.size == valid_size,
                func.lower(ProductVariant.color) == next_color.lower(),
            )
        )
        if conflict:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Une variante taille {valid_size} / couleur {next_color} existe déjà pour cet article.",
            )
        update_data["size"] = valid_size

    for field, value in update_data.items():
        if isinstance(value, str):
            value = value.strip()
        setattr(variant, field, value)

    db.commit()
    db.refresh(variant)
    return serialize_variant(variant)


def delete_variant(db: Session, variant_id: int) -> None:
    variant = db.scalar(select(ProductVariant).where(ProductVariant.id == variant_id))
    if not variant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variante introuvable.")
    sibling_count = db.scalar(
        select(func.count(ProductVariant.id)).where(ProductVariant.product_id == variant.product_id)
    )
    if sibling_count is not None and sibling_count <= 1:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Impossible de supprimer la dernière variante d'un article. Supprimez l'article entier si nécessaire.",
        )
    db.delete(variant)
    db.commit()


def create_stock_movement(db: Session, payload: StockMovementCreateInput) -> StockMovementOut:
    variant = db.scalar(
        select(ProductVariant)
        .options(selectinload(ProductVariant.product))
        .where(ProductVariant.id == payload.variant_id)
    )
    if not variant:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Variante (SKU) introuvable.")

    prev_stock = variant.stock_quantity
    unit_price: Decimal

    if payload.movement_type == MovementType.RESTOCK:
        delta = int(payload.quantity or 0)
        new_stock = prev_stock + delta
        unit_price = variant.effective_purchase_price
    elif payload.movement_type == MovementType.SALE:
        qty = int(payload.quantity or 0)
        if qty > prev_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=(
                    f"Stock insuffisant pour {variant.sku} ({variant.product.name} - {variant.size}/{variant.color}) : "
                    f"stock disponible = {prev_stock}, sortie demandée = {qty}."
                ),
            )
        delta = -qty
        new_stock = prev_stock + delta
        unit_price = variant.effective_selling_price
    elif payload.movement_type == MovementType.RETURN:
        delta = int(payload.quantity or 0)
        new_stock = prev_stock + delta
        unit_price = variant.effective_selling_price
    else:  # ADJUSTMENT
        if payload.target_stock is not None:
            new_stock = payload.target_stock
            delta = new_stock - prev_stock
            if delta == 0:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail=f"Le stock est déjà exactement à {prev_stock} unité(s).",
                )
        else:
            delta = int(payload.quantity or 0)
            new_stock = prev_stock + delta
        if new_stock < 0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"L'ajustement ferait passer le stock en négatif ({new_stock}). Stock actuel : {prev_stock}.",
            )
        unit_price = variant.effective_purchase_price

    variant.stock_quantity = new_stock
    movement = StockMovement(
        variant_id=variant.id,
        movement_type=payload.movement_type,
        quantity_delta=delta,
        previous_stock=prev_stock,
        new_stock=new_stock,
        unit_price=unit_price,
        reference=payload.reference.strip() if payload.reference else None,
        note=payload.note.strip() if payload.note else None,
    )
    db.add(movement)
    db.commit()
    db.refresh(movement)
    movement.variant = variant
    return serialize_movement(movement)


def list_movements(
    db: Session,
    movement_type: MovementType | None = None,
    variant_id: int | None = None,
    product_id: int | None = None,
    search: str | None = None,
    limit: int = 100,
) -> list[StockMovementOut]:
    stmt = (
        select(StockMovement)
        .join(StockMovement.variant)
        .join(ProductVariant.product)
        .options(selectinload(StockMovement.variant).selectinload(ProductVariant.product))
        .order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
        .limit(limit)
    )

    if movement_type:
        stmt = stmt.where(StockMovement.movement_type == movement_type)
    if variant_id:
        stmt = stmt.where(StockMovement.variant_id == variant_id)
    if product_id:
        stmt = stmt.where(ProductVariant.product_id == product_id)
    if search and search.strip():
        q = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                ProductVariant.sku.ilike(q),
                Product.name.ilike(q),
                Product.brand.ilike(q),
                StockMovement.reference.ilike(q),
                StockMovement.note.ilike(q),
            )
        )

    rows = list(db.scalars(stmt).unique().all())
    return [serialize_movement(m) for m in rows]
