import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { Order } from '../types/inventory';
import {
  formatDateTime,
  formatSizeLabel,
  paymentMethodMeta,
  paymentStatusMeta,
} from './format';

function formatPdfFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
}

export function buildReceiptQrPayload(order: Order): string {
  return [
    'ESTOUKIDS',
    `CMD:${order.order_number}`,
    `TOTAL:${Math.round(order.total_amount)}FCFA`,
    `STATUT:${order.payment_status.toUpperCase()}`,
    `REF:${order.payment_reference}`,
  ].join('|');
}

export async function buildReceiptQrDataUrl(order: Order): Promise<string> {
  return QRCode.toDataURL(buildReceiptQrPayload(order), {
    width: 240,
    margin: 1,
    color: {
      dark: '#121314',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

async function loadLogoDataUrl(): Promise<string | null> {
  try {
    const res = await fetch('/logo-estoukids.jpg');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Generates an official A4 Estoy/EstouKids PDF receipt client-side (used in Firebase Cloud / offline mode).
 */
export async function downloadClientReceiptPdf(order: Order): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentW = pageW - margin * 2;

  // Top teal brand bar
  doc.setFillColor(37, 104, 125);
  doc.rect(0, 0, pageW, 8, 'F');

  // Logo + brand header
  const logoData = await loadLogoDataUrl();
  let textX = margin;
  if (logoData) {
    try {
      doc.addImage(logoData, 'JPEG', margin, 14, 17, 17);
      textX = margin + 21;
    } catch {
      textX = margin;
    }
  }

  doc.setTextColor(18, 19, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('EstouKids', textX, 22);

  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text('Boutique 100% en ligne — Mode Enfants & Chaussures (0-3M à 14A · EU 20-38)', textX, 27);
  doc.text('WhatsApp : +225 07 69 54 33 92 · contact@estoukids.shop', textX, 31.5);

  // Right title & status badge
  doc.setTextColor(37, 104, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('REÇU DE PAIEMENT', pageW - margin, 20, { align: 'right' });

  doc.setTextColor(18, 19, 20);
  doc.setFontSize(10.5);
  doc.text(`N° ${order.order_number}`, pageW - margin, 26, { align: 'right' });

  const paySt = paymentStatusMeta(order.payment_status);
  const badgeW = order.payment_status === 'pending_cod' ? 48 : 26;
  const badgeX = pageW - margin - badgeW;
  if (order.payment_status === 'paid') {
    doc.setFillColor(238, 244, 241);
    doc.setTextColor(22, 70, 53);
  } else if (order.payment_status === 'refunded') {
    doc.setFillColor(253, 242, 243);
    doc.setTextColor(159, 29, 44);
  } else {
    doc.setFillColor(253, 248, 238);
    doc.setTextColor(140, 83, 17);
  }
  doc.roundedRect(badgeX, 28.5, badgeW, 6.2, 2, 2, 'F');
  doc.setFontSize(8.2);
  doc.text(paySt.label.toUpperCase(), badgeX + badgeW / 2, 32.7, { align: 'center' });

  // Divider
  doc.setDrawColor(223, 223, 218);
  doc.line(margin, 39, pageW - margin, 39);

  // Two info cards
  const cardY = 44;
  const cardH = 31;
  const colW = (contentW - 6) / 2;

  doc.setFillColor(245, 245, 243);
  doc.roundedRect(margin, cardY, colW, cardH, 2.5, 2.5, 'F');
  doc.roundedRect(margin + colW + 6, cardY, colW, cardH, 2.5, 2.5, 'F');

  doc.setTextColor(37, 104, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CLIENT & LIVRAISON', margin + 4, cardY + 6);

  doc.setTextColor(18, 19, 20);
  doc.setFontSize(10);
  doc.text(order.customer_name.slice(0, 40), margin + 4, cardY + 12.5);

  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Tél : ${order.customer_phone}`, margin + 4, cardY + 17.5);
  const deliveryLine =
    order.delivery_method === 'pickup'
      ? 'Retrait en boutique EstouKids (Gratuit)'
      : [order.shipping_address, order.shipping_city].filter(Boolean).join(', ') || 'Livraison express';
  doc.text(`Livraison : ${deliveryLine.slice(0, 42)}`, margin + 4, cardY + 22.5);
  if (order.customer_email) {
    doc.text(`Email : ${order.customer_email.slice(0, 38)}`, margin + 4, cardY + 27.5);
  }

  const rx = margin + colW + 6;
  doc.setTextColor(37, 104, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('DÉTAILS DU PAIEMENT', rx + 4, cardY + 6);

  doc.setTextColor(18, 19, 20);
  doc.setFontSize(10);
  doc.text(paymentMethodMeta(order.payment_method).label, rx + 4, cardY + 12.5);

  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Réf. transaction : ${order.payment_reference}`, rx + 4, cardY + 17.5);
  doc.text(`Date : ${formatDateTime(order.created_at)}`, rx + 4, cardY + 22.5);
  if (order.payment_account_masked) {
    doc.text(`Compte : ${order.payment_account_masked}`, rx + 4, cardY + 27.5);
  }

  // Table header
  let y = 84;
  doc.setFillColor(18, 19, 20);
  doc.roundedRect(margin, y, contentW, 8, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('ARTICLE & VARIANTE', margin + 3, y + 5.2);
  doc.text('SKU', margin + 94, y + 5.2);
  doc.text('QTÉ', margin + 130, y + 5.2, { align: 'right' });
  doc.text('PRIX UNIT.', margin + 152, y + 5.2, { align: 'right' });
  doc.text('TOTAL', pageW - margin - 3, y + 5.2, { align: 'right' });

  y += 10;
  order.items.forEach((item, idx) => {
    const rowH = 12;
    if (y + rowH > 235) {
      doc.addPage();
      y = 20;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(245, 245, 243);
      doc.rect(margin, y - 1, contentW, rowH, 'F');
    }
    doc.setTextColor(18, 19, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(item.product_name.slice(0, 44), margin + 3, y + 3.5);

    doc.setTextColor(92, 96, 102);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const sz = formatSizeLabel(item.size, item.product_type);
    doc.text(`${item.brand}  |  ${item.color}  |  Taille ${sz}`, margin + 3, y + 8);

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.4);
    doc.text(item.sku.slice(0, 20), margin + 94, y + 5.5);

    doc.setTextColor(18, 19, 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(String(item.quantity), margin + 130, y + 5.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.text(formatPdfFcfa(item.unit_price), margin + 152, y + 5.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(formatPdfFcfa(item.line_total), pageW - margin - 3, y + 5.5, { align: 'right' });

    doc.setDrawColor(223, 223, 218);
    doc.line(margin, y + rowH - 1, pageW - margin, y + rowH - 1);
    y += rowH;
  });

  // QR + Totals block
  y += 8;
  const qrDataUrl = await buildReceiptQrDataUrl(order);
  const qrSize = 33;
  doc.setDrawColor(223, 223, 218);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, qrSize + 4, qrSize + 4, 2, 2, 'FD');
  doc.addImage(qrDataUrl, 'PNG', margin + 2, y + 2, qrSize, qrSize);

  const qtx = margin + qrSize + 8;
  doc.setTextColor(18, 19, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Reçu officiel vérifiable', qtx, y + 6);
  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Code reçu : ${order.receipt_code}`, qtx, y + 11);
  doc.text('Scannez ce QR code pour vérifier', qtx, y + 16);
  doc.text("l'authenticité de cette commande.", qtx, y + 20.5);
  doc.text('Échange taille sous 7 jours via WhatsApp', qtx, y + 27);
  doc.text('sur présentation de ce reçu.', qtx, y + 31.5);

  const hasDiscount = (order.discount_amount ?? 0) > 0;
  const totalsW = 76;
  const totalsH = hasDiscount ? 43 : 36;
  const totalsX = pageW - margin - totalsW;
  doc.setFillColor(245, 245, 243);
  doc.roundedRect(totalsX, y, totalsW, totalsH, 2.5, 2.5, 'F');

  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.text('Sous-total articles', totalsX + 4, y + 8);
  doc.setTextColor(18, 19, 20);
  doc.text(formatPdfFcfa(order.subtotal), pageW - margin - 4, y + 8, { align: 'right' });

  let cursorY = y + 15;
  if (hasDiscount) {
    doc.setTextColor(22, 70, 53);
    doc.setFont('helvetica', 'bold');
    const lbl = order.promo_code ? `Remise (${order.promo_code})` : 'Remise promo';
    doc.text(lbl.slice(0, 24), totalsX + 4, cursorY);
    doc.text(`-${formatPdfFcfa(order.discount_amount ?? 0)}`, pageW - margin - 4, cursorY, {
      align: 'right',
    });
    cursorY += 7;
  }

  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.text('Frais de livraison', totalsX + 4, cursorY);
  if (order.shipping_fee === 0) {
    doc.setTextColor(22, 70, 53);
    doc.setFont('helvetica', 'bold');
    doc.text('Offerte (0 FCFA)', pageW - margin - 4, cursorY, { align: 'right' });
  } else {
    doc.setTextColor(18, 19, 20);
    doc.text(formatPdfFcfa(order.shipping_fee), pageW - margin - 4, cursorY, { align: 'right' });
  }

  doc.setDrawColor(223, 223, 218);
  doc.line(totalsX + 4, cursorY + 5, pageW - margin - 4, cursorY + 5);

  doc.setTextColor(37, 104, 125);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('TOTAL TTC', totalsX + 4, cursorY + 14.5);
  doc.setTextColor(18, 19, 20);
  doc.setFontSize(12.5);
  doc.text(formatPdfFcfa(order.total_amount), pageW - margin - 4, cursorY + 14.5, { align: 'right' });

  // Footer
  doc.setDrawColor(223, 223, 218);
  doc.line(margin, 278, pageW - margin, 278);
  doc.setTextColor(92, 96, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    'Merci pour votre confiance ! EstouKids — Mode Enfants & Chaussures · Document généré électroniquement.',
    pageW / 2,
    284,
    { align: 'center' },
  );

  doc.save(`Recu_EstouKids_${order.order_number}.pdf`);
}
