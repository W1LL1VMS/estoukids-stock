from __future__ import annotations

import csv
import io
from datetime import datetime, timezone

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import MovementType, Product, ProductType, ProductVariant, StockMovement
from app.services.analytics_service import get_alerts, get_dashboard
from app.services.stock_service import SIZE_ORDER

MOVEMENT_LABELS = {
    MovementType.RESTOCK: "Réapprovisionnement",
    MovementType.SALE: "Vente boutique",
    MovementType.RETURN: "Retour client",
    MovementType.ADJUSTMENT: "Ajustement inventaire",
}

STATUS_LABELS = {
    "in_stock": "En stock",
    "low_stock": "Stock critique",
    "out_of_stock": "Rupture",
}


def _fetch_inventory_rows(db: Session) -> list[dict[str, object]]:
    products = list(
        db.scalars(
            select(Product).options(selectinload(Product.variants)).order_by(Product.product_type, Product.name)
        )
        .unique()
        .all()
    )

    rows: list[dict[str, object]] = []
    for p in products:
        variants = sorted(
            p.variants,
            key=lambda v: (v.color.lower(), SIZE_ORDER.get(v.size, 999), v.size),
        )
        for v in variants:
            buy = float(v.effective_purchase_price)
            sell = float(v.effective_selling_price)
            val_buy = round(buy * v.stock_quantity, 2)
            val_sell = round(sell * v.stock_quantity, 2)
            margin = round(val_sell - val_buy, 2)
            rows.append(
                {
                    "SKU": v.sku,
                    "Article": p.name,
                    "Type": "Vêtement" if p.product_type == ProductType.CLOTHING else "Chaussure",
                    "Marque": p.brand,
                    "Catégorie": p.category,
                    "Couleur": v.color,
                    "Taille / Pointure": v.size,
                    "Stock": v.stock_quantity,
                    "Seuil critique": v.min_stock_threshold,
                    "Statut": STATUS_LABELS[v.stock_status],
                    "Prix d'achat (FCFA)": buy,
                    "Prix de vente (FCFA)": sell,
                    "Valeur achat (FCFA)": val_buy,
                    "Valeur vente (FCFA)": val_sell,
                    "Marge potentielle (FCFA)": margin,
                }
            )
    return rows


def generate_inventory_csv(db: Session) -> bytes:
    rows = _fetch_inventory_rows(db)
    output = io.StringIO()
    fieldnames = [
        "SKU",
        "Article",
        "Type",
        "Marque",
        "Catégorie",
        "Couleur",
        "Taille / Pointure",
        "Stock",
        "Seuil critique",
        "Statut",
        "Prix d'achat (FCFA)",
        "Prix de vente (FCFA)",
        "Valeur achat (FCFA)",
        "Valeur vente (FCFA)",
        "Marge potentielle (FCFA)",
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames, delimiter=";")
    writer.writeheader()
    writer.writerows(rows)
    # UTF-8 with BOM so French Excel opens accents and semicolons seamlessly
    return ("\ufeff" + output.getvalue()).encode("utf-8")


def _auto_fit_columns(ws) -> None:
    for col in ws.columns:
        max_len = 0
        col_letter = get_column_letter(col[0].column)
        for cell in col:
            val_str = str(cell.value or "")
            if len(val_str) > max_len:
                max_len = len(val_str)
        ws.column_dimensions[col_letter].width = min(max(max_len + 3, 12), 42)


def generate_inventory_excel(db: Session) -> bytes:
    wb = Workbook()

    header_fill = PatternFill(start_color="18181B", end_color="18181B", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=10)
    kpi_title_font = Font(bold=True, size=14, color="18181B")
    bold_font = Font(bold=True, size=10)
    danger_fill = PatternFill(start_color="FEE2E2", end_color="FEE2E2", fill_type="solid")
    danger_font = Font(color="B91C1C", bold=True)
    warn_fill = PatternFill(start_color="FEF3C7", end_color="FEF3C7", fill_type="solid")
    warn_font = Font(color="B45309", bold=True)
    ok_fill = PatternFill(start_color="DCFCE7", end_color="DCFCE7", fill_type="solid")
    ok_font = Font(color="15803D", bold=True)
    cfa_format = '#,##0 "FCFA"'

    # Sheet 1: Synthèse Tableau de Bord
    dashboard = get_dashboard(db)
    ws_kpi = wb.active
    ws_kpi.title = "Synthèse"
    ws_kpi["A1"] = "ESTOUKIDS — Rapport d'inventaire"
    ws_kpi["A1"].font = kpi_title_font
    ws_kpi["A2"] = f"Généré le {datetime.now(timezone.utc).strftime('%d/%m/%Y à %H:%M UTC')}"
    ws_kpi["A2"].font = Font(italic=True, color="52525B")

    kpi_rows = [
        ("Indicateur", "Valeur"),
        ("Articles actifs", dashboard.total_products),
        ("Variantes (SKU)", dashboard.total_variants),
        ("Unités totales en stock", dashboard.total_units_in_stock),
        ("Valeur du stock (coût d'achat)", dashboard.total_purchase_value),
        ("Valeur du stock (prix de vente)", dashboard.total_selling_value),
        ("Marge potentielle totale", dashboard.potential_margin),
        ("Taux de marge potentiel (%)", dashboard.potential_margin_rate),
        ("Variantes en stock critique", dashboard.low_stock_count),
        ("Variantes en rupture de stock", dashboard.out_of_stock_count),
        ("Unités vendues (historique)", dashboard.total_units_sold),
        ("Chiffre d'affaires réalisé", dashboard.total_revenue),
    ]
    for r_idx, (label, val) in enumerate(kpi_rows, start=4):
        c1 = ws_kpi.cell(row=r_idx, column=1, value=label)
        c2 = ws_kpi.cell(row=r_idx, column=2, value=val)
        if r_idx == 4:
            c1.fill = header_fill
            c1.font = header_font
            c2.fill = header_fill
            c2.font = header_font
        else:
            c1.font = bold_font
            if ("FCFA" in label or "Valeur" in label or "Marge" in label or "Chiffre" in label) and "%" not in label:
                c2.number_format = cfa_format
    _auto_fit_columns(ws_kpi)

    # Sheet 2: Inventaire complet (SKU)
    ws_inv = wb.create_sheet("Inventaire SKU")
    inv_rows = _fetch_inventory_rows(db)
    headers = list(inv_rows[0].keys()) if inv_rows else ["SKU", "Article"]
    ws_inv.append(headers)
    for cell in ws_inv[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center")

    for row_data in inv_rows:
        ws_inv.append([row_data[h] for h in headers])
        cur_row = ws_inv.max_row
        status_cell = ws_inv.cell(row=cur_row, column=10)
        if status_cell.value == "Rupture":
            status_cell.fill = danger_fill
            status_cell.font = danger_font
        elif status_cell.value == "Stock critique":
            status_cell.fill = warn_fill
            status_cell.font = warn_font
        else:
            status_cell.fill = ok_fill
            status_cell.font = ok_font

        for col_idx in (11, 12, 13, 14, 15):
            ws_inv.cell(row=cur_row, column=col_idx).number_format = cfa_format

    ws_inv.freeze_panes = "A2"
    ws_inv.auto_filter.ref = ws_inv.dimensions
    _auto_fit_columns(ws_inv)

    # Sheet 3: Alertes critiques
    ws_alerts = wb.create_sheet("Alertes Stock")
    alert_headers = [
        "Statut",
        "SKU",
        "Article",
        "Marque",
        "Type",
        "Couleur",
        "Taille / Pointure",
        "Stock actuel",
        "Seuil critique",
        "Réappro conseillé",
        "Coût réappro estimé (FCFA)",
    ]
    ws_alerts.append(alert_headers)
    for cell in ws_alerts[1]:
        cell.fill = header_fill
        cell.font = header_font

    for alert in get_alerts(db):
        ws_alerts.append(
            [
                STATUS_LABELS[alert.stock_status],
                alert.sku,
                alert.product_name,
                alert.brand,
                "Vêtement" if alert.product_type == ProductType.CLOTHING else "Chaussure",
                alert.color,
                alert.size,
                alert.stock_quantity,
                alert.min_stock_threshold,
                alert.suggested_restock_qty,
                alert.estimated_restock_cost,
            ]
        )
        r = ws_alerts.max_row
        st_cell = ws_alerts.cell(row=r, column=1)
        if alert.stock_status == "out_of_stock":
            st_cell.fill = danger_fill
            st_cell.font = danger_font
        else:
            st_cell.fill = warn_fill
            st_cell.font = warn_font
        ws_alerts.cell(row=r, column=11).number_format = cfa_format

    ws_alerts.freeze_panes = "A2"
    _auto_fit_columns(ws_alerts)

    # Sheet 4: Historique des mouvements
    ws_mov = wb.create_sheet("Mouvements")
    mov_headers = [
        "Date (UTC)",
        "Type",
        "SKU",
        "Article",
        "Taille / Pointure",
        "Couleur",
        "Variation",
        "Stock avant",
        "Stock après",
        "Prix unitaire (FCFA)",
        "Référence",
        "Note",
    ]
    ws_mov.append(mov_headers)
    for cell in ws_mov[1]:
        cell.fill = header_fill
        cell.font = header_font

    movements = list(
        db.scalars(
            select(StockMovement)
            .options(selectinload(StockMovement.variant).selectinload(ProductVariant.product))
            .order_by(StockMovement.created_at.desc(), StockMovement.id.desc())
            .limit(500)
        )
        .unique()
        .all()
    )
    for m in movements:
        ws_mov.append(
            [
                m.created_at.strftime("%Y-%m-%d %H:%M"),
                MOVEMENT_LABELS[m.movement_type],
                m.variant.sku,
                m.variant.product.name,
                m.variant.size,
                m.variant.color,
                m.quantity_delta,
                m.previous_stock,
                m.new_stock,
                float(m.unit_price) if m.unit_price is not None else None,
                m.reference or "",
                m.note or "",
            ]
        )
        ws_mov.cell(row=ws_mov.max_row, column=10).number_format = cfa_format

    ws_mov.freeze_panes = "A2"
    _auto_fit_columns(ws_mov)

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()
