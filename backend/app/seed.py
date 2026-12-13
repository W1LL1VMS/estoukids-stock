from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import (
    DeliveryMethod,
    MovementType,
    Order,
    OrderItem,
    OrderStatus,
    PaymentMethod,
    PaymentStatus,
    Product,
    ProductType,
    ProductVariant,
    StockMovement,
)
from app.product_art import generate_product_svg
from app.services.sku_service import generate_unique_sku


SEED_CATALOG: list[dict] = [
    # --- 9 VÊTEMENTS ENFANTS & BÉBÉS (Modèle Âge : 2A à 14A) ---
    {
        "slug": "estoukids-salopette-denim",
        "silhouette": "pants",
        "name": "Ensemble Salopette Denim & T-Shirt Rayé",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "EstouKids Studio",
        "category": "Pantalons & Jeans",
        "description": "Salopette en coton denim souple respirant avec bretelles réglables et t-shirt marin en coton bio inclus.",
        "purchase_price": Decimal("9500"),
        "selling_price": Decimal("18500"),
        "primary_hex": "#2F5070",
        "accent_hex": "#D97A92",
        "variants": [
            ("2A", "Indigo Doux", "#2F5070", 7, 4),
            ("4A", "Indigo Doux", "#2F5070", 10, 5),
            ("6A", "Indigo Doux", "#2F5070", 3, 5),   # low_stock
            ("8A", "Indigo Doux", "#2F5070", 9, 4),
            ("10A", "Indigo Doux", "#2F5070", 0, 4),  # out_of_stock
            ("4A", "Écru Coton", "#EFE9DC", 8, 4),
            ("6A", "Écru Coton", "#EFE9DC", 6, 4),
        ],
        "sales": [("4A", "Indigo Doux", 8), ("6A", "Indigo Doux", 7), ("8A", "Indigo Doux", 5)],
        "returns": [("6A", "Indigo Doux", 1)],
    },
    {
        "slug": "estoukids-robe-plissee-fleurie",
        "silhouette": "dress",
        "name": "Robe Plissée Coton Bio Fleurie",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "Petit Soleil",
        "category": "Robes & Jupes",
        "description": "Robe légère à taille smockée en popeline de coton bio, coupe tournoyante et boutonnage dos en nacre.",
        "purchase_price": Decimal("8000"),
        "selling_price": Decimal("16000"),
        "primary_hex": "#D97A92",
        "accent_hex": "#25687D",
        "variants": [
            ("2A", "Rose Pétale", "#D97A92", 6, 3),
            ("3A", "Rose Pétale", "#D97A92", 9, 4),
            ("4A", "Rose Pétale", "#D97A92", 2, 4),   # low_stock
            ("6A", "Rose Pétale", "#D97A92", 8, 4),
            ("8A", "Rose Pétale", "#D97A92", 5, 3),
            ("4A", "Bleu Lagon", "#25687D", 7, 4),
            ("6A", "Bleu Lagon", "#25687D", 6, 4),
        ],
        "sales": [("3A", "Rose Pétale", 6), ("4A", "Rose Pétale", 9), ("6A", "Bleu Lagon", 4)],
        "returns": [],
    },
    {
        "slug": "estoukids-bomber-matelasse",
        "silhouette": "jacket",
        "name": "Veste Bomber Matelassée Déperlante",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "EstouKids Studio",
        "category": "Vestes & Manteaux",
        "description": "Blouson léger coupe-vent et déperlant, doublure jersey doux et bord-côte rayé aux poignets.",
        "purchase_price": Decimal("12000"),
        "selling_price": Decimal("24500"),
        "primary_hex": "#25687D",
        "accent_hex": "#E8A838",
        "variants": [
            ("4A", "Bleu Pétrole", "#25687D", 8, 4),
            ("6A", "Bleu Pétrole", "#25687D", 11, 5),
            ("8A", "Bleu Pétrole", "#25687D", 3, 5),  # low_stock
            ("10A", "Bleu Pétrole", "#25687D", 7, 4),
            ("12A", "Bleu Pétrole", "#25687D", 5, 3),
            ("8A", "Kaki Savane", "#556046", 6, 4),
            ("10A", "Kaki Savane", "#556046", 4, 4),  # low_stock
        ],
        "sales": [("6A", "Bleu Pétrole", 6), ("8A", "Bleu Pétrole", 7)],
        "returns": [],
    },
    {
        "slug": "estoukids-hoodie-etoiles",
        "silhouette": "hoodie",
        "name": "Hoodie Molleton Doux Étoiles",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "Mini Tribu",
        "category": "Sweats & Hoodies",
        "description": "Sweat à capuche en molleton gratté ultra-confortable 320g, poche kangourou et broderie étoile poitrine.",
        "purchase_price": Decimal("7500"),
        "selling_price": Decimal("15000"),
        "primary_hex": "#E8A838",
        "accent_hex": "#1E293B",
        "variants": [
            ("4A", "Miel Doré", "#E8A838", 10, 4),
            ("6A", "Miel Doré", "#E8A838", 14, 5),
            ("8A", "Miel Doré", "#E8A838", 9, 5),
            ("10A", "Miel Doré", "#E8A838", 5, 4),
            ("12A", "Miel Doré", "#E8A838", 0, 3),   # out_of_stock
            ("6A", "Gris Nuage", "#9CA3AF", 11, 5),
            ("8A", "Gris Nuage", "#9CA3AF", 3, 4),   # low_stock
        ],
        "sales": [("6A", "Miel Doré", 10), ("8A", "Gris Nuage", 7), ("12A", "Miel Doré", 4)],
        "returns": [("6A", "Miel Doré", 1)],
    },
    {
        "slug": "estoukids-tshirt-coton-graphique",
        "silhouette": "tshirt",
        "name": "T-Shirt Coton Peigné Graphique",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "EstouKids Basics",
        "category": "T-Shirts & Tops",
        "description": "T-shirt 100% coton peigné bio doux sur la peau, col rond renforcé qui ne se déforme pas au lavage.",
        "purchase_price": Decimal("3200"),
        "selling_price": Decimal("7000"),
        "primary_hex": "#F8F6F0",
        "accent_hex": "#25687D",
        "variants": [
            ("2A", "Blanc Nuage", "#F8F6F0", 16, 6),
            ("4A", "Blanc Nuage", "#F8F6F0", 20, 8),
            ("6A", "Blanc Nuage", "#F8F6F0", 18, 8),
            ("8A", "Blanc Nuage", "#F8F6F0", 14, 6),
            ("10A", "Blanc Nuage", "#F8F6F0", 11, 5),
            ("12A", "Blanc Nuage", "#F8F6F0", 4, 5),  # low_stock
            ("14A", "Blanc Nuage", "#F8F6F0", 8, 4),
            ("6A", "Vert Sauge", "#6B7F6E", 15, 6),
            ("8A", "Bleu Marine", "#1E293B", 13, 6),
        ],
        "sales": [("4A", "Blanc Nuage", 15), ("6A", "Blanc Nuage", 14), ("6A", "Vert Sauge", 9), ("8A", "Bleu Marine", 8)],
        "returns": [("6A", "Blanc Nuage", 1)],
    },
    {
        "slug": "estoukids-pull-tricot-torsade",
        "silhouette": "knit",
        "name": "Pull Tricot Torsadé Laine Douce",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "Petit Nuage",
        "category": "Pulls & Maille",
        "description": "Maille coton et laine douce anti-démangeaisons, point torsadé classique pour l'école et les sorties.",
        "purchase_price": Decimal("8500"),
        "selling_price": Decimal("17500"),
        "primary_hex": "#F3EDE2",
        "accent_hex": "#B45309",
        "variants": [
            ("2A", "Écru Crème", "#F3EDE2", 6, 3),
            ("4A", "Écru Crème", "#F3EDE2", 9, 4),
            ("6A", "Écru Crème", "#F3EDE2", 2, 4),   # low_stock
            ("8A", "Écru Crème", "#F3EDE2", 7, 4),
            ("10A", "Bleu Marine", "#1E293B", 8, 4),
            ("12A", "Bleu Marine", "#1E293B", 5, 3),
        ],
        "sales": [("4A", "Écru Crème", 5), ("6A", "Écru Crème", 6)],
        "returns": [],
    },
    {
        "slug": "estoukids-chemise-oxford-ceremonie",
        "silhouette": "shirt",
        "name": "Chemise Oxford Cérémonie Coton Bio",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "Maison Bambin",
        "category": "Chemises & Surchemises",
        "description": "Chemise élégante en tissu Oxford léger facile à repasser, idéale pour les fêtes et cérémonies familiales.",
        "purchase_price": Decimal("6500"),
        "selling_price": Decimal("13500"),
        "primary_hex": "#9BB7D4",
        "accent_hex": "#1E3A5F",
        "variants": [
            ("3A", "Bleu Ciel", "#9BB7D4", 9, 4),
            ("4A", "Bleu Ciel", "#9BB7D4", 12, 5),
            ("6A", "Bleu Ciel", "#9BB7D4", 10, 5),
            ("8A", "Bleu Ciel", "#9BB7D4", 8, 4),
            ("10A", "Blanc Optique", "#FFFFFF", 11, 5),
            ("12A", "Blanc Optique", "#FFFFFF", 7, 4),
        ],
        "sales": [("4A", "Bleu Ciel", 6), ("10A", "Blanc Optique", 5)],
        "returns": [],
    },
    {
        "slug": "estoukids-chino-confort",
        "silhouette": "pants",
        "name": "Pantalon Chino Confort Taille Élastiquée",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "EstouKids Basics",
        "category": "Pantalons & Jeans",
        "description": "Twill extensible très résistant aux genoux, taille ajustable intérieure par élastique boutonné.",
        "purchase_price": Decimal("6000"),
        "selling_price": Decimal("12500"),
        "primary_hex": "#D6C7B2",
        "accent_hex": "#556046",
        "variants": [
            ("4A", "Sable", "#D6C7B2", 10, 4),
            ("6A", "Sable", "#D6C7B2", 14, 5),
            ("8A", "Sable", "#D6C7B2", 11, 5),
            ("10A", "Sable", "#D6C7B2", 7, 4),
            ("14A", "Sable", "#D6C7B2", 5, 3),
            ("6A", "Kaki Olive", "#556046", 9, 4),
            ("8A", "Kaki Olive", "#556046", 3, 4),   # low_stock
        ],
        "sales": [("6A", "Sable", 7), ("8A", "Kaki Olive", 6)],
        "returns": [],
    },
    {
        "slug": "estoukids-trench-pluie-raye",
        "silhouette": "trench",
        "name": "Trench Pluie Doublé Coton Rayé",
        "product_type": ProductType.CLOTHING,
        "size_system": "age",
        "brand": "Petit Soleil",
        "category": "Vestes & Manteaux",
        "description": "Imperméable coupe-vent chic avec capuche amovible et doublure marinière en coton doux.",
        "purchase_price": Decimal("11500"),
        "selling_price": Decimal("23000"),
        "primary_hex": "#C19A6B",
        "accent_hex": "#25687D",
        "variants": [
            ("3A", "Camel", "#C19A6B", 6, 3),
            ("4A", "Camel", "#C19A6B", 8, 4),
            ("6A", "Camel", "#C19A6B", 2, 4),        # low_stock
            ("8A", "Camel", "#C19A6B", 6, 3),
            ("10A", "Camel", "#C19A6B", 5, 3),
        ],
        "sales": [("4A", "Camel", 5), ("6A", "Camel", 6)],
        "returns": [],
    },
    # --- 6 CHAUSSURES ENFANTS & BÉBÉS (Pointures EU 20 à 38) ---
    {
        "slug": "estoukids-sneakers-scratch-premiers-pas",
        "silhouette": "sneaker",
        "name": "Sneakers Scratch Cuir Souple Premiers Pas",
        "product_type": ProductType.SHOES,
        "size_system": "european",
        "brand": "EstouKids Walk",
        "category": "Sneakers",
        "description": "Double velcro facile à enfiler seul, contrefort maintien cheville et semelle antidérapante ultra-souple.",
        "purchase_price": Decimal("9000"),
        "selling_price": Decimal("18000"),
        "primary_hex": "#F5F5F4",
        "accent_hex": "#25687D",
        "variants": [
            ("20", "Blanc / Pétrole", "#F5F5F4", 7, 4),
            ("22", "Blanc / Pétrole", "#F5F5F4", 10, 5),
            ("24", "Blanc / Pétrole", "#F5F5F4", 3, 5),   # low_stock
            ("26", "Blanc / Pétrole", "#F5F5F4", 9, 5),
            ("28", "Blanc / Pétrole", "#F5F5F4", 0, 4),   # out_of_stock
            ("22", "Blanc / Rose", "#D97A92", 8, 4),
            ("24", "Blanc / Rose", "#D97A92", 7, 4),
        ],
        "sales": [("22", "Blanc / Pétrole", 9), ("24", "Blanc / Pétrole", 10), ("28", "Blanc / Pétrole", 8)],
        "returns": [("24", "Blanc / Pétrole", 1)],
    },
    {
        "slug": "kidorun-baskets-runner-ecole",
        "silhouette": "trail",
        "name": "Baskets Runner Légères École & Sport",
        "product_type": ProductType.SHOES,
        "size_system": "european",
        "brand": "KidoRun",
        "category": "Running & Trail",
        "description": "Mesh respirant ultra-léger, amorti souple et embout renforcé résistant aux cours de récréation.",
        "purchase_price": Decimal("10500"),
        "selling_price": Decimal("21500"),
        "primary_hex": "#1E293B",
        "accent_hex": "#38BDF8",
        "variants": [
            ("28", "Marine / Ciel", "#1E293B", 8, 4),
            ("30", "Marine / Ciel", "#1E293B", 11, 5),
            ("32", "Marine / Ciel", "#1E293B", 4, 5),     # low_stock
            ("34", "Marine / Ciel", "#1E293B", 9, 4),
            ("36", "Marine / Ciel", "#1E293B", 7, 4),
            ("38", "Marine / Ciel", "#1E293B", 0, 3),     # out_of_stock
            ("32", "Sable / Orange", "#C9B393", 7, 4),
        ],
        "sales": [("30", "Marine / Ciel", 8), ("32", "Marine / Ciel", 11), ("38", "Marine / Ciel", 6)],
        "returns": [],
    },
    {
        "slug": "soleil-dor-sandales-tressees",
        "silhouette": "sandal",
        "name": "Sandales Cuir Tressé Semelle Ergonomique",
        "product_type": ProductType.SHOES,
        "size_system": "european",
        "brand": "Soleil d'Or",
        "category": "Sandales & Mules",
        "description": "Cuir véritable souple, boucle réglable rapide à la cheville et semelle anatomique respirante.",
        "purchase_price": Decimal("6800"),
        "selling_price": Decimal("14000"),
        "primary_hex": "#C19A6B",
        "accent_hex": "#8B5A2B",
        "variants": [
            ("22", "Camel Doré", "#C19A6B", 8, 4),
            ("24", "Camel Doré", "#C19A6B", 10, 4),
            ("26", "Camel Doré", "#C19A6B", 12, 5),
            ("28", "Camel Doré", "#C19A6B", 3, 4),        # low_stock
            ("30", "Camel Doré", "#C19A6B", 9, 4),
            ("32", "Camel Doré", "#C19A6B", 7, 4),
            ("34", "Camel Doré", "#C19A6B", 5, 3),
        ],
        "sales": [("26", "Camel Doré", 7), ("28", "Camel Doré", 8)],
        "returns": [],
    },
    {
        "slug": "maison-bambin-bottines-chelsea",
        "silhouette": "boot",
        "name": "Bottines Chelsea Souples Imperméables",
        "product_type": ProductType.SHOES,
        "size_system": "european",
        "brand": "Maison Bambin",
        "category": "Boots & Bottines",
        "description": "Zip latéral intérieur pour un chaussage facile, cuir velours traité anti-pluie et semelle crantée.",
        "purchase_price": Decimal("12500"),
        "selling_price": Decimal("26000"),
        "primary_hex": "#7C4D2B",
        "accent_hex": "#A16207",
        "variants": [
            ("24", "Tabac", "#7C4D2B", 5, 3),
            ("26", "Tabac", "#7C4D2B", 7, 4),
            ("28", "Tabac", "#7C4D2B", 2, 4),             # low_stock
            ("30", "Tabac", "#7C4D2B", 8, 4),
            ("32", "Tabac", "#7C4D2B", 6, 4),
            ("34", "Tabac", "#7C4D2B", 5, 3),
            ("36", "Noir", "#18181B", 6, 3),
        ],
        "sales": [("28", "Tabac", 6), ("30", "Tabac", 5)],
        "returns": [],
    },
    {
        "slug": "maison-bambin-mocassins-ceremonie",
        "silhouette": "loafer",
        "name": "Mocassins Cérémonie Cuir Souple",
        "product_type": ProductType.SHOES,
        "size_system": "european",
        "brand": "Maison Bambin",
        "category": "Mocassins & Derbies",
        "description": "Mocassins habillés cousus main en cuir lisse souple, intérieur cuir respirant et semelle antidérapante.",
        "purchase_price": Decimal("11000"),
        "selling_price": Decimal("22500"),
        "primary_hex": "#5E1B24",
        "accent_hex": "#9F1239",
        "variants": [
            ("25", "Bordeaux", "#5E1B24", 6, 3),
            ("27", "Bordeaux", "#5E1B24", 8, 4),
            ("29", "Bordeaux", "#5E1B24", 7, 4),
            ("31", "Bordeaux", "#5E1B24", 2, 4),          # low_stock
            ("33", "Bordeaux", "#5E1B24", 6, 3),
            ("35", "Noir", "#141413", 8, 4),
            ("37", "Noir", "#141413", 5, 3),
        ],
        "sales": [("27", "Bordeaux", 4), ("31", "Bordeaux", 6)],
        "returns": [],
    },
    {
        "slug": "mini-tribu-sneakers-montantes-toile",
        "silhouette": "sneaker",
        "name": "Sneakers Montantes Toile & Velours",
        "product_type": ProductType.SHOES,
        "size_system": "european",
        "brand": "Mini Tribu",
        "category": "Sneakers",
        "description": "Toile de coton épaisse, empiècements suédine et lacets élastiques avec zip latéral pratique.",
        "purchase_price": Decimal("8200"),
        "selling_price": Decimal("16500"),
        "primary_hex": "#EAE4D6",
        "accent_hex": "#D97A92",
        "variants": [
            ("23", "Crème / Rose", "#EAE4D6", 7, 4),
            ("25", "Crème / Rose", "#EAE4D6", 9, 4),
            ("27", "Crème / Rose", "#EAE4D6", 11, 5),
            ("29", "Crème / Rose", "#EAE4D6", 8, 4),
            ("31", "Crème / Rose", "#EAE4D6", 3, 4),      # low_stock
            ("34", "Crème / Rose", "#EAE4D6", 6, 4),
            ("36", "Crème / Rose", "#EAE4D6", 5, 3),
        ],
        "sales": [("27", "Crème / Rose", 8), ("31", "Crème / Rose", 7)],
        "returns": [],
    },
]


def seed_database_if_empty(db: Session) -> bool:
    """Seed 15 realistic EstouKids children/baby products in FCFA + historical movements + sample orders."""
    existing_count = db.scalar(select(func.count(Product.id))) or 0
    if existing_count > 0:
        return False

    now = datetime.now(timezone.utc)
    reserved_skus: set[str] = set()
    order_seq = 1040
    seeded_variants_by_slug: dict[str, list[tuple[Product, ProductVariant]]] = {}

    for item_idx, item in enumerate(SEED_CATALOG):
        image_url = generate_product_svg(
            slug=item["slug"],
            silhouette_key=item["silhouette"],
            brand=item["brand"],
            category=item["category"],
            primary_hex=item["primary_hex"],
            accent_hex=item["accent_hex"],
        )

        product = Product(
            name=item["name"],
            product_type=item["product_type"],
            size_system=item.get("size_system", "european"),
            brand=item["brand"],
            category=item["category"],
            description=item["description"],
            purchase_price=item["purchase_price"],
            selling_price=item["selling_price"],
            image_url=image_url,
            created_at=now - timedelta(days=20 - (item_idx % 8)),
        )
        db.add(product)
        db.flush()

        variant_map: dict[tuple[str, str], ProductVariant] = {}
        seeded_variants_by_slug[item["slug"]] = []
        sales_lookup = {(sz, col): qty for sz, col, qty in item.get("sales", [])}
        returns_lookup = {(sz, col): qty for sz, col, qty in item.get("returns", [])}

        for size, color, color_hex, final_stock, threshold in item["variants"]:
            sku = generate_unique_sku(
                db=db,
                product_type=item["product_type"],
                brand=item["brand"],
                category=item["category"],
                color=color,
                size=size,
                reserved_skus=reserved_skus,
            )
            sold_qty = sales_lookup.get((size, color), 0)
            ret_qty = returns_lookup.get((size, color), 0)
            initial_restock = final_stock + sold_qty - ret_qty

            variant = ProductVariant(
                product_id=product.id,
                sku=sku,
                size=size,
                color=color,
                color_hex=color_hex,
                stock_quantity=final_stock,
                min_stock_threshold=threshold,
            )
            db.add(variant)
            db.flush()
            variant_map[(size, color)] = variant
            seeded_variants_by_slug[item["slug"]].append((product, variant))

            if initial_restock > 0:
                restock_time = now - timedelta(days=13 - (item_idx % 4), hours=(item_idx * 2) % 10)
                db.add(
                    StockMovement(
                        variant_id=variant.id,
                        movement_type=MovementType.RESTOCK,
                        quantity_delta=initial_restock,
                        previous_stock=0,
                        new_stock=initial_restock,
                        unit_price=item["purchase_price"],
                        reference=f"FOURN-{item_idx + 1:02d}26",
                        note=f"Réception fournisseur {item['brand']}",
                        created_at=restock_time,
                    )
                )

            running_stock = initial_restock
            if sold_qty > 0:
                chunks = _split_into_orders(sold_qty)
                for chunk_i, chunk_qty in enumerate(chunks):
                    order_seq += 1
                    days_ago = max(0, (item_idx + chunk_i * 3) % 12)
                    hours_ago = (order_seq * 3) % 18
                    sale_time = now - timedelta(days=days_ago, hours=hours_ago)
                    prev = running_stock
                    running_stock = max(0, running_stock - chunk_qty)
                    db.add(
                        StockMovement(
                            variant_id=variant.id,
                            movement_type=MovementType.SALE,
                            quantity_delta=-chunk_qty,
                            previous_stock=prev,
                            new_stock=running_stock,
                            unit_price=item["selling_price"],
                            reference=f"EST-2026-{order_seq}",
                            note="Commande boutique en ligne EstouKids",
                            created_at=sale_time,
                        )
                    )

            if ret_qty > 0:
                order_seq += 1
                prev = running_stock
                running_stock = running_stock + ret_qty
                db.add(
                    StockMovement(
                        variant_id=variant.id,
                        movement_type=MovementType.RETURN,
                        quantity_delta=ret_qty,
                        previous_stock=prev,
                        new_stock=running_stock,
                        unit_price=item["selling_price"],
                        reference=f"RET-2026-{order_seq}",
                        note="Retour client — échange de taille enfant",
                        created_at=now - timedelta(days=1 + (item_idx % 4), hours=4),
                    )
                )

        if item_idx in (2, 10):
            first_variant = next(iter(variant_map.values()))
            prev = first_variant.stock_quantity
            db.add(
                StockMovement(
                    variant_id=first_variant.id,
                    movement_type=MovementType.ADJUSTMENT,
                    quantity_delta=1,
                    previous_stock=max(0, prev - 1),
                    new_stock=prev,
                    unit_price=item["purchase_price"],
                    reference="INV-ESTOUKIDS-2026",
                    note="Écart positif constaté lors du comptage boutique",
                    created_at=now - timedelta(days=2, hours=6),
                )
            )

    # Seed 4 realistic sample customer orders with receipts (Wave, Orange Money, Card, COD)
    sample_orders = [
        {
            "order_number": f"EST-{now.year}-0001",
            "customer_name": "Aminata Koné",
            "customer_phone": "+225 07 48 12 90 11",
            "customer_email": "aminata.kone@exemple.ci",
            "delivery_method": DeliveryMethod.DELIVERY,
            "shipping_address": "Cocody Riviera Palmeraie, Rue des Jardins",
            "shipping_city": "Abidjan",
            "payment_method": PaymentMethod.WAVE,
            "payment_status": PaymentStatus.PAID,
            "payment_reference": "WV-20261205-A91F",
            "payment_account_masked": "••• •• 90 11",
            "order_status": OrderStatus.DELIVERED,
            "days_ago": 3,
            "picks": [("estoukids-robe-plissee-fleurie", 0, 1), ("estoukids-sneakers-scratch-premiers-pas", 1, 1)],
        },
        {
            "order_number": f"EST-{now.year}-0002",
            "customer_name": "Moussa Diallo",
            "customer_phone": "+225 05 64 21 33 08",
            "customer_email": "moussa.diallo@exemple.ci",
            "delivery_method": DeliveryMethod.DELIVERY,
            "shipping_address": "Marcory Zone 4, Boulevard VGE",
            "shipping_city": "Abidjan",
            "payment_method": PaymentMethod.ORANGE_MONEY,
            "payment_status": PaymentStatus.PAID,
            "payment_reference": "OM-20261206-7B2C",
            "payment_account_masked": "••• •• 33 08",
            "order_status": OrderStatus.SHIPPED,
            "days_ago": 2,
            "picks": [("estoukids-salopette-denim", 1, 1), ("kidorun-baskets-runner-ecole", 1, 1)],
        },
        {
            "order_number": f"EST-{now.year}-0003",
            "customer_name": "Claire Mensah",
            "customer_phone": "+225 01 52 80 44 19",
            "customer_email": "claire.mensah@exemple.ci",
            "delivery_method": DeliveryMethod.PICKUP,
            "shipping_address": None,
            "shipping_city": "Boutique EstouKids Plateau",
            "payment_method": PaymentMethod.CARD,
            "payment_status": PaymentStatus.PAID,
            "payment_reference": "CB-20261207-4D8E",
            "payment_account_masked": "•••• •••• •••• 4242",
            "order_status": OrderStatus.PREPARING,
            "days_ago": 1,
            "picks": [("estoukids-tshirt-coton-graphique", 1, 2), ("soleil-dor-sandales-tressees", 2, 1)],
        },
        {
            "order_number": f"EST-{now.year}-0004",
            "customer_name": "Ibrahim Traoré",
            "customer_phone": "+225 07 89 15 62 04",
            "customer_email": None,
            "delivery_method": DeliveryMethod.DELIVERY,
            "shipping_address": "Yopougon Niangon, Carrefour Académie",
            "shipping_city": "Abidjan",
            "payment_method": PaymentMethod.CASH_ON_DELIVERY,
            "payment_status": PaymentStatus.PENDING_COD,
            "payment_reference": "COD-20261208-1F3A",
            "payment_account_masked": "Espèces / Mobile Money au livreur",
            "order_status": OrderStatus.CONFIRMED,
            "days_ago": 0,
            "picks": [("estoukids-hoodie-etoiles", 1, 1), ("estoukids-chino-confort", 1, 1)],
        },
    ]

    for spec in sample_orders:
        order_items: list[OrderItem] = []
        subtotal = Decimal("0")
        for slug, var_idx, qty in spec["picks"]:
            prod, var = seeded_variants_by_slug[slug][var_idx]
            unit_p = var.effective_selling_price
            line_t = unit_p * qty
            subtotal += line_t
            order_items.append(
                OrderItem(
                    variant_id=var.id,
                    product_id=prod.id,
                    product_name=prod.name,
                    brand=prod.brand,
                    product_type=prod.product_type,
                    sku=var.sku,
                    size=var.size,
                    color=var.color,
                    color_hex=var.color_hex,
                    image_url=prod.image_url,
                    quantity=qty,
                    unit_price=unit_p,
                    line_total=line_t,
                )
            )
        ship_fee = (
            Decimal("0")
            if spec["delivery_method"] == DeliveryMethod.PICKUP or subtotal >= Decimal("35000")
            else Decimal("2000")
        )
        created_dt = now - timedelta(days=spec["days_ago"], hours=3)
        db.add(
            Order(
                order_number=spec["order_number"],
                receipt_code=f"RC-{spec['order_number']}",
                customer_name=spec["customer_name"],
                customer_phone=spec["customer_phone"],
                customer_email=spec["customer_email"],
                delivery_method=spec["delivery_method"],
                shipping_address=spec["shipping_address"],
                shipping_city=spec["shipping_city"],
                payment_method=spec["payment_method"],
                payment_status=spec["payment_status"],
                payment_reference=spec["payment_reference"],
                payment_account_masked=spec["payment_account_masked"],
                order_status=spec["order_status"],
                currency="FCFA",
                subtotal=subtotal,
                shipping_fee=ship_fee,
                total_amount=subtotal + ship_fee,
                paid_at=created_dt if spec["payment_status"] == PaymentStatus.PAID else None,
                created_at=created_dt,
                items=order_items,
            )
        )

    db.commit()
    return True


def _split_into_orders(total: int) -> list[int]:
    if total <= 3:
        return [total]
    parts: list[int] = []
    remaining = total
    step_pattern = [3, 2, 3, 2, 2, 1]
    idx = 0
    while remaining > 0:
        take = min(remaining, step_pattern[idx % len(step_pattern)])
        parts.append(take)
        remaining -= take
        idx += 1
    return parts
