import type { Order, StoreProduct, StoreSettings } from '../types/store';
import { formatFCFA, formatSizeLabel, paymentMethodMeta } from './format';

export function cleanWhatsAppDigits(phone: string): string {
  return phone.replace(/[^\d]/g, '');
}

export function buildGeneralWhatsAppUrl(settings: StoreSettings, message?: string): string {
  const target = cleanWhatsAppDigits(settings.whatsapp_phone || '+2250769543392');
  const text =
    message ??
    `Bonjour ${settings.store_name}, j'ai une question sur vos vêtements et chaussures enfants.`;
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

export function buildProductInquiryWhatsAppUrl(
  product: StoreProduct,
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

  const text = `Bonjour ${settings.store_name}, je souhaite des conseils sur « ${product.name} » (${formatFCFA(product.selling_price)})${details ? ` — ${details}` : ''}.`;
  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}

export function buildOrderConfirmationWhatsAppUrl(
  order: Order,
  settings: StoreSettings,
): string {
  const target = cleanWhatsAppDigits(settings.whatsapp_phone || '+2250769543392');
  const payMeta = paymentMethodMeta(order.payment_method);

  const itemsLines = order.items
    .map(
      (i) =>
        `• ${i.quantity}x ${i.product_name} (${i.color}, ${formatSizeLabel(i.size, i.product_type)}) — ${formatFCFA(i.line_total)}`,
    )
    .join('\n');

  const deliveryLine =
    order.delivery_method === 'pickup'
      ? `Retrait boutique (${settings.store_address})`
      : `Livraison : ${[order.shipping_address, order.shipping_city].filter(Boolean).join(', ')}`;

  const discountLine =
    order.discount_amount > 0
      ? `\nRemise (${order.promo_code ?? 'PROMO'}) : -${formatFCFA(order.discount_amount)}`
      : '';

  const text = [
    `Bonjour ${settings.store_name},`,
    `Je viens de passer la commande *${order.order_number}* sur votre boutique en ligne :`,
    '',
    itemsLines,
    '',
    `Sous-total : ${formatFCFA(order.subtotal)}${discountLine}`,
    `Livraison : ${order.shipping_fee === 0 ? 'Offerte' : formatFCFA(order.shipping_fee)}`,
    `*Total : ${formatFCFA(order.total_amount)}*`,
    `Mode de paiement : ${payMeta.label} (Réf. ${order.payment_reference})`,
    deliveryLine,
    `Cliente : ${order.customer_name} (${order.customer_phone})`,
  ].join('\n');

  return `https://wa.me/${target}?text=${encodeURIComponent(text)}`;
}
