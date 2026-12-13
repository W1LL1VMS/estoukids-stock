import type { Order, Product, StoreSettings } from '../types/inventory';
import {
  formatFCFA,
  formatSizeLabel,
  orderStatusMeta,
  paymentMethodMeta,
  paymentStatusMeta,
} from './format';

export function cleanWhatsAppDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

/**
 * Opens a pre-filled WhatsApp confirmation message from the customer to EstouKids boutique.
 */
export function buildOrderToBoutiqueWhatsAppUrl(
  order: Order,
  settings: StoreSettings,
): string {
  const target = cleanWhatsAppDigits(settings.whatsapp_phone || '+2250769543392');
  const payMeta = paymentMethodMeta(order.payment_method);
  const payStatus = paymentStatusMeta(order.payment_status);

  const itemsLines = order.items
    .map(
      (i) =>
        `• ${i.quantity}x ${i.product_name} (${i.color}, Taille ${formatSizeLabel(i.size, i.product_type)}) — ${formatFCFA(i.line_total)}`,
    )
    .join('\n');

  const deliveryLine =
    order.delivery_method === 'pickup'
      ? 'Retrait en boutique'
      : `Livraison : ${[order.shipping_address, order.shipping_city].filter(Boolean).join(', ')}`;

  const discountLine =
    (order.discount_amount ?? 0) > 0
      ? `\nRemise (${order.promo_code ?? 'PROMO'}) : -${formatFCFA(order.discount_amount ?? 0)}`
      : '';

  const text = [
    `Bonjour ${settings.store_name} !`,
    `Je viens de passer la commande *${order.order_number}* :`,
    '',
    itemsLines,
    '',
    `Sous-total : ${formatFCFA(order.subtotal)}${discountLine}`,
    `Livraison : ${order.shipping_fee === 0 ? 'Offerte' : formatFCFA(order.shipping_fee)}`,
    `*Total TTC : ${formatFCFA(order.total_amount)}*`,
    `Paiement : ${payMeta.label} (${payStatus.label}) — Réf. ${order.payment_reference}`,
    deliveryLine,
    `Client : ${order.customer_name} (${order.customer_phone})`,
  ].join('\n');

  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens a pre-filled WhatsApp notification from Admin to the Customer with current status.
 */
export function buildAdminToCustomerWhatsAppUrl(
  order: Order,
  settings: StoreSettings,
): string {
  const target = cleanWhatsAppDigits(order.customer_phone);
  const st = orderStatusMeta(order.order_status).label;
  const paySt = paymentStatusMeta(order.payment_status).label;

  const text = [
    `Bonjour ${order.customer_name},`,
    `Voici les nouvelles de votre commande *${settings.store_name}* n° *${order.order_number}* :`,
    `• Statut : *${st}*`,
    `• Paiement : ${paySt} (${formatFCFA(order.total_amount)})`,
    `• Référence reçu : ${order.receipt_code}`,
    '',
    `Merci pour votre confiance ! — L'équipe ${settings.store_name}`,
  ].join('\n');

  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens a pre-filled WhatsApp question about a specific product from the Storefront.
 */
export function buildProductInquiryWhatsAppUrl(
  product: Product,
  settings: StoreSettings,
  selectedSize?: string,
  selectedColor?: string,
): string {
  const target = cleanWhatsAppDigits(settings.whatsapp_phone || '+2250769543392');
  const details = [
    selectedColor ? `Couleur ${selectedColor}` : null,
    selectedSize ? `Taille ${formatSizeLabel(selectedSize, product.product_type)}` : null,
  ]
    .filter(Boolean)
    .join(', ');

  const text = `Bonjour ${settings.store_name}, j'aimerais avoir plus d'informations sur l'article *${product.name}* (${formatFCFA(product.selling_price)})${details ? ` — ${details}` : ''}.`;
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}
