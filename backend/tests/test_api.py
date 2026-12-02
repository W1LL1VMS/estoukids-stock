from __future__ import annotations

import io
from openpyxl import load_workbook
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from app.database import Base, create_db_engine, get_db
from app.main import app
from app.seed import seed_database_if_empty


@pytest.fixture()
def client(tmp_path):
    db_file = tmp_path / "test_atelier.db"
    test_engine = create_db_engine(f"sqlite:///{db_file.as_posix()}")
    TestingSessionLocal = sessionmaker(bind=test_engine, autocommit=False, autoflush=False, expire_on_commit=False)
    Base.metadata.create_all(bind=test_engine)

    db = TestingSessionLocal()
    try:
        seed_database_if_empty(db)
    finally:
        db.close()

    def override_get_db():
        session = TestingSessionLocal()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    test_engine.dispose()


def test_seeded_catalog_has_15_products_and_unique_skus(client: TestClient):
    resp = client.get("/api/products")
    assert resp.status_code == 200
    products = resp.json()
    assert len(products) == 15

    clothing = [p for p in products if p["product_type"] == "clothing"]
    shoes = [p for p in products if p["product_type"] == "shoes"]
    assert len(clothing) == 9
    assert len(shoes) == 6

    all_skus = [v["sku"] for p in products for v in p["variants"]]
    assert len(all_skus) == len(set(all_skus))
    assert len(all_skus) >= 90


def test_size_grid_validation_enforced(client: TestClient):
    # Clothing cannot accept shoe size 42
    bad_clothing = {
        "name": "Test Pull",
        "product_type": "clothing",
        "brand": "TestBrand",
        "category": "Pulls & Maille",
        "purchase_price": 40,
        "selling_price": 100,
        "variants": [{"size": "42", "color": "Noir", "stock_quantity": 5, "min_stock_threshold": 2}],
    }
    resp = client.post("/api/products", json=bad_clothing)
    assert resp.status_code == 422

    # Shoes cannot accept clothing size M
    bad_shoes = {
        "name": "Test Sneaker",
        "product_type": "shoes",
        "brand": "TestBrand",
        "category": "Sneakers",
        "purchase_price": 50,
        "selling_price": 130,
        "variants": [{"size": "M", "color": "Blanc", "stock_quantity": 5, "min_stock_threshold": 2}],
    }
    resp2 = client.post("/api/products", json=bad_shoes)
    assert resp2.status_code == 422


def test_create_product_generates_unique_skus_and_stock_movements(client: TestClient):
    payload = {
        "name": "Blouson Cuir Aviateur",
        "product_type": "clothing",
        "brand": "Sandro",
        "category": "Vestes & Manteaux",
        "purchase_price": 160.0,
        "selling_price": 390.0,
        "variants": [
            {"size": "M", "color": "Noir", "color_hex": "#18181B", "stock_quantity": 10, "min_stock_threshold": 3},
            {"size": "L", "color": "Noir", "color_hex": "#18181B", "stock_quantity": 2, "min_stock_threshold": 3},
        ],
    }
    resp = client.post("/api/products", json=payload)
    assert resp.status_code == 201
    created = resp.json()
    assert len(created["variants"]) == 2
    skus = [v["sku"] for v in created["variants"]]
    assert all(s.startswith("VET-SAN-VES-NOI-") for s in skus)
    assert created["low_stock_variants"] == 1

    # Search by exact SKU
    sku_m = next(v["sku"] for v in created["variants"] if v["size"] == "M")
    search_resp = client.get(f"/api/products?search={sku_m}")
    assert search_resp.status_code == 200
    assert len(search_resp.json()) == 1
    assert search_resp.json()[0]["id"] == created["id"]


def test_movements_restock_sale_return_adjustment_and_guards(client: TestClient):
    products = client.get("/api/products").json()
    variant = next(v for p in products for v in p["variants"] if v["stock_quantity"] >= 5)
    vid = variant["id"]
    initial = variant["stock_quantity"]

    # Sale
    r_sale = client.post("/api/movements", json={"variant_id": vid, "movement_type": "sale", "quantity": 2, "reference": "CMD-TEST-1"})
    assert r_sale.status_code == 201
    assert r_sale.json()["new_stock"] == initial - 2

    # Overselling blocked
    r_over = client.post("/api/movements", json={"variant_id": vid, "movement_type": "sale", "quantity": 9999})
    assert r_over.status_code == 400

    # Return
    r_ret = client.post("/api/movements", json={"variant_id": vid, "movement_type": "return", "quantity": 1, "reference": "RET-TEST-1"})
    assert r_ret.status_code == 201
    assert r_ret.json()["new_stock"] == initial - 1

    # Restock
    r_in = client.post("/api/movements", json={"variant_id": vid, "movement_type": "restock", "quantity": 5, "reference": "FOURN-TEST"})
    assert r_in.status_code == 201
    assert r_in.json()["new_stock"] == initial + 4

    # Exact target adjustment
    r_adj = client.post("/api/movements", json={"variant_id": vid, "movement_type": "adjustment", "target_stock": 12, "note": "Comptage physique"})
    assert r_adj.status_code == 201
    assert r_adj.json()["new_stock"] == 12


def test_dashboard_alerts_and_csv_excel_exports(client: TestClient):
    dash_resp = client.get("/api/dashboard")
    assert dash_resp.status_code == 200
    dash = dash_resp.json()
    assert dash["total_products"] == 15
    assert dash["total_purchase_value"] > 0
    assert dash["total_selling_value"] > dash["total_purchase_value"]
    assert dash["potential_margin"] == round(dash["total_selling_value"] - dash["total_purchase_value"], 2)
    assert len(dash["top_sellers"]) > 0
    assert dash["total_alerts_count"] > 0

    csv_resp = client.get("/api/exports/csv")
    assert csv_resp.status_code == 200
    assert "text/csv" in csv_resp.headers["content-type"]
    assert "SKU;Article;Type" in csv_resp.text

    xlsx_resp = client.get("/api/exports/excel")
    assert xlsx_resp.status_code == 200
    wb = load_workbook(io.BytesIO(xlsx_resp.content))
    assert wb.sheetnames == ["Synthèse", "Inventaire SKU", "Alertes Stock", "Mouvements"]
    assert wb["Inventaire SKU"].max_row >= 90


def test_age_and_european_size_models_on_create_and_edit(client: TestClient):
    payload = {
        "name": "Ensemble Coton Bébé EstouKids",
        "product_type": "clothing",
        "size_system": "age",
        "brand": "EstouKids",
        "category": "T-Shirts & Tops",
        "purchase_price": 8000,
        "selling_price": 15000,
        "variants": [
            {"size": "6-9M", "color": "Rose", "color_hex": "#F49CB2", "stock_quantity": 6, "min_stock_threshold": 2},
            {"size": "2A", "color": "Rose", "color_hex": "#F49CB2", "stock_quantity": 4, "min_stock_threshold": 2},
        ],
    }
    res = client.post("/api/products", json=payload)
    assert res.status_code == 201
    created = res.json()
    assert created["size_system"] == "age"
    assert sorted(created["sizes"]) == ["2A", "6-9M"]

    # Switch product size system on edit
    upd = client.patch(f"/api/products/{created['id']}", json={"size_system": "european"})
    assert upd.status_code == 200
    assert upd.json()["size_system"] == "european"

    # Modify a variant's size directly
    first_var_id = created["variants"][0]["id"]
    upd_var = client.patch(f"/api/products/variants/{first_var_id}", json={"size": "4A"})
    assert upd_var.status_code == 200
    assert upd_var.json()["size"] == "4A"

