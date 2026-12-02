from __future__ import annotations

from datetime import datetime, timedelta, timezone
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import MovementType, Product, ProductType, ProductVariant, StockMovement
from app.product_art import generate_product_svg
from app.services.sku_service import generate_unique_sku


SEED_CATALOG: list[dict] = [
    # --- 9 VÊTEMENTS (Grille XS, S, M, L, XL, XXL) ---
    {
        "slug": "veste-carhartt-michigan",
        "silhouette": "jacket",
        "name": "Veste Workwear Michigan Canvas",
        "product_type": ProductType.CLOTHING,
        "brand": "Carhartt WIP",
        "category": "Vestes & Manteaux",
        "description": "Veste iconique en toile Dearborn 12oz coton biologique, poches plaquées utilitaires et doublure légère.",
        "purchase_price": Decimal("78.00"),
        "selling_price": Decimal("189.00"),
        "primary_hex": "#8B5A2B",
        "accent_hex": "#D97706",
        "variants": [
            ("S", "Marron Hamilton", "#8B5A2B", 7, 4),
            ("M", "Marron Hamilton", "#8B5A2B", 3, 5),   # low_stock
            ("L", "Marron Hamilton", "#8B5A2B", 11, 5),
            ("XL", "Marron Hamilton", "#8B5A2B", 0, 4),  # out_of_stock
            ("M", "Noir", "#18181B", 9, 4),
            ("L", "Noir", "#18181B", 6, 4),
        ],
        "sales": [("M", "Marron Hamilton", 9), ("L", "Marron Hamilton", 6), ("M", "Noir", 5)],
        "returns": [("L", "Marron Hamilton", 1)],
    },
    {
        "slug": "pull-ami-merinos",
        "silhouette": "knit",
        "name": "Pull Col Rond Ami de Cœur Mérinos",
        "product_type": ProductType.CLOTHING,
        "brand": "AMI Paris",
        "category": "Pulls & Maille",
        "description": "Maille fine 100% laine mérinos extra-douce, coupe légèrement boxy et broderie cœur signature poitrine.",
        "purchase_price": Decimal("145.00"),
        "selling_price": Decimal("340.00"),
        "primary_hex": "#F3EDE2",
        "accent_hex": "#C83E37",
        "variants": [
            ("XS", "Écru", "#F3EDE2", 5, 3),
            ("S", "Écru", "#F3EDE2", 2, 4),   # low_stock
            ("M", "Écru", "#F3EDE2", 8, 5),
            ("L", "Écru", "#F3EDE2", 6, 4),
            ("M", "Bleu Marine", "#1E293B", 7, 4),
            ("XL", "Bleu Marine", "#1E293B", 4, 3),
        ],
        "sales": [("S", "Écru", 7), ("M", "Écru", 8), ("M", "Bleu Marine", 4)],
        "returns": [],
    },
    {
        "slug": "tshirt-asphalte-heavy",
        "silhouette": "tshirt",
        "name": "T-Shirt Heavyweight Jersey 260g",
        "product_type": ProductType.CLOTHING,
        "brand": "Asphalte",
        "category": "T-Shirts & Tops",
        "description": "Coton peigné épais 260g/m², col bord-côte indéformable et coupe droite intemporelle.",
        "purchase_price": Decimal("14.00"),
        "selling_price": Decimal("39.00"),
        "primary_hex": "#F8F6F0",
        "accent_hex": "#6B7F6E",
        "variants": [
            ("XS", "Blanc Cassé", "#F8F6F0", 14, 6),
            ("S", "Blanc Cassé", "#F8F6F0", 18, 6),
            ("M", "Blanc Cassé", "#F8F6F0", 22, 8),
            ("L", "Blanc Cassé", "#F8F6F0", 16, 8),
            ("XL", "Blanc Cassé", "#F8F6F0", 9, 5),
            ("XXL", "Blanc Cassé", "#F8F6F0", 4, 4),  # low_stock
            ("M", "Noir Carbone", "#1C1917", 19, 8),
            ("L", "Noir Carbone", "#1C1917", 12, 8),
            ("M", "Vert Sauge", "#6B7F6E", 10, 5),
        ],
        "sales": [("M", "Blanc Cassé", 16), ("L", "Blanc Cassé", 11), ("M", "Noir Carbone", 14), ("M", "Vert Sauge", 6)],
        "returns": [("L", "Blanc Cassé", 1)],
    },
    {
        "slug": "trench-sezane-gabardine",
        "silhouette": "trench",
        "name": "Trench Coat Gabardine Imperméable",
        "product_type": ProductType.CLOTHING,
        "brand": "Sézane",
        "category": "Vestes & Manteaux",
        "description": "Trench long double boutonnage en gabardine de coton déperlante avec ceinture à boucle écaille.",
        "purchase_price": Decimal("112.00"),
        "selling_price": Decimal("275.00"),
        "primary_hex": "#C19A6B",
        "accent_hex": "#78350F",
        "variants": [
            ("XS", "Camel", "#C19A6B", 6, 3),
            ("S", "Camel", "#C19A6B", 9, 4),
            ("M", "Camel", "#C19A6B", 2, 4),   # low_stock
            ("L", "Camel", "#C19A6B", 5, 3),
        ],
        "sales": [("S", "Camel", 6), ("M", "Camel", 7)],
        "returns": [("S", "Camel", 1)],
    },
    {
        "slug": "jean-apc-selvedge",
        "silhouette": "pants",
        "name": "Jean Selvedge Coupe Droite 13oz",
        "product_type": ProductType.CLOTHING,
        "brand": "A.P.C.",
        "category": "Pantalons & Jeans",
        "description": "Denim japonais selvedge brut 13oz, surpiqûres contrastées caramel et coupe droite unisexe.",
        "purchase_price": Decimal("76.00"),
        "selling_price": Decimal("195.00"),
        "primary_hex": "#22334D",
        "accent_hex": "#D97706",
        "variants": [
            ("S", "Indigo Brut", "#22334D", 8, 4),
            ("M", "Indigo Brut", "#22334D", 12, 5),
            ("L", "Indigo Brut", "#22334D", 4, 5),   # low_stock
            ("XL", "Indigo Brut", "#22334D", 7, 4),
            ("M", "Noir Délavé", "#333338", 10, 4),
            ("L", "Noir Délavé", "#333338", 6, 4),
        ],
        "sales": [("M", "Indigo Brut", 8), ("L", "Indigo Brut", 7), ("M", "Noir Délavé", 4)],
        "returns": [],
    },
    {
        "slug": "chemise-octobre-oxford",
        "silhouette": "shirt",
        "name": "Chemise Oxford Boutonnée Coton Bio",
        "product_type": ProductType.CLOTHING,
        "brand": "Octobre Éditions",
        "category": "Chemises & Surchemises",
        "description": "Tissu Oxford tissé au Portugal, col américain boutonné et finitions hirondelles de renfort.",
        "purchase_price": Decimal("42.00"),
        "selling_price": Decimal("105.00"),
        "primary_hex": "#9BB7D4",
        "accent_hex": "#1D4ED8",
        "variants": [
            ("S", "Bleu Ciel", "#9BB7D4", 9, 4),
            ("M", "Bleu Ciel", "#9BB7D4", 13, 5),
            ("L", "Bleu Ciel", "#9BB7D4", 10, 5),
            ("XL", "Bleu Ciel", "#9BB7D4", 6, 4),
            ("M", "Blanc Optique", "#FFFFFF", 11, 5),
            ("L", "Blanc Optique", "#FFFFFF", 8, 4),
        ],
        "sales": [("M", "Bleu Ciel", 7), ("M", "Blanc Optique", 6)],
        "returns": [],
    },
    {
        "slug": "hoodie-maison-labiche",
        "silhouette": "hoodie",
        "name": "Hoodie Molleton Brossé 420g",
        "product_type": ProductType.CLOTHING,
        "brand": "Maison Labiche",
        "category": "Sweats & Hoodies",
        "description": "Sweat à capuche molleton lourd 420g/m² intérieur gratté, poche kangourou et cordons tressés.",
        "purchase_price": Decimal("54.00"),
        "selling_price": Decimal("135.00"),
        "primary_hex": "#9CA3AF",
        "accent_hex": "#6D1D2A",
        "variants": [
            ("XS", "Gris Chiné", "#9CA3AF", 7, 4),
            ("S", "Gris Chiné", "#9CA3AF", 10, 5),
            ("M", "Gris Chiné", "#9CA3AF", 15, 5),
            ("L", "Gris Chiné", "#9CA3AF", 8, 5),
            ("XL", "Gris Chiné", "#9CA3AF", 5, 4),
            ("XXL", "Gris Chiné", "#9CA3AF", 0, 3),  # out_of_stock
            ("M", "Bordeaux", "#6D1D2A", 9, 4),
            ("L", "Bordeaux", "#6D1D2A", 3, 4),      # low_stock
        ],
        "sales": [("M", "Gris Chiné", 10), ("L", "Bordeaux", 6), ("XXL", "Gris Chiné", 3)],
        "returns": [("M", "Gris Chiné", 1)],
    },
    {
        "slug": "robe-sandro-satinee",
        "silhouette": "dress",
        "name": "Robe Midi Satinée Drapée",
        "product_type": ProductType.CLOTHING,
        "brand": "Sandro",
        "category": "Robes & Jupes",
        "description": "Robe midi fluide en viscose satinée, taille marquée par un drapé asymétrique et fente latérale.",
        "purchase_price": Decimal("98.00"),
        "selling_price": Decimal("265.00"),
        "primary_hex": "#1E5B4C",
        "accent_hex": "#10B981",
        "variants": [
            ("XS", "Émeraude", "#1E5B4C", 6, 3),
            ("S", "Émeraude", "#1E5B4C", 8, 4),
            ("M", "Émeraude", "#1E5B4C", 5, 4),
            ("L", "Émeraude", "#1E5B4C", 2, 3),   # low_stock
            ("S", "Noir", "#18181B", 7, 3),
            ("M", "Noir", "#18181B", 6, 3),
        ],
        "sales": [("S", "Émeraude", 5), ("M", "Noir", 4)],
        "returns": [],
    },
    {
        "slug": "chino-bonnegueule-twill",
        "silhouette": "pants",
        "name": "Pantalon Chino Twill Stretch",
        "product_type": ProductType.CLOTHING,
        "brand": "BonneGueule",
        "category": "Pantalons & Jeans",
        "description": "Twill de coton italien 290g légèrement extensible, coupe semi-ajustée et boutons en corozo.",
        "purchase_price": Decimal("52.00"),
        "selling_price": Decimal("130.00"),
        "primary_hex": "#D6C7B2",
        "accent_hex": "#556046",
        "variants": [
            ("S", "Sable", "#D6C7B2", 9, 4),
            ("M", "Sable", "#D6C7B2", 14, 5),
            ("L", "Sable", "#D6C7B2", 11, 5),
            ("XL", "Sable", "#D6C7B2", 7, 4),
            ("M", "Kaki Olive", "#556046", 10, 4),
            ("L", "Kaki Olive", "#556046", 8, 4),
        ],
        "sales": [("M", "Sable", 6), ("M", "Kaki Olive", 5)],
        "returns": [],
    },
    # --- 6 CHAUSSURES (Grille pointures EU 36 à 46) ---
    {
        "slug": "veja-campo-cuir",
        "silhouette": "sneaker",
        "name": "Sneakers Campo Chromefree Cuir",
        "product_type": ProductType.SHOES,
        "brand": "Veja",
        "category": "Sneakers",
        "description": "Cuir lisse tanné sans chrome, logo V en suède contrasté et semelle en caoutchouc d'Amazonie.",
        "purchase_price": Decimal("64.00"),
        "selling_price": Decimal("155.00"),
        "primary_hex": "#F5F5F4",
        "accent_hex": "#18181B",
        "variants": [
            ("37", "Blanc / Noir", "#F5F5F4", 8, 4),
            ("38", "Blanc / Noir", "#F5F5F4", 11, 5),
            ("39", "Blanc / Noir", "#F5F5F4", 3, 5),   # low_stock
            ("40", "Blanc / Noir", "#F5F5F4", 10, 5),
            ("41", "Blanc / Noir", "#F5F5F4", 9, 5),
            ("42", "Blanc / Noir", "#F5F5F4", 0, 5),   # out_of_stock
            ("43", "Blanc / Noir", "#F5F5F4", 7, 4),
            ("44", "Blanc / Noir", "#F5F5F4", 6, 4),
            ("41", "Blanc / Vert", "#2F5233", 8, 4),
            ("42", "Blanc / Vert", "#2F5233", 6, 4),
        ],
        "sales": [("38", "Blanc / Noir", 9), ("39", "Blanc / Noir", 10), ("42", "Blanc / Noir", 12), ("41", "Blanc / Vert", 5)],
        "returns": [("39", "Blanc / Noir", 1)],
    },
    {
        "slug": "new-balance-550-vintage",
        "silhouette": "sneaker",
        "name": "Sneakers 550 Vintage Basketball",
        "product_type": ProductType.SHOES,
        "brand": "New Balance",
        "category": "Sneakers",
        "description": "Silhouette rétro 1989 en cuir perforé crème, détails bleu marine et semelle cuvette adhérente.",
        "purchase_price": Decimal("58.00"),
        "selling_price": Decimal("140.00"),
        "primary_hex": "#EAE4D6",
        "accent_hex": "#1E3A5F",
        "variants": [
            ("36", "Crème / Marine", "#EAE4D6", 6, 3),
            ("38", "Crème / Marine", "#EAE4D6", 9, 4),
            ("40", "Crème / Marine", "#EAE4D6", 12, 5),
            ("41", "Crème / Marine", "#EAE4D6", 8, 5),
            ("42", "Crème / Marine", "#EAE4D6", 4, 5),  # low_stock
            ("43", "Crème / Marine", "#EAE4D6", 7, 4),
            ("44", "Crème / Marine", "#EAE4D6", 5, 4),
            ("45", "Crème / Marine", "#EAE4D6", 3, 3),  # low_stock
        ],
        "sales": [("40", "Crème / Marine", 8), ("42", "Crème / Marine", 9), ("43", "Crème / Marine", 6)],
        "returns": [("42", "Crème / Marine", 1)],
    },
    {
        "slug": "bobbies-chelsea-velours",
        "silhouette": "boot",
        "name": "Bottines Chelsea Cuir Veau Velours",
        "product_type": ProductType.SHOES,
        "brand": "Bobbies",
        "category": "Boots & Bottines",
        "description": "Fabriquées au Portugal en cuir suédé italien imperméabilisé, élastiques latéraux et semelle cuir cousu Blake.",
        "purchase_price": Decimal("95.00"),
        "selling_price": Decimal("235.00"),
        "primary_hex": "#7C4D2B",
        "accent_hex": "#A16207",
        "variants": [
            ("39", "Tabac", "#7C4D2B", 5, 3),
            ("40", "Tabac", "#7C4D2B", 7, 4),
            ("41", "Tabac", "#7C4D2B", 2, 4),  # low_stock
            ("42", "Tabac", "#7C4D2B", 8, 4),
            ("43", "Tabac", "#7C4D2B", 6, 4),
            ("44", "Tabac", "#7C4D2B", 4, 3),
            ("41", "Noir", "#18181B", 7, 3),
            ("42", "Noir", "#18181B", 6, 3),
        ],
        "sales": [("41", "Tabac", 6), ("42", "Tabac", 5), ("42", "Noir", 4)],
        "returns": [],
    },
    {
        "slug": "paraboot-michael-marron",
        "silhouette": "derby",
        "name": "Derbies Michael Cousu Norvégien",
        "product_type": ProductType.SHOES,
        "brand": "Paraboot",
        "category": "Mocassins & Derbies",
        "description": "Modèle patrimonial fabriqué en France, cuir pleine fleur gras et véritable montage cousu Norvégien sur gomme.",
        "purchase_price": Decimal("210.00"),
        "selling_price": Decimal("470.00"),
        "primary_hex": "#5C3317",
        "accent_hex": "#B45309",
        "variants": [
            ("40", "Marron Lisse", "#5C3317", 4, 2),
            ("41", "Marron Lisse", "#5C3317", 6, 3),
            ("42", "Marron Lisse", "#5C3317", 5, 3),
            ("43", "Marron Lisse", "#5C3317", 1, 3),  # low_stock
            ("44", "Marron Lisse", "#5C3317", 4, 2),
            ("45", "Marron Lisse", "#5C3317", 3, 2),
        ],
        "sales": [("42", "Marron Lisse", 4), ("43", "Marron Lisse", 5)],
        "returns": [],
    },
    {
        "slug": "salomon-xt6-gtx",
        "silhouette": "trail",
        "name": "Chaussures Trail XT-6 Gore-Tex",
        "product_type": ProductType.SHOES,
        "brand": "Salomon",
        "category": "Running & Trail",
        "description": "Membrane ePE Gore-Tex imperméable, laçage Quicklace, châssis Agile Chassis System et crampons Mud Contagrip.",
        "purchase_price": Decimal("88.00"),
        "selling_price": Decimal("200.00"),
        "primary_hex": "#27272A",
        "accent_hex": "#C9B393",
        "variants": [
            ("38", "Noir / Argent", "#27272A", 7, 4),
            ("40", "Noir / Argent", "#27272A", 9, 4),
            ("41", "Noir / Argent", "#27272A", 6, 4),
            ("42", "Noir / Argent", "#27272A", 11, 5),
            ("43", "Noir / Argent", "#27272A", 0, 4),  # out_of_stock
            ("44", "Noir / Argent", "#27272A", 8, 4),
            ("46", "Noir / Argent", "#27272A", 4, 3),
            ("42", "Sable / Ocre", "#C9B393", 7, 4),
        ],
        "sales": [("42", "Noir / Argent", 9), ("43", "Noir / Argent", 11), ("42", "Sable / Ocre", 5)],
        "returns": [("40", "Noir / Argent", 1)],
    },
    {
        "slug": "ghbass-weejuns-loafer",
        "silhouette": "loafer",
        "name": "Mocassins Penny Loafer Cuir Glacé",
        "product_type": ProductType.SHOES,
        "brand": "G.H. Bass",
        "category": "Mocassins & Derbies",
        "description": "L'original Weejuns cousu main à la cire, cuir poli bordeaux profond et semelle cuir renforcée.",
        "purchase_price": Decimal("82.00"),
        "selling_price": Decimal("195.00"),
        "primary_hex": "#5E1B24",
        "accent_hex": "#9F1239",
        "variants": [
            ("37", "Bordeaux", "#5E1B24", 6, 3),
            ("38", "Bordeaux", "#5E1B24", 8, 4),
            ("39", "Bordeaux", "#5E1B24", 7, 4),
            ("40", "Bordeaux", "#5E1B24", 5, 4),
            ("41", "Bordeaux", "#5E1B24", 2, 4),  # low_stock
            ("42", "Bordeaux", "#5E1B24", 9, 4),
            ("43", "Bordeaux", "#5E1B24", 6, 3),
            ("42", "Noir", "#141413", 8, 4),
        ],
        "sales": [("38", "Bordeaux", 5), ("41", "Bordeaux", 6), ("42", "Noir", 4)],
        "returns": [],
    },
]


def seed_database_if_empty(db: Session) -> bool:
    """Seed 15 realistic products + historical movements if the database is empty.

    Returns True if seeding was executed, False if data already exists.
    """
    existing_count = db.scalar(select(func.count(Product.id))) or 0
    if existing_count > 0:
        return False

    now = datetime.now(timezone.utc)
    reserved_skus: set[str] = set()
    order_seq = 1040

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

            # 1) Supplier initial restock movement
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

            # 2) Distribute sales over recent days for realistic chart trends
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
                            reference=f"CMD-2026-{order_seq}",
                            note="Commande boutique en ligne",
                            created_at=sale_time,
                        )
                    )

            # 3) Client return if any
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
                        note="Retour client — échange de taille (article conforme)",
                        created_at=now - timedelta(days=1 + (item_idx % 4), hours=4),
                    )
                )

        # Add one realistic inventory adjustment on two items
        if item_idx in (2, 10):
            first_variant = next(iter(variant_map.values()))
            prev = first_variant.stock_quantity
            # Keep final stock unchanged visually by recording a small historical +1 correction
            db.add(
                StockMovement(
                    variant_id=first_variant.id,
                    movement_type=MovementType.ADJUSTMENT,
                    quantity_delta=1,
                    previous_stock=max(0, prev - 1),
                    new_stock=prev,
                    unit_price=item["purchase_price"],
                    reference="INV-NOV-2026",
                    note="Écart positif constaté lors du comptage cyclique entrepôt",
                    created_at=now - timedelta(days=2, hours=6),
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
