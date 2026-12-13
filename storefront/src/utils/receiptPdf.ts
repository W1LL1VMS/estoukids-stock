import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import type { Order, StoreSettings } from '../types/store';
import { DEFAULT_STORE_SETTINGS } from '../types/store';
import { formatDateTime, formatSizeLabel, paymentMethodMeta, paymentStatusMeta } from './format';

function formatPdfFcfa(amount: number): string {
  return `${Math.round(amount).toLocaleString('fr-FR').replace(/\u202f|\u00a0/g, ' ')} FCFA`;
}

export function buildReceiptQrPayload(order: Order): string {
  return [
    'ESTOUKIDS',
    `CMD:${order.order_number}`,
    `TOTAL:${Math.round(order.total_amount)}FCFA`,
    `PAY:${order.payment_method.toUpperCase()}`,
    `REF:${order.payment_reference}`,
  ].join('|');
}

export async function buildReceiptQrDataUrl(order: Order): Promise<string> {
  return QRCode.toDataURL(buildReceiptQrPayload(order), {
    width: 240,
    margin: 1,
    color: {
      dark: '#231915',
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

export async function downloadReceiptPdf(
  order: Order,
  settings: StoreSettings = DEFAULT_STORE_SETTINGS,
): Promise<void> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 18;
  const contentW = pageW - margin * 2;

  doc.setFillColor(31, 100, 120);
  doc.rect(0, 0, pageW, 8, 'F');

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

  doc.setTextColor(35, 25, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text(settings.store_name, textX, 22);

  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(settings.tagline.slice(0, 62), textX, 27);
  doc.text(`${settings.whatsapp_phone}  |  ${settings.contact_email}`, textX, 31.5);

  doc.setTextColor(31, 100, 120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('BON DE COMMANDE & REÇU', pageW - margin, 20, { align: 'right' });

  doc.setTextColor(35, 25, 21);
  doc.setFontSize(10.5);
  doc.text(`N° ${order.order_number}`, pageW - margin, 26, { align: 'right' });

  const paySt = paymentStatusMeta(order.payment_status, order.payment_method);
  const badgeW = 48;
  const badgeX = pageW - margin - badgeW;
  if (order.payment_status === 'paid') {
    doc.setFillColor(238, 246, 242);
    doc.setTextColor(29, 90, 68);
  } else {
    doc.setFillColor(253, 247, 236);
    doc.setTextColor(148, 88, 20);
  }
  doc.roundedRect(badgeX, 28.5, badgeW, 6.2, 2, 2, 'F');
  doc.setFontSize(7.8);
  doc.text(paySt.label.toUpperCase(), badgeX + badgeW / 2, 32.6, { align: 'center' });

  doc.setDrawColor(229, 221, 210);
  doc.line(margin, 39, pageW - margin, 39);

  const cardY = 44;
  const cardH = 31;
  const colW = (contentW - 6) / 2;

  doc.setFillColor(242, 236, 227);
  doc.roundedRect(margin, cardY, colW, cardH, 2.5, 2.5, 'F');
  doc.roundedRect(margin + colW + 6, cardY, colW, cardH, 2.5, 2.5, 'F');

  doc.setTextColor(31, 100, 120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('CLIENTE & RÉCEPTION', margin + 4, cardY + 6);

  doc.setTextColor(35, 25, 21);
  doc.setFontSize(10);
  doc.text(order.customer_name.slice(0, 40), margin + 4, cardY + 12.5);

  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Tél : ${order.customer_phone}`, margin + 4, cardY + 17.5);
  const deliveryLine =
    order.delivery_method === 'pickup'
      ? `Retrait boutique (${settings.store_address})`
      : [order.shipping_address, order.shipping_city].filter(Boolean).join(', ') || 'Livraison express';
  doc.text(`Réception : ${deliveryLine.slice(0, 42)}`, margin + 4, cardY + 22.5);
  if (order.customer_email) {
    doc.text(`Email : ${order.customer_email.slice(0, 38)}`, margin + 4, cardY + 27.5);
  }

  const rx = margin + colW + 6;
  doc.setTextColor(31, 100, 120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('PAIEMENT & SUIVI', rx + 4, cardY + 6);

  doc.setTextColor(35, 25, 21);
  doc.setFontSize(10);
  doc.text(paymentMethodMeta(order.payment_method).label, rx + 4, cardY + 12.5);

  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  doc.text(`Réf : ${order.payment_reference}`, rx + 4, cardY + 17.5);
  doc.text(`Date : ${formatDateTime(order.created_at)}`, rx + 4, cardY + 22.5);
  if (order.payment_account_masked) {
    doc.text(`Compte : ${order.payment_account_masked}`, rx + 4, cardY + 27.5);
  }

  let y = 84;
  doc.setFillColor(35, 25, 21);
  doc.roundedRect(margin, y, contentW, 8, 1.5, 1.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('ARTICLE & TAILLE', margin + 3, y + 5.2);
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
      doc.setFillColor(251, 249, 245);
      doc.rect(margin, y - 1, contentW, rowH, 'F');
    }
    doc.setTextColor(35, 25, 21);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(item.product_name.slice(0, 44), margin + 3, y + 3.5);

    doc.setTextColor(98, 86, 79);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const sz = formatSizeLabel(item.size, item.product_type);
    doc.text(`${item.brand}  |  ${item.color}  |  Taille ${sz}`, margin + 3, y + 8);

    doc.setFont('courier', 'normal');
    doc.setFontSize(7.4);
    doc.text(item.sku.slice(0, 20), margin + 94, y + 5.5);

    doc.setTextColor(35, 25, 21);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(String(item.quantity), margin + 130, y + 5.5, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.text(formatPdfFcfa(item.unit_price), margin + 152, y + 5.5, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(formatPdfFcfa(item.line_total), pageW - margin - 3, y + 5.5, { align: 'right' });

    doc.setDrawColor(229, 221, 210);
    doc.line(margin, y + rowH - 1, pageW - margin, y + rowH - 1);
    y += rowH;
  });

  y += 8;
  const qrDataUrl = await buildReceiptQrDataUrl(order);
  const qrSize = 33;
  doc.setDrawColor(229, 221, 210);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, qrSize + 4, qrSize + 4, 2, 2, 'FD');
  doc.addImage(qrDataUrl, 'PNG', margin + 2, y + 2, qrSize, qrSize);

  const qtx = margin + qrSize + 8;
  doc.setTextColor(35, 25, 21);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('Reçu officiel vérifiable', qtx, y + 6);
  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(`Code : ${order.receipt_code}`, qtx, y + 11);
  doc.text('Présentez ce QR code au livreur ou sur', qtx, y + 16);
  doc.text('WhatsApp pour tout échange sous 7 jours.', qtx, y + 20.5);

  const hasDiscount = order.discount_amount > 0;
  const totalsW = 76;
  const totalsH = hasDiscount ? 43 : 36;
  const totalsX = pageW - margin - totalsW;
  doc.setFillColor(242, 236, 227);
  doc.roundedRect(totalsX, y, totalsW, totalsH, 2.5, 2.5, 'F');

  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.text('Sous-total', totalsX + 4, y + 8);
  doc.setTextColor(35, 25, 21);
  doc.text(formatPdfFcfa(order.subtotal), pageW - margin - 4, y + 8, { align: 'right' });

  let cursorY = y + 15;
  if (hasDiscount) {
    doc.setTextColor(29, 90, 68);
    doc.setFont('helvetica', 'bold');
    const lbl = order.promo_code ? `Remise (${order.promo_code})` : 'Remise promo';
    doc.text(lbl.slice(0, 24), totalsX + 4, cursorY);
    doc.text(`-${formatPdfFcfa(order.discount_amount)}`, pageW - margin - 4, cursorY, {
      align: 'right',
    });
    cursorY += 7;
  }

  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.text('Livraison', totalsX + 4, cursorY);
  if (order.shipping_fee === 0) {
    doc.setTextColor(29, 90, 68);
    doc.setFont('helvetica', 'bold');
    doc.text('Offerte', pageW - margin - 4, cursorY, { align: 'right' });
  } else {
    doc.setTextColor(35, 25, 21);
    doc.text(formatPdfFcfa(order.shipping_fee), pageW - margin - 4, cursorY, { align: 'right' });
  }

  doc.setDrawColor(229, 221, 210);
  doc.line(totalsX + 4, cursorY + 5, pageW - margin - 4, cursorY + 5);

  doc.setTextColor(31, 100, 120);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('TOTAL TTC', totalsX + 4, cursorY + 14.5);
  doc.setTextColor(35, 25, 21);
  doc.setFontSize(12.5);
  doc.text(formatPdfFcfa(order.total_amount), pageW - margin - 4, cursorY + 14.5, { align: 'right' });

  doc.setDrawColor(229, 221, 210);
  doc.line(margin, 278, pageW - margin, 278);
  doc.setTextColor(98, 86, 79);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `Merci pour votre confiance — ${settings.store_name} · ${settings.store_address}`,
    pageW / 2,
    284,
    { align: 'center' },
  );

  doc.save(`Recu_${settings.store_name}_${order.order_number}.pdf`);
}
