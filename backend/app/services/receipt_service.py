from __future__ import annotations

import io
from datetime import datetime

import qrcode
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib.utils import ImageReader
from reportlab.pdfgen import canvas

from app.config import PROJECT_ROOT
from app.models import DeliveryMethod, Order, PaymentMethod, PaymentStatus, StoreSettings

PAYMENT_METHOD_LABELS = {
    PaymentMethod.WAVE: "Wave Mobile Money",
    PaymentMethod.ORANGE_MONEY: "Orange Money",
    PaymentMethod.MTN_MOMO: "MTN MoMo",
    PaymentMethod.CARD: "Carte bancaire",
    PaymentMethod.CASH_ON_DELIVERY: "Paiement à la livraison",
}

PAYMENT_STATUS_LABELS = {
    PaymentStatus.PAID: "PAYÉ",
    PaymentStatus.PENDING_COD: "À PAYER À LA LIVRAISON",
    PaymentStatus.REFUNDED: "REMBOURSÉ",
}


def _fmt_fcfa(amount: float) -> str:
    rounded = int(round(amount))
    return f"{rounded:,}".replace(",", " ") + " FCFA"


def _fmt_dt(dt: datetime) -> str:
    return dt.strftime("%d/%m/%Y à %H:%M")


def _build_qr_png_bytes(order: Order) -> bytes:
    payload = (
        f"ESTOUKIDS|CMD:{order.order_number}|"
        f"TOTAL:{int(round(float(order.total_amount)))}FCFA|"
        f"STATUT:{order.payment_status.value.upper()}|"
        f"REF:{order.payment_reference}"
    )
    qr = qrcode.QRCode(
        version=None,
        error_correction=qrcode.constants.ERROR_CORRECT_M,
        box_size=8,
        border=2,
    )
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(fill_color="#121314", back_color="#FFFFFF")
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def generate_order_receipt_pdf(order: Order, settings: StoreSettings | None = None) -> bytes:
    """Generate a high-craft official EstouKids A4 PDF receipt with scannable QR code."""
    store_name = settings.store_name if settings else "EstouKids"
    tagline = settings.tagline if settings else "Mode Enfants & Chaussures (2A–14A · EU 20–38)"
    contact_line = (
        f"WhatsApp : {settings.whatsapp_phone} · {settings.contact_email}"
        if settings
        else "WhatsApp : +225 07 69 54 33 92 · contact@estoukids.shop"
    )
    buf = io.BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4

    # Brand palette (matching EstouKids design system)
    teal = colors.HexColor("#25687D")
    ink = colors.HexColor("#121314")
    muted = colors.HexColor("#5C6066")
    hairline = colors.HexColor("#DFDFDA")
    soft_bg = colors.HexColor("#F5F5F3")
    green = colors.HexColor("#164635")
    green_bg = colors.HexColor("#EEF4F1")
    ochre = colors.HexColor("#8C5311")
    ochre_bg = colors.HexColor("#FDF8EE")
    red = colors.HexColor("#9F1D2C")
    red_bg = colors.HexColor("#FDF2F3")

    margin = 18 * mm
    content_w = width - 2 * margin

    # Top Teal Accent Bar
    c.setFillColor(teal)
    c.rect(0, height - 8 * mm, width, 8 * mm, fill=1, stroke=0)

    # Header section
    y = height - 24 * mm
    logo_path = PROJECT_ROOT / "frontend" / "public" / "logo-estoukids.jpg"
    text_x = margin
    if logo_path.is_file():
        try:
            c.drawImage(
                ImageReader(str(logo_path)),
                margin,
                y - 12 * mm,
                width=18 * mm,
                height=18 * mm,
                preserveAspectRatio=True,
                mask="auto",
            )
            text_x = margin + 22 * mm
        except Exception:
            text_x = margin

    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 20)
    c.drawString(text_x, y, store_name)

    c.setFillColor(muted)
    c.setFont("Helvetica", 9.5)
    c.drawString(text_x, y - 5.5 * mm, tagline[:64])
    c.drawString(text_x, y - 10 * mm, contact_line[:68])

    # Right side: Document Title & Payment Badge
    c.setFillColor(teal)
    c.setFont("Helvetica-Bold", 12)
    c.drawRightString(width - margin, y + 1 * mm, "REÇU DE PAIEMENT")

    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 11)
    c.drawRightString(width - margin, y - 5 * mm, f"N° {order.order_number}")

    status_label = PAYMENT_STATUS_LABELS[order.payment_status]
    badge_bg = green_bg if order.payment_status == PaymentStatus.PAID else (
        red_bg if order.payment_status == PaymentStatus.REFUNDED else ochre_bg
    )
    badge_fg = green if order.payment_status == PaymentStatus.PAID else (
        red if order.payment_status == PaymentStatus.REFUNDED else ochre
    )
    badge_w = 50 * mm if order.payment_status == PaymentStatus.PENDING_COD else 28 * mm
    badge_x = width - margin - badge_w
    c.setFillColor(badge_bg)
    c.roundRect(badge_x, y - 13 * mm, badge_w, 6.2 * mm, 2 * mm, fill=1, stroke=0)
    c.setFillColor(badge_fg)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawCentredString(badge_x + badge_w / 2, y - 10.8 * mm, status_label)

    # Divider
    y -= 18 * mm
    c.setStrokeColor(hairline)
    c.setLineWidth(0.8)
    c.line(margin, y, width - margin, y)

    # Info cards (2 columns: Client / Livraison + Paiement / Commande)
    y -= 6 * mm
    box_h = 31 * mm
    col_gap = 6 * mm
    col_w = (content_w - col_gap) / 2

    # Left Card: Client & Delivery
    c.setFillColor(soft_bg)
    c.roundRect(margin, y - box_h, col_w, box_h, 2.5 * mm, fill=1, stroke=0)
    c.setFillColor(teal)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(margin + 4 * mm, y - 6 * mm, "CLIENT & LIVRAISON")

    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(margin + 4 * mm, y - 12 * mm, order.customer_name[:42])
    c.setFillColor(muted)
    c.setFont("Helvetica", 9)
    c.drawString(margin + 4 * mm, y - 17 * mm, f"Tél : {order.customer_phone}")
    if order.delivery_method == DeliveryMethod.PICKUP:
        c.drawString(margin + 4 * mm, y - 22 * mm, "Mode : Retrait en boutique EstouKids (Gratuit)")
    else:
        addr = ", ".join(p for p in [order.shipping_address, order.shipping_city] if p) or "Livraison express"
        c.drawString(margin + 4 * mm, y - 22 * mm, f"Livraison : {addr[:44]}")
    if order.customer_email:
        c.drawString(margin + 4 * mm, y - 27 * mm, f"Email : {order.customer_email[:40]}")

    # Right Card: Payment & Transaction
    rx = margin + col_w + col_gap
    c.setFillColor(soft_bg)
    c.roundRect(rx, y - box_h, col_w, box_h, 2.5 * mm, fill=1, stroke=0)
    c.setFillColor(teal)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(rx + 4 * mm, y - 6 * mm, "DÉTAILS DU PAIEMENT")

    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 10)
    c.drawString(rx + 4 * mm, y - 12 * mm, PAYMENT_METHOD_LABELS[order.payment_method])
    c.setFillColor(muted)
    c.setFont("Helvetica", 9)
    c.drawString(rx + 4 * mm, y - 17 * mm, f"Réf. transaction : {order.payment_reference}")
    c.drawString(rx + 4 * mm, y - 22 * mm, f"Date : {_fmt_dt(order.created_at)}")
    if order.payment_account_masked:
        c.drawString(rx + 4 * mm, y - 27 * mm, f"Compte : {order.payment_account_masked}")

    # Items Table Header
    y = y - box_h - 10 * mm
    c.setFillColor(ink)
    c.roundRect(margin, y - 8 * mm, content_w, 8 * mm, 1.8 * mm, fill=1, stroke=0)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(margin + 3 * mm, y - 5.2 * mm, "ARTICLE & VARIANTE")
    c.drawString(margin + 96 * mm, y - 5.2 * mm, "SKU")
    c.drawRightString(margin + 132 * mm, y - 5.2 * mm, "QTÉ")
    c.drawRightString(margin + 153 * mm, y - 5.2 * mm, "PRIX UNIT.")
    c.drawRightString(width - margin - 3 * mm, y - 5.2 * mm, "TOTAL")

    y -= 10 * mm
    for idx, item in enumerate(order.items):
        row_h = 12 * mm
        if y - row_h < 68 * mm:
            c.showPage()
            y = height - 24 * mm

        if idx % 2 == 1:
            c.setFillColor(soft_bg)
            c.rect(margin, y - row_h + 2 * mm, content_w, row_h, fill=1, stroke=0)

        c.setFillColor(ink)
        c.setFont("Helvetica-Bold", 9)
        c.drawString(margin + 3 * mm, y - 2.8 * mm, item.product_name[:46])

        size_lbl = f"EU {item.size}" if item.product_type.value == "shoes" and item.size.isdigit() else item.size
        c.setFillColor(muted)
        c.setFont("Helvetica", 8)
        c.drawString(margin + 3 * mm, y - 7.2 * mm, f"{item.brand}  |  {item.color}  |  Taille {size_lbl}")

        c.setFont("Courier", 7.5)
        c.drawString(margin + 96 * mm, y - 4.8 * mm, item.sku[:20])

        c.setFillColor(ink)
        c.setFont("Helvetica-Bold", 9)
        c.drawRightString(margin + 132 * mm, y - 4.8 * mm, str(item.quantity))

        c.setFont("Helvetica", 8.5)
        c.drawRightString(margin + 153 * mm, y - 4.8 * mm, _fmt_fcfa(float(item.unit_price)))
        c.setFont("Helvetica-Bold", 9)
        c.drawRightString(width - margin - 3 * mm, y - 4.8 * mm, _fmt_fcfa(float(item.line_total)))

        c.setStrokeColor(hairline)
        c.setLineWidth(0.4)
        c.line(margin, y - row_h + 2 * mm, width - margin, y - row_h + 2 * mm)
        y -= row_h

    # Totals & QR Code Verification Footer Block
    y -= 8 * mm
    totals_w = 78 * mm
    totals_x = width - margin - totals_w

    # QR Code on the left
    qr_bytes = _build_qr_png_bytes(order)
    qr_size = 34 * mm
    c.setStrokeColor(hairline)
    c.setFillColor(colors.white)
    c.roundRect(margin, y - qr_size - 4 * mm, qr_size + 4 * mm, qr_size + 4 * mm, 2 * mm, fill=1, stroke=1)
    c.drawImage(
        ImageReader(io.BytesIO(qr_bytes)),
        margin + 2 * mm,
        y - qr_size - 2 * mm,
        width=qr_size,
        height=qr_size,
    )

    qr_text_x = margin + qr_size + 8 * mm
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 8.5)
    c.drawString(qr_text_x, y - 5 * mm, "Reçu officiel vérifiable")
    c.setFillColor(muted)
    c.setFont("Helvetica", 8)
    c.drawString(qr_text_x, y - 10 * mm, f"Code reçu : {order.receipt_code}")
    c.drawString(qr_text_x, y - 15 * mm, "Scannez le QR code pour vérifier")
    c.drawString(qr_text_x, y - 19.5 * mm, "l'authenticité de cette transaction.")
    c.drawString(qr_text_x, y - 26 * mm, "Échange taille possible sous 7 jours")
    c.drawString(qr_text_x, y - 30.5 * mm, "sur présentation de ce reçu.")

    # Totals Box on the right
    has_discount = float(order.discount_amount or 0) > 0
    totals_h = 43 * mm if has_discount else 36 * mm
    c.setFillColor(soft_bg)
    c.roundRect(totals_x, y - totals_h, totals_w, totals_h, 2.5 * mm, fill=1, stroke=0)

    c.setFillColor(muted)
    c.setFont("Helvetica", 9.5)
    c.drawString(totals_x + 4 * mm, y - 8 * mm, "Sous-total articles")
    c.setFillColor(ink)
    c.drawRightString(width - margin - 4 * mm, y - 8 * mm, _fmt_fcfa(float(order.subtotal)))

    cursor_y = y - 15 * mm
    if has_discount:
        c.setFillColor(green)
        c.setFont("Helvetica-Bold", 9)
        promo_lbl = f"Remise ({order.promo_code})" if order.promo_code else "Remise promo"
        c.drawString(totals_x + 4 * mm, cursor_y, promo_lbl[:24])
        c.drawRightString(width - margin - 4 * mm, cursor_y, f"-{_fmt_fcfa(float(order.discount_amount))}")
        cursor_y -= 7 * mm

    c.setFillColor(muted)
    c.setFont("Helvetica", 9.5)
    c.drawString(totals_x + 4 * mm, cursor_y, "Frais de livraison")
    if float(order.shipping_fee) == 0:
        c.setFillColor(green)
        c.setFont("Helvetica-Bold", 9.5)
        c.drawRightString(width - margin - 4 * mm, cursor_y, "Offerte (0 FCFA)")
    else:
        c.setFillColor(ink)
        c.drawRightString(width - margin - 4 * mm, cursor_y, _fmt_fcfa(float(order.shipping_fee)))

    c.setStrokeColor(hairline)
    c.line(totals_x + 4 * mm, cursor_y - 5 * mm, width - margin - 4 * mm, cursor_y - 5 * mm)

    c.setFillColor(teal)
    c.setFont("Helvetica-Bold", 11)
    c.drawString(totals_x + 4 * mm, cursor_y - 14 * mm, "TOTAL TTC")
    c.setFillColor(ink)
    c.setFont("Helvetica-Bold", 13)
    c.drawRightString(width - margin - 4 * mm, cursor_y - 14 * mm, _fmt_fcfa(float(order.total_amount)))

    # Bottom footer
    c.setStrokeColor(hairline)
    c.line(margin, 18 * mm, width - margin, 18 * mm)
    c.setFillColor(muted)
    c.setFont("Helvetica", 8)
    c.drawCentredString(
        width / 2,
        12 * mm,
        "Merci pour votre confiance ! EstouKids — Mode Enfants & Chaussures · Document généré électroniquement.",
    )

    c.showPage()
    c.save()
    return buf.getvalue()
