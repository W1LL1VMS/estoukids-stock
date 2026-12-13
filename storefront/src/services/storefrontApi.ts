import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  writeBatch,
} from 'firebase/firestore';
import { firestoreDb } from './firebase';
import {
  AGE_SIZES_ORDER,
  DEFAULT_STORE_SETTINGS,
  DELIVERY_ZONES,
  EU_SHOE_SIZES_ORDER,
  type CartItem,
  type Order,
  type OrderItem,
  type OrderTrackingRecord,
  type PaymentMethod,
  type ProductType,
  type SizeSystem,
  type StockHold,
  type StockStatus,
  type StoreProduct,
  type StoreSettings,
  type StoreVariant,
} from '../types/store';

interface RawPublicVariant {
  id: number;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  selling_price: number | null;
  stock_quantity: number;
  min_stock_threshold: number;
}

interface RawPublicProduct {
  id: number;
  name: string;
  product_type: ProductType;
  size_system: SizeSystem;
  brand: string;
  category: string;
  description: string | null;
  selling_price: number;
  image_url: string | null;
  is_active: boolean;
  variants: RawPublicVariant[];
  created_at: string;
  updated_at: string;
}

const SIZE_ORDER_LIST: string[] = [
  'XS', 'S', 'M', 'L', 'XL', 'XXL',
  ...AGE_SIZES_ORDER,
  ...EU_SHOE_SIZES_ORDER,
];
const SIZE_ORDER = new Map<string, number>(SIZE_ORDER_LIST.map((s, i) => [s, i]));

const LOCAL_ORDERS_KEY = 'estoukids_boutique_orders_v1';

function computeStatus(stock: number, threshold: number): StockStatus {
  if (stock <= 0) return 'out_of_stock';
  if (stock <= threshold) return 'low_stock';
  return 'in_stock';
}

function hydratePublicProduct(
  raw: RawPublicProduct,
  holdsByVariant: Map<number, number>,
): StoreProduct {
  const sortedRaw = [...(raw.variants ?? [])].sort((a, b) => {
    const cmpColor = a.color.toLowerCase().localeCompare(b.color.toLowerCase(), 'fr');
    if (cmpColor !== 0) return cmpColor;
    const ia = SIZE_ORDER.get(a.size) ?? 999;
    const ib = SIZE_ORDER.get(b.size) ?? 999;
    if (ia !== ib) return ia - ib;
    return a.size.localeCompare(b.size, 'fr');
  });

  const variants: StoreVariant[] = sortedRaw.map((v) => {
    const held = holdsByVariant.get(v.id) ?? 0;
    const available = Math.max(0, v.stock_quantity - held);
    const sell = v.selling_price ?? raw.selling_price;
    return {
      id: v.id,
      product_id: raw.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      color_hex: v.color_hex,
      selling_price: sell,
      stock_quantity: available,
      min_stock_threshold: v.min_stock_threshold,
      stock_status: computeStatus(available, v.min_stock_threshold),
    };
  });

  const totalStock = variants.reduce((s, v) => s + v.stock_quantity, 0);
  const colors = Array.from(new Set(variants.map((v) => v.color)));
  const sizes = Array.from(new Set(variants.map((v) => v.size))).sort(
    (a, b) => (SIZE_ORDER.get(a) ?? 999) - (SIZE_ORDER.get(b) ?? 999),
  );

  return {
    id: raw.id,
    name: raw.name,
    product_type: raw.product_type,
    size_system: raw.size_system === 'age' ? 'age' : 'european',
    brand: raw.brand,
    category: raw.category,
    description: raw.description,
    selling_price: raw.selling_price,
    image_url: raw.image_url,
    is_active: raw.is_active,
    total_stock: totalStock,
    colors,
    sizes,
    variants,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

export function readLocalOrders(): Order[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Order[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalOrder(order: Order): void {
  try {
    const existing = readLocalOrders().filter((o) => o.order_number !== order.order_number);
    window.localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify([order, ...existing].slice(0, 30)));
  } catch {
    // ignore quota errors
  }
}

export interface LiveStorefrontState {
  products: StoreProduct[];
  settings: StoreSettings;
  usingSeedFallback: boolean;
}

export function subscribeLiveStorefront(
  onUpdate: (state: LiveStorefrontState) => void,
): () => void {
  let rawProducts: RawPublicProduct[] = [];
  let seedProducts: RawPublicProduct[] = [];
  let holds: StockHold[] = [];
  let settings: StoreSettings = { ...DEFAULT_STORE_SETTINGS };
  let firestoreProductsLoaded = false;

  const emit = () => {
    const holdsByVariant = new Map<number, number>();
    for (const h of holds) {
      if (h.applied) continue;
      holdsByVariant.set(h.variant_id, (holdsByVariant.get(h.variant_id) ?? 0) + h.quantity);
    }

    const source = rawProducts.length > 0 ? rawProducts : seedProducts;
    const products = source
      .map((raw) => hydratePublicProduct(raw, holdsByVariant))
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);

    onUpdate({
      products,
      settings,
      usingSeedFallback: firestoreProductsLoaded && rawProducts.length === 0 && seedProducts.length > 0,
    });
  };

  // Load local catalog seed fallback if Firestore storefront_products hasn't been seeded yet
  void fetch('/estoukids-catalog-seed.json')
    .then((res) => (res.ok ? res.json() : []))
    .then((data: RawPublicProduct[]) => {
      if (Array.isArray(data)) {
        seedProducts = data;
        if (rawProducts.length === 0) emit();
      }
    })
    .catch(() => {});

  if (!firestoreDb) {
    firestoreProductsLoaded = true;
    emit();
    return () => {};
  }

  const unsubProducts = onSnapshot(
    collection(firestoreDb, 'storefront_products'),
    (snap) => {
      rawProducts = snap.docs.map((d) => d.data() as RawPublicProduct);
      firestoreProductsLoaded = true;
      emit();
    },
    () => {
      firestoreProductsLoaded = true;
      emit();
    },
  );

  const unsubHolds = onSnapshot(
    collection(firestoreDb, 'stock_holds'),
    (snap) => {
      holds = snap.docs.map((d) => d.data() as StockHold);
      emit();
    },
    () => {
      // ignore if rules not deployed yet
    },
  );

  const unsubSettings = onSnapshot(
    doc(firestoreDb, 'store_settings', 'main'),
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data() as Partial<StoreSettings>;
        const normalizedAddress =
          !raw.store_address || /cocody\s*riviera/i.test(raw.store_address)
            ? DEFAULT_STORE_SETTINGS.store_address
            : raw.store_address;
        const normalizedBanner =
          !raw.announcement_bar ||
          /carte\s*bancaire|livraison\s*(gratuite|offerte)|code\s*promo|2h\s*[–\-àa]\s*4h/i.test(
            raw.announcement_bar,
          )
            ? DEFAULT_STORE_SETTINGS.announcement_bar
            : raw.announcement_bar;
        const normalizedWhatsApp =
          !raw.whatsapp_phone || /07\s*00\s*00/.test(raw.whatsapp_phone)
            ? DEFAULT_STORE_SETTINGS.whatsapp_phone
            : raw.whatsapp_phone;
        settings = {
          ...DEFAULT_STORE_SETTINGS,
          ...raw,
          whatsapp_phone: normalizedWhatsApp,
          store_address: normalizedAddress,
          announcement_bar: normalizedBanner,
          free_shipping_threshold: 0,
        };
        emit();
      }
    },
    () => {},
  );

  return () => {
    unsubProducts();
    unsubHolds();
    unsubSettings();
  };
}

function generateOrderToken(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export interface SubmitCheckoutInput {
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  delivery_zone: string;
  shipping_address: string;
  shipping_city?: string;
  notes?: string;
  payment_method: PaymentMethod;
  payment_phone?: string;
  transfer_reference?: string;
  items: CartItem[];
  liveProducts: StoreProduct[];
}

export async function submitBoutiqueOrder(input: SubmitCheckoutInput): Promise<Order> {
  if (input.items.length === 0) {
    throw new Error('Votre panier est vide.');
  }

  const now = new Date().toISOString();
  const year = new Date().getFullYear();
  const orderId = Date.now() * 100 + Math.floor(Math.random() * 100);
  const orderNumber = `EST-${year}-${generateOrderToken()}`;
  const receiptCode = `RC-${orderNumber}`;

  const prefixes: Record<PaymentMethod, string> = {
    cash_on_delivery: 'COD',
    wave: 'WV',
    orange_money: 'OM',
    mtn_momo: 'MM',
    card: 'CB',
  };
  const cleanTransferRef = input.transfer_reference?.trim();
  const paymentReference =
    cleanTransferRef && cleanTransferRef.length >= 3
      ? cleanTransferRef.slice(0, 64)
      : `${prefixes[input.payment_method]}-${now.slice(0, 10).replace(/-/g, '')}-${generateOrderToken().slice(0, 4)}`;

  // Re-validate stock against live products before committing
  const orderItems: OrderItem[] = [];
  let subtotal = 0;
  let itemsCount = 0;

  input.items.forEach((cartItem, idx) => {
    const liveProd = input.liveProducts.find((p) => p.id === cartItem.product_id);
    const liveVar = liveProd?.variants.find((v) => v.id === cartItem.variant_id);
    if (liveVar && liveVar.stock_quantity < cartItem.quantity) {
      throw new Error(
        `Stock insuffisant pour ${cartItem.product_name} (${cartItem.size}) : ${liveVar.stock_quantity} disponible(s).`,
      );
    }
    const unitPrice = Math.round(liveVar?.selling_price ?? cartItem.unit_price);
    const qty = Math.min(Math.max(1, Math.round(cartItem.quantity)), 20);
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;
    itemsCount += qty;

    orderItems.push({
      id: orderId + idx + 1,
      variant_id: cartItem.variant_id,
      product_id: cartItem.product_id,
      product_name: cartItem.product_name.slice(0, 180),
      brand: cartItem.brand.slice(0, 100),
      product_type: cartItem.product_type,
      sku: cartItem.sku.slice(0, 64),
      size: cartItem.size.slice(0, 16),
      color: cartItem.color.slice(0, 60),
      color_hex: cartItem.color_hex ? cartItem.color_hex.slice(0, 16) : null,
      image_url:
        cartItem.image_url && cartItem.image_url.length <= 400000
          ? cartItem.image_url
          : null,
      quantity: qty,
      unit_price: unitPrice,
      line_total: lineTotal,
    });
  });

  if (itemsCount > 50 || orderItems.length > 30) {
    throw new Error('Maximum 50 articles par commande en ligne. Contactez-nous sur WhatsApp pour une commande groupée.');
  }

  const discountAmount = 0;
  const promoCode: string | null = null;

  const zone =
    DELIVERY_ZONES.find((z) => z.code === input.delivery_zone) ?? DELIVERY_ZONES[0];
  const shippingFee = zone.fee;

  const totalAmount = subtotal + shippingFee;

  const digits = (input.payment_phone || input.customer_phone).replace(/\D/g, '');
  const maskedAccount =
    input.payment_method === 'cash_on_delivery'
      ? 'Espèces / Mobile Money au livreur'
      : digits.length >= 4
        ? `••• •• ${digits.slice(-4, -2)} ${digits.slice(-2)}`
        : input.customer_phone.trim().slice(0, 64);

  const trimmedEmail = input.customer_email?.trim() || null;
  const validEmail =
    trimmedEmail && /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(trimmedEmail)
      ? trimmedEmail.slice(0, 160)
      : null;

  const shippingCity = (input.shipping_city?.trim() || 'Abidjan').slice(0, 100);

  const order: Order = {
    id: orderId,
    order_number: orderNumber,
    receipt_code: receiptCode,
    customer_name: input.customer_name.trim().slice(0, 140),
    customer_phone: input.customer_phone.trim().slice(0, 40),
    customer_email: validEmail,
    delivery_method: 'delivery',
    delivery_zone: zone.code,
    shipping_address: (input.shipping_address.trim() || null)?.slice(0, 280) ?? null,
    shipping_city: shippingCity,
    notes: input.notes?.trim() ? input.notes.trim().slice(0, 500) : null,
    promo_code: promoCode,
    discount_amount: discountAmount,
    payment_method: input.payment_method,
    payment_status: 'pending_cod',
    payment_reference: paymentReference,
    payment_account_masked: maskedAccount,
    order_status: 'confirmed',
    currency: 'FCFA',
    subtotal,
    shipping_fee: shippingFee,
    total_amount: totalAmount,
    items_count: itemsCount,
    items: orderItems,
    paid_at: null,
    created_at: now,
    updated_at: now,
  };

  const trackingDoc: OrderTrackingRecord = {
    order_number: order.order_number,
    receipt_code: order.receipt_code,
    order_status: 'confirmed',
    payment_status: 'pending_cod',
    payment_method: order.payment_method,
    delivery_method: order.delivery_method,
    shipping_city: order.shipping_city,
    items_count: order.items_count,
    subtotal: order.subtotal,
    discount_amount: order.discount_amount,
    shipping_fee: order.shipping_fee,
    total_amount: order.total_amount,
    currency: 'FCFA',
    items_summary: order.items.map((item) => ({
      product_name: item.product_name,
      size: item.size,
      color: item.color,
      quantity: item.quantity,
      line_total: item.line_total,
    })),
    created_at: now,
    updated_at: now,
  };

  if (!firestoreDb) {
    throw new Error('Connexion boutique indisponible. Vérifiez votre accès internet et réessayez.');
  }

  // Atomic Firestore write:
  // 1) web_orders/{orderId} (staff-readable full customer order)
  // 2) order_tracking/{orderNumber} (zero-PII public status lookup)
  // 3) stock_holds/{orderId}_{variantId} (immediate real-time stock hold)
  const batch = writeBatch(firestoreDb);
  batch.set(doc(firestoreDb, 'web_orders', String(order.id)), {
    ...order,
    stock_deducted: false,
    synced_order_id: null,
  });
  batch.set(doc(firestoreDb, 'order_tracking', order.order_number), trackingDoc);

  for (const item of order.items) {
    if (item.variant_id == null) continue;
    const holdId = `${order.id}_${item.variant_id}`;
    const hold: StockHold = {
      order_id: order.id,
      order_number: order.order_number,
      product_id: item.product_id,
      variant_id: item.variant_id,
      quantity: item.quantity,
      applied: false,
      created_at: now,
    };
    batch.set(doc(firestoreDb, 'stock_holds', holdId), hold);
  }

  await batch.commit();
  saveLocalOrder(order);
  return order;
}

export async function lookupOrderTracking(orderNumber: string): Promise<OrderTrackingRecord> {
  const clean = orderNumber.trim().toUpperCase().replace(/^RC-/, '');
  if (!/^EST-\d{4}-[A-Z0-9]{4,10}$/.test(clean)) {
    throw new Error('Format attendu : EST-2026-XXXXXX (figurant sur votre reçu).');
  }
  if (!firestoreDb) {
    throw new Error('Service de suivi indisponible hors ligne.');
  }
  const snap = await getDoc(doc(firestoreDb, 'order_tracking', clean));
  if (!snap.exists()) {
    throw new Error(`Aucune commande trouvée pour la référence « ${clean} ».`);
  }
  return snap.data() as OrderTrackingRecord;
}
