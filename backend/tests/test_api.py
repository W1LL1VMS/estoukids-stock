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
    db_file = tmp_path / "test_estoukids.db"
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


def test_seeded_catalog_has_15_kids_products_and_unique_skus(client: TestClient):
    resp = client.get("/api/products")
    assert resp.status_code == 200
    products = resp.json()
    assert len(products) == 15

    clothing = [p for p in products if p["product_type"] == "clothing"]
    shoes = [p for p in products if p["product_type"] == "shoes"]
    assert len(clothing) == 9
    assert len(shoes) == 6
    assert all(p["size_system"] == "age" for p in clothing)
    assert all(p["selling_price"] >= 5000 for p in products)

    all_skus = [v["sku"] for p in products for v in p["variants"]]
    assert len(all_skus) == len(set(all_skus))
    assert len(all_skus) >= 90


def test_size_grid_validation_enforced(client: TestClient):
    # Age clothing cannot accept EU shoe size 34
    bad_clothing = {
        "name": "Test Pull Enfant",
        "product_type": "clothing",
        "size_system": "age",
        "brand": "EstouKids",
        "category": "Pulls & Maille",
        "purchase_price": 6000,
        "selling_price": 12000,
        "variants": [{"size": "34", "color": "Noir", "stock_quantity": 5, "min_stock_threshold": 2}],
    }
    resp = client.post("/api/products", json=bad_clothing)
    assert resp.status_code == 422

    # European shoes cannot accept clothing size M
    bad_shoes = {
        "name": "Test Basket Enfant",
        "product_type": "shoes",
        "size_system": "european",
        "brand": "EstouKids",
        "category": "Sneakers",
        "purchase_price": 8000,
        "selling_price": 16000,
        "variants": [{"size": "M", "color": "Blanc", "stock_quantity": 5, "min_stock_threshold": 2}],
    }
    resp2 = client.post("/api/products", json=bad_shoes)
    assert resp2.status_code == 422


def test_checkout_order_deducts_stock_generates_receipt_pdf_and_supports_cancel_restock(client: TestClient):
    products = client.get("/api/products").json()
    prod = next(p for p in products if p["product_type"] == "clothing")
    variant = next(v for v in prod["variants"] if v["stock_quantity"] >= 5)
    initial_stock = variant["stock_quantity"]

    order_payload = {
        "customer_name": "Fatou Bamba",
        "customer_phone": "+225 07 11 22 33 44",
        "customer_email": "fatou@exemple.ci",
        "delivery_method": "delivery",
        "shipping_address": "Cocody Angré 8e Tranche",
        "shipping_city": "Abidjan",
        "payment_method": "wave",
        "payment_phone": "+225 07 11 22 33 44",
        "items": [{"variant_id": variant["id"], "quantity": 2}],
    }
    res = client.post("/api/orders", json=order_payload)
    assert res.status_code == 201
    order = res.json()
    assert order["order_number"].startswith("EST-")
    assert order["payment_status"] == "paid"
    assert order["payment_reference"].startswith("WV-")
    assert order["currency"] == "FCFA"
    assert order["subtotal"] == variant["selling_price"] * 2
    assert order["shipping_fee"] == 2000
    assert order["total_amount"] == order["subtotal"] + 2000

    # Verify stock deducted automatically
    updated_prod = client.get(f"/api/products/{prod['id']}").json()
    updated_var = next(v for v in updated_prod["variants"] if v["id"] == variant["id"])
    assert updated_var["stock_quantity"] == initial_stock - 2

    # Verify customer order lookup works
    lookup = client.get(f"/api/orders/lookup/{order['order_number']}")
    assert lookup.status_code == 200
    assert lookup.json()["id"] == order["id"]

    # Verify real PDF receipt download with QR code works
    pdf_resp = client.get(f"/api/orders/{order['order_number']}/receipt.pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")
    assert len(pdf_resp.content) > 2500

    # Verify cancelling order auto-restocks the variant and refunds payment
    cancel_resp = client.patch(f"/api/orders/{order['id']}", json={"order_status": "cancelled"})
    assert cancel_resp.status_code == 200
    assert cancel_resp.json()["order_status"] == "cancelled"
    assert cancel_resp.json()["payment_status"] == "refunded"

    restocked_prod = client.get(f"/api/products/{prod['id']}").json()
    restocked_var = next(v for v in restocked_prod["variants"] if v["id"] == variant["id"])
    assert restocked_var["stock_quantity"] == initial_stock


def test_cod_order_and_oversell_protection(client: TestClient):
    products = client.get("/api/products").json()
    variant = next(v for p in products for v in p["variants"] if v["stock_quantity"] >= 2)

    # Oversell blocked
    bad_order = {
        "customer_name": "Koffi Yao",
        "customer_phone": "+225 07 00 00 00 01",
        "delivery_method": "pickup",
        "payment_method": "cash_on_delivery",
        "items": [{"variant_id": variant["id"], "quantity": 99}],
    }
    assert client.post("/api/orders", json=bad_order).status_code == 400

    # Valid COD + Pickup (0 FCFA shipping)
    cod_order = {
        "customer_name": "Koffi Yao",
        "customer_phone": "+225 07 00 00 00 01",
        "delivery_method": "pickup",
        "payment_method": "cash_on_delivery",
        "items": [{"variant_id": variant["id"], "quantity": 1}],
    }
    res = client.post("/api/orders", json=cod_order)
    assert res.status_code == 201
    created = res.json()
    assert created["payment_status"] == "pending_cod"
    assert created["shipping_fee"] == 0

    # Admin marks COD order as paid
    paid = client.patch(f"/api/orders/{created['id']}", json={"payment_status": "paid", "order_status": "delivered"})
    assert paid.status_code == 200
    assert paid.json()["payment_status"] == "paid"
    assert paid.json()["paid_at"] is not None


def test_dashboard_alerts_and_csv_excel_exports(client: TestClient):
    dash_resp = client.get("/api/dashboard")
    assert dash_resp.status_code == 200
    dash = dash_resp.json()
    assert dash["total_products"] == 15
    assert dash["total_purchase_value"] > 0
    assert dash["total_selling_value"] > dash["total_purchase_value"]
    assert len(dash["top_sellers"]) > 0
    assert dash["total_alerts_count"] > 0

    csv_resp = client.get("/api/exports/csv")
    assert csv_resp.status_code == 200

    xlsx_resp = client.get("/api/exports/excel")
    assert xlsx_resp.status_code == 200
    wb = load_workbook(io.BytesIO(xlsx_resp.content))
    assert wb.sheetnames == ["Synthèse", "Inventaire SKU", "Alertes Stock", "Mouvements"]


def test_promos_delivery_zones_settings_phone_history_and_gateway(client: TestClient):
    # Delivery zones
    zones = client.get("/api/store/zones").json()
    assert len(zones) == 4
    assert any(z["code"] == "abidjan_centre" and z["fee"] == 1500 for z in zones)

    # Store settings read & update
    s_get = client.get("/api/store/settings")
    assert s_get.status_code == 200
    s_upd = client.patch("/api/store/settings", json={"whatsapp_phone": "+225 07 88 99 00 11"})
    assert s_upd.status_code == 200
    assert s_upd.json()["whatsapp_phone"] == "+225 07 88 99 00 11"

    # Default promo codes exist and validate properly
    promos = client.get("/api/store/promos").json()
    assert any(p["code"] == "BIENVENUE10" for p in promos)
    v_ok = client.post("/api/store/promos/validate", json={"code": "BIENVENUE10", "subtotal": 20000})
    assert v_ok.status_code == 200
    assert v_ok.json()["discount_amount"] == 2000.0

    # Place order with delivery zone abidjan_centre (1500 FCFA, no promo discount)
    products = client.get("/api/products").json()
    variant = next(v for p in products for v in p["variants"] if v["stock_quantity"] >= 3 and v["selling_price"] <= 20000)
    order_res = client.post(
        "/api/orders",
        json={
            "customer_name": "Saliou Diop",
            "customer_phone": "+225 07 55 44 33 22",
            "delivery_method": "delivery",
            "delivery_zone": "abidjan_centre",
            "shipping_address": "Cocody Danga",
            "shipping_city": "Abidjan",
            "payment_method": "orange_money",
            "payment_phone": "+225 07 55 44 33 22",
            "items": [{"variant_id": variant["id"], "quantity": 1}],
        },
    )
    assert order_res.status_code == 201
    ord_data = order_res.json()
    assert ord_data["discount_amount"] == 0
    assert ord_data["shipping_fee"] == 1500.0
    assert ord_data["total_amount"] == ord_data["subtotal"] + 1500.0

    # Lookup customer history by phone
    hist = client.get("/api/orders/by-phone/0755443322")
    assert hist.status_code == 200
    assert any(o["order_number"] == ord_data["order_number"] for o in hist.json())

    # PDF receipt still generates cleanly with discount line
    pdf = client.get(f"/api/orders/{ord_data['order_number']}/receipt.pdf")
    assert pdf.status_code == 200
    assert pdf.content.startswith(b"%PDF-")

    # Payment gateway config status
    gw = client.get("/api/store/payment-gateway")
    assert gw.status_code == 200
    assert gw.json()["mode"] in ("sandbox", "live")
