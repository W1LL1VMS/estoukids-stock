from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.config import AGE_CLOTHING_SIZES, AGE_SHOE_SIZES, CLOTHING_SIZES, SHOE_SIZES
from app.models import MovementType, ProductType

StockStatus = Literal["in_stock", "low_stock", "out_of_stock"]
SizeSystem = Literal["european", "age"]


def validate_size_for_type(
    size: str,
    product_type: ProductType,
    size_system: SizeSystem | None = None,
) -> str:
    cleaned = size.strip().upper()
    if product_type == ProductType.CLOTHING:
        if size_system == "european":
            valid_sizes = CLOTHING_SIZES
            label = "vêtements modèle européen (XS à XXL)"
        elif size_system == "age":
            valid_sizes = AGE_CLOTHING_SIZES
            label = "vêtements modèle âge (0-3M à 16A)"
        else:
            valid_sizes = (*CLOTHING_SIZES, *AGE_CLOTHING_SIZES)
            label = "vêtements (européen XS–XXL ou âge 0-3M–16A)"
    else:
        if size_system == "european":
            valid_sizes = SHOE_SIZES
            label = "chaussures modèle européen (EU 18 à 46)"
        elif size_system == "age":
            valid_sizes = AGE_SHOE_SIZES
            label = "chaussures modèle âge (0-3M à 14A)"
        else:
            valid_sizes = (*SHOE_SIZES, *AGE_SHOE_SIZES)
            label = "chaussures (européen EU 18–46 ou âge 0-3M–14A)"

    if cleaned not in valid_sizes:
        raise ValueError(
            f"Taille '{size}' invalide pour les {label}. Tailles autorisées : {', '.join(valid_sizes)}."
        )
    return cleaned


class VariantCreateInput(BaseModel):
    size: str = Field(..., min_length=1, max_length=16)
    color: str = Field(..., min_length=1, max_length=60)
    color_hex: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    stock_quantity: int = Field(default=0, ge=0, le=100000)
    min_stock_threshold: int = Field(default=5, ge=0, le=10000)
    purchase_price: Decimal | None = Field(default=None, ge=0)
    selling_price: Decimal | None = Field(default=None, ge=0)

    @field_validator("color")
    @classmethod
    def clean_color(cls, v: str) -> str:
        cleaned = v.strip()
        if not cleaned:
            raise ValueError("La couleur ne peut pas être vide.")
        return cleaned


class VariantUpdateInput(BaseModel):
    size: str | None = Field(default=None, min_length=1, max_length=16)
    color: str | None = Field(default=None, min_length=1, max_length=60)
    color_hex: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    min_stock_threshold: int | None = Field(default=None, ge=0, le=10000)
    purchase_price: Decimal | None = Field(default=None, ge=0)
    selling_price: Decimal | None = Field(default=None, ge=0)


class VariantOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    sku: str
    size: str
    color: str
    color_hex: str | None
    purchase_price: float
    selling_price: float
    stock_quantity: int
    min_stock_threshold: int
    stock_status: StockStatus
    stock_purchase_value: float
    stock_selling_value: float
    potential_margin: float
    created_at: datetime
    updated_at: datetime


class ProductCreateInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=180)
    product_type: ProductType
    size_system: SizeSystem = Field(default="european")
    brand: str = Field(..., min_length=1, max_length=100)
    category: str = Field(..., min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    purchase_price: Decimal = Field(..., ge=0)
    selling_price: Decimal = Field(..., ge=0)
    image_url: str | None = Field(default=None, max_length=500)
    variants: list[VariantCreateInput] = Field(..., min_length=1)

    @model_validator(mode="after")
    def validate_variants_and_sizes(self) -> ProductCreateInput:
        seen: set[tuple[str, str]] = set()
        for variant in self.variants:
            variant.size = validate_size_for_type(variant.size, self.product_type, self.size_system)
            key = (variant.size, variant.color.lower())
            if key in seen:
                raise ValueError(
                    f"Variante en double détectée : taille {variant.size} / couleur {variant.color}."
                )
            seen.add(key)
        return self


class ProductUpdateInput(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=180)
    size_system: SizeSystem | None = None
    brand: str | None = Field(default=None, min_length=1, max_length=100)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    purchase_price: Decimal | None = Field(default=None, ge=0)
    selling_price: Decimal | None = Field(default=None, ge=0)
    image_url: str | None = Field(default=None, max_length=500)
    is_active: bool | None = None


class ProductOut(BaseModel):
    id: int
    name: str
    product_type: ProductType
    size_system: SizeSystem
    brand: str
    category: str
    description: str | None
    purchase_price: float
    selling_price: float
    unit_margin: float
    margin_rate: float
    image_url: str | None
    is_active: bool
    total_stock: int
    low_stock_variants: int
    out_of_stock_variants: int
    total_purchase_value: float
    total_selling_value: float
    colors: list[str]
    sizes: list[str]
    variants: list[VariantOut]
    created_at: datetime
    updated_at: datetime


class StockMovementCreateInput(BaseModel):
    variant_id: int
    movement_type: MovementType
    quantity: int | None = Field(default=None, description="Quantité positive pour restock/sale/return, ou delta signé pour adjustment.")
    target_stock: int | None = Field(default=None, ge=0, description="Optionnel pour adjustment : définir directement le stock réel compté.")
    reference: str | None = Field(default=None, max_length=100)
    note: str | None = Field(default=None, max_length=500)

    @model_validator(mode="after")
    def validate_movement_values(self) -> StockMovementCreateInput:
        if self.movement_type in (MovementType.RESTOCK, MovementType.SALE, MovementType.RETURN):
            if self.quantity is None or self.quantity <= 0:
                raise ValueError("La quantité doit être un entier strictement positif (> 0) pour ce type de mouvement.")
        elif self.movement_type == MovementType.ADJUSTMENT:
            if self.target_stock is None and (self.quantity is None or self.quantity == 0):
                raise ValueError("Un ajustement nécessite soit une variation non nulle (quantity), soit un stock cible (target_stock).")
        return self


class StockMovementOut(BaseModel):
    id: int
    variant_id: int
    sku: str
    product_id: int
    product_name: str
    product_type: ProductType
    brand: str
    size: str
    color: str
    color_hex: str | None
    movement_type: MovementType
    quantity_delta: int
    previous_stock: int
    new_stock: int
    unit_price: float | None
    reference: str | None
    note: str | None
    created_at: datetime


class AlertItemOut(BaseModel):
    variant_id: int
    product_id: int
    product_name: str
    product_type: ProductType
    brand: str
    category: str
    image_url: str | None
    sku: str
    size: str
    color: str
    color_hex: str | None
    stock_quantity: int
    min_stock_threshold: int
    deficit: int
    stock_status: StockStatus
    purchase_price: float
    selling_price: float
    suggested_restock_qty: int
    estimated_restock_cost: float


class TopSellerOut(BaseModel):
    product_id: int
    product_name: str
    product_type: ProductType
    brand: str
    category: str
    image_url: str | None
    units_sold: int
    units_returned: int
    net_units_sold: int
    revenue: float
    estimated_profit: float
    current_stock: int


class CategoryBreakdownOut(BaseModel):
    category: str
    product_type: ProductType
    product_count: int
    total_units: int
    purchase_value: float
    selling_value: float
    potential_margin: float


class TypeSummaryOut(BaseModel):
    product_type: ProductType
    label: str
    product_count: int
    variant_count: int
    total_units: int
    purchase_value: float
    selling_value: float
    alert_count: int


class DailySalesPointOut(BaseModel):
    date: str
    units_sold: int
    revenue: float
    restocked_units: int


class DashboardOut(BaseModel):
    total_products: int
    total_variants: int
    total_units_in_stock: int
    total_purchase_value: float
    total_selling_value: float
    potential_margin: float
    potential_margin_rate: float
    low_stock_count: int
    out_of_stock_count: int
    total_alerts_count: int
    total_units_sold: int
    total_revenue: float
    total_returns: int
    type_breakdown: list[TypeSummaryOut]
    category_breakdown: list[CategoryBreakdownOut]
    top_sellers: list[TopSellerOut]
    sales_trend: list[DailySalesPointOut]
    urgent_alerts: list[AlertItemOut]
    recent_movements: list[StockMovementOut]


class CatalogMetadataOut(BaseModel):
    clothing_sizes: list[str]
    shoe_sizes: list[str]
    age_clothing_sizes: list[str]
    age_shoe_sizes: list[str]
    brands: list[str]
    categories: list[str]
    colors: list[str]
