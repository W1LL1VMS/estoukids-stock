import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  runTransaction,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { firebaseAuth, firestoreDb } from './firebase';
import {
  AGE_CLOTHING_SIZES,
  AGE_SHOE_SIZES,
  CLOTHING_SIZES,
  DEFAULT_STORE_SETTINGS,
  DELIVERY_ZONES,
  SHOE_SIZES,
  STANDARD_SHIPPING_FEE_FCFA,
  type AlertItem,
  type CatalogMetadata,
  type CategoryBreakdown,
  type DailySalesPoint,
  type DashboardData,
  type MovementType,
  type Order,
  type OrderCreatePayload,
  type OrderItem,
  type OrderStatusUpdatePayload,
  type PaymentGatewayStatus,
  type PaymentMethod,
  type Product,
  type ProductCreatePayload,
  type ProductType,
  type ProductUpdatePayload,
  type PromoCode,
  type PromoCodeCreatePayload,
  type PromoValidation,
  type SizeSystem,
  type StockMovement,
  type StockMovementCreatePayload,
  type StockStatus,
  type StoreSettings,
  type TopSeller,
  type TypeSummary,
  type Variant,
  type VariantCreatePayload,
  type VariantUpdatePayload,
} from '../types/inventory';
import { exportClientCSV, exportClientExcel } from '../utils/clientExport';
import { downloadClientReceiptPdf } from '../utils/clientReceiptPdf';
import type { OrderQueryParams, ProductQueryParams } from './api';

interface StoredVariant {
  id: number;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  purchase_price: number | null;
  selling_price: number | null;
  stock_quantity: number;
  min_stock_threshold: number;
  created_at: string;
  updated_at: string;
}

interface StoredProduct {
  id: number;
  name: string;
  product_type: ProductType;
  size_system: SizeSystem;
  brand: string;
  category: string;
  description: string | null;
  purchase_price: number;
  selling_price: number;
  image_url: string | null;
  is_active: boolean;
  variants: StoredVariant[];
  created_at: string;
  updated_at: string;
  updated_by: string;
}

interface StoredMovement extends StockMovement {
  created_by: string;
}

interface StoredOrder extends Order {
  created_by: string;
  updated_by: string;
}

interface StoredWebOrder extends Order {
  stock_deducted: boolean;
  synced_order_id: number | null;
}

const ingestingWebOrders = new Set<number>();
let storefrontMirrorChecked = false;

async function ensureStorefrontCatalogSynced(rawProducts: StoredProduct[]): Promise<number> {
  if (!firestoreDb || !firebaseAuth?.currentUser?.uid || rawProducts.length === 0) return 0;
  const uid = firebaseAuth.currentUser.uid;
  const pubSnap = await getDocs(collection(firestoreDb, 'storefront_products'));
  const pubMap = new Map<string, string>();
  pubSnap.docs.forEach((d) => {
    const data = d.data() as { updated_at?: string };
    pubMap.set(d.id, data.updated_at ?? '');
  });

  const toSync = rawProducts.filter((p) => {
    const existingUpdated = pubMap.get(String(p.id));
    return !existingUpdated || existingUpdated < p.updated_at;
  });
  if (toSync.length === 0) return 0;

  let synced = 0;
  for (let i = 0; i < toSync.length; i += 200) {
    const chunk = toSync.slice(i, i + 200);
    const batch = writeBatch(firestoreDb);
    for (const raw of chunk) {
      const normalized: StoredProduct = { ...raw, updated_by: uid };
      batch.set(doc(firestoreDb, 'storefront_products', String(raw.id)), toPublicStorefrontDoc(normalized));
      synced++;
    }
    await batch.commit();
  }
  return synced;
}

async function ingestPendingWebOrder(webOrder: StoredWebOrder): Promise<boolean> {
  if (!firestoreDb || !firebaseAuth?.currentUser?.uid) return false;
  if (webOrder.stock_deducted || ingestingWebOrders.has(webOrder.id)) return false;
  ingestingWebOrders.add(webOrder.id);

  const db = firestoreDb;
  const uid = firebaseAuth.currentUser.uid;
  const now = new Date().toISOString();

  try {
    const uniqueProductIds = Array.from(new Set(webOrder.items.map((item) => item.product_id)));
    return await runTransaction(db, async (tx) => {
      const webOrderRef = doc(db, 'web_orders', String(webOrder.id));
      const webOrderSnap = await tx.get(webOrderRef);
      if (!webOrderSnap.exists()) return false;
      const freshWebOrder = webOrderSnap.data() as StoredWebOrder;
      if (freshWebOrder.stock_deducted) return false;

      // Firestore transactions require all reads before any writes
      const productSnaps = await Promise.all(
        uniqueProductIds.map((pid) => tx.get(doc(db, 'products', String(pid)))),
      );
      const productMap = new Map<number, StoredProduct>();
      productSnaps.forEach((snap) => {
        if (snap.exists()) {
          const data = snap.data() as StoredProduct;
          productMap.set(data.id, {
            ...data,
            variants: (data.variants ?? []).map((v) => ({ ...v })),
          });
        }
      });

      const modifiedProducts = new Map<number, StoredProduct>();
      const movementsToWrite: StoredMovement[] = [];

      freshWebOrder.items.forEach((item, idx) => {
        if (item.variant_id == null) return;
        const prod = productMap.get(item.product_id);
        if (!prod) return;
        const variant = prod.variants.find((v) => v.id === item.variant_id);
        if (!variant) return;

        const prevStock = variant.stock_quantity;
        const deducted = Math.min(prevStock, item.quantity);
        if (deducted > 0) {
          variant.stock_quantity = prevStock - deducted;
          variant.updated_at = now;
          prod.updated_at = now;
          prod.updated_by = uid;
          modifiedProducts.set(prod.id, prod);

          movementsToWrite.push({
            id: generateId() + idx + 1,
            variant_id: variant.id,
            sku: variant.sku,
            product_id: prod.id,
            product_name: prod.name,
            product_type: prod.product_type,
            brand: prod.brand,
            size: variant.size,
            color: variant.color,
            color_hex: variant.color_hex,
            movement_type: 'sale',
            quantity_delta: -deducted,
            previous_stock: prevStock,
            new_stock: variant.stock_quantity,
            unit_price: item.unit_price,
            reference: freshWebOrder.order_number,
            note: `Commande site web — ${freshWebOrder.customer_name}`,
            created_at: now,
            created_by: uid,
          });
        }
      });

      const canonicalOrder: StoredOrder = {
        id: freshWebOrder.id,
        order_number: freshWebOrder.order_number,
        receipt_code: freshWebOrder.receipt_code,
        customer_name: freshWebOrder.customer_name,
        customer_phone: freshWebOrder.customer_phone,
        customer_email: freshWebOrder.customer_email ?? null,
        delivery_method: freshWebOrder.delivery_method,
        delivery_zone: freshWebOrder.delivery_zone ?? null,
        shipping_address: freshWebOrder.shipping_address ?? null,
        shipping_city: freshWebOrder.shipping_city ?? null,
        notes: freshWebOrder.notes ?? null,
        promo_code: freshWebOrder.promo_code ?? null,
        discount_amount: freshWebOrder.discount_amount ?? 0,
        payment_method: freshWebOrder.payment_method,
        payment_status: freshWebOrder.payment_status,
        payment_reference: freshWebOrder.payment_reference,
        payment_account_masked: freshWebOrder.payment_account_masked ?? null,
        order_status: freshWebOrder.order_status,
        currency: 'FCFA',
        subtotal: freshWebOrder.subtotal,
        shipping_fee: freshWebOrder.shipping_fee,
        total_amount: freshWebOrder.total_amount,
        items_count: freshWebOrder.items_count,
        items: freshWebOrder.items,
        paid_at: freshWebOrder.paid_at ?? null,
        created_at: freshWebOrder.created_at,
        updated_at: now,
        created_by: uid,
        updated_by: uid,
      };

      tx.set(doc(db, 'orders', String(canonicalOrder.id)), canonicalOrder);

      for (const [pid, updatedProd] of modifiedProducts.entries()) {
        tx.set(doc(db, 'products', String(pid)), updatedProd);
        tx.set(doc(db, 'storefront_products', String(pid)), toPublicStorefrontDoc(updatedProd));
      }

      for (const mov of movementsToWrite) {
        tx.set(doc(db, 'movements', String(mov.id)), mov);
      }

      tx.update(webOrderRef, {
        stock_deducted: true,
        synced_order_id: canonicalOrder.id,
        updated_at: now,
      });

      for (const item of freshWebOrder.items) {
        if (item.variant_id == null) continue;
        tx.delete(doc(db, 'stock_holds', `${freshWebOrder.id}_${item.variant_id}`));
      }

      return true;
    });
  } catch (err) {
    console.warn('Web order sync deferred:', err);
    return false;
  } finally {
    ingestingWebOrders.delete(webOrder.id);
  }
}

const SIZE_ORDER_LIST: string[] = [
  ...CLOTHING_SIZES,
  ...AGE_CLOTHING_SIZES,
  ...AGE_SHOE_SIZES,
  ...SHOE_SIZES,
];
const SIZE_ORDER = new Map<string, number>(SIZE_ORDER_LIST.map((s, i) => [s, i]));

function requireDb() {
  if (!firestoreDb) throw new Error('Firebase Firestore non configuré.');
  return firestoreDb;
}

function requireUid(): string {
  const uid = firebaseAuth?.currentUser?.uid;
  if (!uid) throw new Error('Veuillez vous connecter pour effectuer cette opération.');
  return uid;
}

function generateId(): number {
  return Date.now() * 100 + Math.floor(Math.random() * 100);
}

function slugToken(val: string): string {
  const clean = val
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9]/g, '')
    .toUpperCase();
  return (clean || 'XXX').slice(0, 3).padEnd(3, 'X');
}

function buildUniqueSku(
  productType: ProductType,
  brand: string,
  category: string,
  color: string,
  size: string,
  existingSkus: Set<string>,
): string {
  const prefix = productType === 'clothing' ? 'VET' : 'CHA';
  const base = `${prefix}-${slugToken(brand)}-${slugToken(category)}-${slugToken(color)}-${size.toUpperCase()}`;
  let idx = 1;
  while (existingSkus.has(`${base}-${String(idx).padStart(3, '0')}`)) {
    idx++;
  }
  const sku = `${base}-${String(idx).padStart(3, '0')}`;
  existingSkus.add(sku);
  return sku;
}

function computeStatus(stock: number, threshold: number): StockStatus {
  if (stock === 0) return 'out_of_stock';
  if (stock <= threshold) return 'low_stock';
  return 'in_stock';
}

function hydrateProduct(raw: StoredProduct): Product {
  const sortedRaw = [...(raw.variants ?? [])].sort((a, b) => {
    const cmpColor = a.color.toLowerCase().localeCompare(b.color.toLowerCase());
    if (cmpColor !== 0) return cmpColor;
    const ia = SIZE_ORDER.get(a.size) ?? 999;
    const ib = SIZE_ORDER.get(b.size) ?? 999;
    if (ia !== ib) return ia - ib;
    return a.size.localeCompare(b.size);
  });

  const variants: Variant[] = sortedRaw.map((v) => {
    const buy = v.purchase_price ?? raw.purchase_price;
    const sell = v.selling_price ?? raw.selling_price;
    const buyVal = Math.round(buy * v.stock_quantity * 100) / 100;
    const sellVal = Math.round(sell * v.stock_quantity * 100) / 100;
    return {
      id: v.id,
      product_id: raw.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      color_hex: v.color_hex,
      purchase_price: buy,
      selling_price: sell,
      stock_quantity: v.stock_quantity,
      min_stock_threshold: v.min_stock_threshold,
      stock_status: computeStatus(v.stock_quantity, v.min_stock_threshold),
      stock_purchase_value: buyVal,
      stock_selling_value: sellVal,
      potential_margin: Math.round((sellVal - buyVal) * 100) / 100,
      created_at: v.created_at,
      updated_at: v.updated_at,
    };
  });

  const totalStock = variants.reduce((s, v) => s + v.stock_quantity, 0);
  const lowStock = variants.filter((v) => v.stock_status === 'low_stock').length;
  const outStock = variants.filter((v) => v.stock_status === 'out_of_stock').length;
  const totalBuyVal = Math.round(variants.reduce((s, v) => s + v.stock_purchase_value, 0) * 100) / 100;
  const totalSellVal = Math.round(variants.reduce((s, v) => s + v.stock_selling_value, 0) * 100) / 100;
  const unitMargin = Math.round((raw.selling_price - raw.purchase_price) * 100) / 100;
  const marginRate =
    raw.selling_price > 0
      ? Math.round(((raw.selling_price - raw.purchase_price) / raw.selling_price) * 1000) / 10
      : 0;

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
    purchase_price: raw.purchase_price,
    selling_price: raw.selling_price,
    unit_margin: unitMargin,
    margin_rate: marginRate,
    image_url: raw.image_url,
    is_active: raw.is_active,
    total_stock: totalStock,
    low_stock_variants: lowStock,
    out_of_stock_variants: outStock,
    total_purchase_value: totalBuyVal,
    total_selling_value: totalSellVal,
    colors,
    sizes,
    variants,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
  };
}

// In-memory live mirror fed by Firestore onSnapshot (instant offline reads)
let cachedRawProducts: StoredProduct[] = [];
let cachedMovements: StockMovement[] = [];
let cachedOrders: StoredOrder[] = [];
let cachedSettings: StoreSettings = { ...DEFAULT_STORE_SETTINGS };
let cachedPromos: PromoCode[] = [];

function normalizeStoreSettings(raw: Partial<StoreSettings>): StoreSettings {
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
  return {
    ...DEFAULT_STORE_SETTINGS,
    ...raw,
    whatsapp_phone: normalizedWhatsApp,
    store_address: normalizedAddress,
    announcement_bar: normalizedBanner,
    free_shipping_threshold: 0,
  };
}

const GUEST_ORDERS_KEY = 'estoukids_guest_orders_v1';

function readGuestOrders(): Order[] {
  try {
    const raw = window.localStorage.getItem(GUEST_ORDERS_KEY);
    return raw ? (JSON.parse(raw) as Order[]) : [];
  } catch {
    return [];
  }
}

function saveGuestOrder(order: Order): void {
  try {
    const existing = readGuestOrders();
    window.localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify([order, ...existing].slice(0, 50)));
  } catch {
    // ignore
  }
}

function toPublicStorefrontDoc(raw: StoredProduct) {
  return {
    id: raw.id,
    name: raw.name,
    product_type: raw.product_type,
    size_system: raw.size_system,
    brand: raw.brand,
    category: raw.category,
    description: raw.description,
    selling_price: raw.selling_price,
    image_url: raw.image_url,
    is_active: raw.is_active,
    variants: raw.variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      size: v.size,
      color: v.color,
      color_hex: v.color_hex,
      selling_price: v.selling_price,
      stock_quantity: v.stock_quantity,
      min_stock_threshold: v.min_stock_threshold,
      created_at: v.created_at,
      updated_at: v.updated_at,
    })),
    created_at: raw.created_at,
    updated_at: raw.updated_at,
    updated_by: raw.updated_by,
  };
}

let cachedPublicProducts: Product[] = [];

export async function loadPublicStorefrontData(): Promise<{
  products: Product[];
  settings: StoreSettings;
  promos: PromoCode[];
}> {
  let products: Product[] = [];
  let settings: StoreSettings = { ...DEFAULT_STORE_SETTINGS };
  let promos: PromoCode[] = [...cachedPromos];

  if (firestoreDb) {
    try {
      const [prodSnap, setSnap, promoSnap] = await Promise.all([
        getDocs(collection(firestoreDb, 'storefront_products')),
        getDocs(collection(firestoreDb, 'store_settings')),
        getDocs(collection(firestoreDb, 'promo_codes')),
      ]);
      if (!prodSnap.empty) {
        products = prodSnap.docs
          .map((d) => {
            const raw = d.data() as StoredProduct;
            return hydrateProduct({
              ...raw,
              purchase_price: 0,
              variants: (raw.variants ?? []).map((v) => ({ ...v, purchase_price: 0 })),
            });
          })
          .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
      }
      if (!setSnap.empty) {
        const s = setSnap.docs[0].data() as Partial<StoreSettings>;
        settings = normalizeStoreSettings(s);
      }
      if (!promoSnap.empty) {
        promos = promoSnap.docs.map((d) => d.data() as PromoCode);
      }
    } catch {
      // Fall back cleanly to static public catalog below
    }
  }

  if (products.length === 0) {
    try {
      const res = await fetch('/estoukids-catalog-seed.json');
      if (res.ok) {
        products = (await res.json()) as Product[];
      }
    } catch {
      // keep empty
    }
  }

  cachedPublicProducts = products;
  cachedSettings = settings;
  cachedPromos = promos;
  return { products, settings, promos };
}

export function computeAlerts(products: Product[]): AlertItem[] {
  const alerts: AlertItem[] = [];
  for (const p of products) {
    for (const v of p.variants) {
      if (v.stock_quantity > v.min_stock_threshold) continue;
      const deficit = Math.max(v.min_stock_threshold - v.stock_quantity, 0);
      const targetHealthy = Math.max(v.min_stock_threshold * 3, 8);
      const suggested = Math.max(targetHealthy - v.stock_quantity, 1);
      alerts.push({
        variant_id: v.id,
        product_id: p.id,
        product_name: p.name,
        product_type: p.product_type,
        brand: p.brand,
        category: p.category,
        image_url: p.image_url,
        sku: v.sku,
        size: v.size,
        color: v.color,
        color_hex: v.color_hex,
        stock_quantity: v.stock_quantity,
        min_stock_threshold: v.min_stock_threshold,
        deficit,
        stock_status: v.stock_status,
        purchase_price: v.purchase_price,
        selling_price: v.selling_price,
        suggested_restock_qty: suggested,
        estimated_restock_cost: Math.round(suggested * v.purchase_price * 100) / 100,
      });
    }
  }
  alerts.sort((a, b) => {
    const sa = a.stock_status === 'out_of_stock' ? 0 : 1;
    const sb = b.stock_status === 'out_of_stock' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    if (a.stock_quantity !== b.stock_quantity) return a.stock_quantity - b.stock_quantity;
    return b.deficit - a.deficit;
  });
  return alerts;
}

export function computeMetadata(products: Product[]): CatalogMetadata {
  const brands = Array.from(new Set(products.map((p) => p.brand))).sort((a, b) =>
    a.localeCompare(b, 'fr'),
  );
  const categories = Array.from(new Set(products.map((p) => p.category))).sort((a, b) =>
    a.localeCompare(b, 'fr'),
  );
  const colors = Array.from(new Set(products.flatMap((p) => p.colors))).sort((a, b) =>
    a.localeCompare(b, 'fr'),
  );
  return {
    clothing_sizes: [...CLOTHING_SIZES],
    shoe_sizes: [...SHOE_SIZES],
    age_clothing_sizes: [...AGE_CLOTHING_SIZES],
    age_shoe_sizes: [...AGE_SHOE_SIZES],
    brands,
    categories,
    colors,
  };
}

export function computeDashboard(products: Product[], movements: StockMovement[]): DashboardData {
  const allVariants = products.flatMap((p) => p.variants);
  const totalPurchaseVal = products.reduce((s, p) => s + p.total_purchase_value, 0);
  const totalSellingVal = products.reduce((s, p) => s + p.total_selling_value, 0);
  const potentialMargin = Math.round((totalSellingVal - totalPurchaseVal) * 100) / 100;
  const potentialMarginRate =
    totalSellingVal > 0 ? Math.round((potentialMargin / totalSellingVal) * 1000) / 10 : 0;

  const lowStockCount = allVariants.filter((v) => v.stock_status === 'low_stock').length;
  const outStockCount = allVariants.filter((v) => v.stock_status === 'out_of_stock').length;

  // Type breakdown
  const typeBreakdown: TypeSummary[] = (['clothing', 'shoes'] as ProductType[]).map((type) => {
    const subset = products.filter((p) => p.product_type === type);
    const vars = subset.flatMap((p) => p.variants);
    return {
      product_type: type,
      label: type === 'clothing' ? 'Vêtements' : 'Chaussures',
      product_count: subset.length,
      variant_count: vars.length,
      total_units: subset.reduce((s, p) => s + p.total_stock, 0),
      purchase_value: Math.round(subset.reduce((s, p) => s + p.total_purchase_value, 0) * 100) / 100,
      selling_value: Math.round(subset.reduce((s, p) => s + p.total_selling_value, 0) * 100) / 100,
      alert_count: vars.filter((v) => v.stock_status !== 'in_stock').length,
    };
  });

  // Category breakdown
  const catMap = new Map<string, CategoryBreakdown>();
  for (const p of products) {
    const existing = catMap.get(p.category);
    if (existing) {
      existing.product_count += 1;
      existing.total_units += p.total_stock;
      existing.purchase_value += p.total_purchase_value;
      existing.selling_value += p.total_selling_value;
      existing.potential_margin += p.total_selling_value - p.total_purchase_value;
    } else {
      catMap.set(p.category, {
        category: p.category,
        product_type: p.product_type,
        product_count: 1,
        total_units: p.total_stock,
        purchase_value: p.total_purchase_value,
        selling_value: p.total_selling_value,
        potential_margin: p.total_selling_value - p.total_purchase_value,
      });
    }
  }
  const categoryBreakdown = Array.from(catMap.values()).sort(
    (a, b) => b.selling_value - a.selling_value,
  );

  // Sales & Top sellers
  let totalUnitsSold = 0;
  let totalRevenue = 0;
  let totalReturns = 0;
  const prodById = new Map(products.map((p) => [p.id, p]));
  const sellerMap = new Map<number, TopSeller>();

  // 14-day sales trend
  const today = new Date();
  const trendMap = new Map<string, DailySalesPoint>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(today.getDate() - i);
    const key = d.toISOString().slice(0, 10);
    trendMap.set(key, { date: key, units_sold: 0, revenue: 0, restocked_units: 0 });
  }

  for (const m of movements) {
    const dayKey = m.created_at.slice(0, 10);
    const trend = trendMap.get(dayKey);
    const prod = prodById.get(m.product_id);
    const unitPrice = m.unit_price ?? prod?.selling_price ?? 0;

    if (m.movement_type === 'sale') {
      const qty = Math.abs(m.quantity_delta);
      const rev = qty * unitPrice;
      totalUnitsSold += qty;
      totalRevenue += rev;
      if (trend) {
        trend.units_sold += qty;
        trend.revenue += rev;
      }
      if (prod) {
        const ts = sellerMap.get(prod.id) ?? {
          product_id: prod.id,
          product_name: prod.name,
          product_type: prod.product_type,
          brand: prod.brand,
          category: prod.category,
          image_url: prod.image_url,
          units_sold: 0,
          units_returned: 0,
          net_units_sold: 0,
          revenue: 0,
          estimated_profit: 0,
          current_stock: prod.total_stock,
        };
        ts.units_sold += qty;
        ts.net_units_sold = ts.units_sold - ts.units_returned;
        ts.revenue += rev;
        ts.estimated_profit += qty * (unitPrice - prod.purchase_price);
        sellerMap.set(prod.id, ts);
      }
    } else if (m.movement_type === 'return') {
      const qty = Math.abs(m.quantity_delta);
      totalReturns += qty;
      if (prod) {
        const ts = sellerMap.get(prod.id);
        if (ts) {
          ts.units_returned += qty;
          ts.net_units_sold = Math.max(0, ts.units_sold - ts.units_returned);
        }
      }
    } else if (m.movement_type === 'restock' && trend) {
      trend.restocked_units += Math.abs(m.quantity_delta);
    }
  }

  const topSellers = Array.from(sellerMap.values())
    .filter((s) => s.net_units_sold > 0)
    .sort((a, b) => b.net_units_sold - a.net_units_sold || b.revenue - a.revenue)
    .slice(0, 7);

  const urgentAlerts = computeAlerts(products);

  return {
    total_products: products.length,
    total_variants: allVariants.length,
    total_units_in_stock: products.reduce((s, p) => s + p.total_stock, 0),
    total_purchase_value: Math.round(totalPurchaseVal * 100) / 100,
    total_selling_value: Math.round(totalSellingVal * 100) / 100,
    potential_margin: potentialMargin,
    potential_margin_rate: potentialMarginRate,
    low_stock_count: lowStockCount,
    out_of_stock_count: outStockCount,
    total_alerts_count: lowStockCount + outStockCount,
    total_units_sold: totalUnitsSold,
    total_revenue: Math.round(totalRevenue * 100) / 100,
    total_returns: totalReturns,
    type_breakdown: typeBreakdown,
    category_breakdown: categoryBreakdown,
    top_sellers: topSellers,
    sales_trend: Array.from(trendMap.values()),
    urgent_alerts: urgentAlerts,
    recent_movements: movements.slice(0, 12),
  };
}

export function filterProductsLocally(
  products: Product[],
  params?: ProductQueryParams,
): Product[] {
  if (!params) return products;
  const q = (params.search ?? '').trim().toLowerCase();
  const sizeNorm = (params.size ?? '').trim().toUpperCase();
  const colorNorm = (params.color ?? '').trim().toLowerCase();

  return products.filter((p) => {
    if (params.product_type && p.product_type !== params.product_type) return false;
    if (params.category && p.category !== params.category) return false;
    if (params.brand && p.brand !== params.brand) return false;

    let matching = p.variants;
    if (sizeNorm) matching = matching.filter((v) => v.size.toUpperCase() === sizeNorm);
    if (colorNorm) matching = matching.filter((v) => v.color.toLowerCase() === colorNorm);
    if (params.stock_status === 'out_of_stock') {
      matching = matching.filter((v) => v.stock_quantity === 0);
    } else if (params.stock_status === 'low_stock') {
      matching = matching.filter(
        (v) => v.stock_quantity > 0 && v.stock_quantity <= v.min_stock_threshold,
      );
    } else if (params.stock_status === 'alert') {
      matching = matching.filter((v) => v.stock_quantity <= v.min_stock_threshold);
    } else if (params.stock_status === 'in_stock') {
      matching = matching.filter((v) => v.stock_quantity > v.min_stock_threshold);
    }

    if ((sizeNorm || colorNorm || params.stock_status) && matching.length === 0) return false;

    if (q) {
      const prodMatch =
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const varMatch = p.variants.some(
        (v) => v.sku.toLowerCase().includes(q) || v.color.toLowerCase().includes(q),
      );
      if (!prodMatch && !varMatch) return false;
    }

    return true;
  });
}

export interface LiveSyncSnapshot {
  products: Product[];
  movements: StockMovement[];
  orders: Order[];
  dashboard: DashboardData;
  metadata: CatalogMetadata;
  alerts: AlertItem[];
  fromCache: boolean;
  hasPendingWrites: boolean;
}

export function subscribeFirestoreInventory(
  onUpdate: (snapshot: LiveSyncSnapshot) => void,
  onError: (err: Error) => void,
): () => void {
  const db = requireDb();
  let productsReady = false;
  let movementsReady = false;
  let ordersReady = false;
  let prodFromCache = false;
  let movFromCache = false;
  let ordFromCache = false;
  let prodPending = false;
  let movPending = false;
  let ordPending = false;

  const emit = () => {
    if (!productsReady || !movementsReady || !ordersReady) return;
    const products = cachedRawProducts
      .map(hydrateProduct)
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);
    const movements = [...cachedMovements].sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id,
    );
    const orders = [...cachedOrders].sort(
      (a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id,
    );
    onUpdate({
      products,
      movements,
      orders,
      dashboard: computeDashboard(products, movements),
      metadata: computeMetadata(products),
      alerts: computeAlerts(products),
      fromCache: prodFromCache || movFromCache || ordFromCache,
      hasPendingWrites: prodPending || movPending || ordPending,
    });
  };

  const unsubProducts = onSnapshot(
    collection(db, 'products'),
    { includeMetadataChanges: true },
    (snap) => {
      cachedRawProducts = snap.docs.map((d) => d.data() as StoredProduct);
      prodFromCache = snap.metadata.fromCache;
      prodPending = snap.metadata.hasPendingWrites;
      productsReady = true;
      if (!storefrontMirrorChecked && !snap.metadata.fromCache && cachedRawProducts.length > 0) {
        storefrontMirrorChecked = true;
        void ensureStorefrontCatalogSynced(cachedRawProducts).catch(() => {});
      }
      emit();
    },
    (err) => onError(err),
  );

  const unsubMovements = onSnapshot(
    collection(db, 'movements'),
    { includeMetadataChanges: true },
    (snap) => {
      cachedMovements = snap.docs.map((d) => d.data() as StoredMovement);
      movFromCache = snap.metadata.fromCache;
      movPending = snap.metadata.hasPendingWrites;
      movementsReady = true;
      emit();
    },
    (err) => onError(err),
  );

  const unsubOrders = onSnapshot(
    collection(db, 'orders'),
    { includeMetadataChanges: true },
    (snap) => {
      cachedOrders = snap.docs.map((d) => d.data() as StoredOrder);
      ordFromCache = snap.metadata.fromCache;
      ordPending = snap.metadata.hasPendingWrites;
      ordersReady = true;
      emit();
    },
    () => {
      // Gracefully keep orders empty if rules haven't been deployed yet
      ordersReady = true;
      emit();
    },
  );

  const unsubWebOrders = onSnapshot(
    collection(db, 'web_orders'),
    (snap) => {
      snap.docs.forEach((d) => {
        const webOrder = d.data() as StoredWebOrder;
        if (!webOrder.stock_deducted) {
          void ingestPendingWebOrder(webOrder);
        }
      });
    },
    () => {
      // Gracefully ignore if web_orders rules are not yet deployed
    },
  );

  return () => {
    unsubProducts();
    unsubMovements();
    unsubOrders();
    unsubWebOrders();
  };
}

async function ensureRawLoaded(): Promise<StoredProduct[]> {
  if (cachedRawProducts.length > 0) return cachedRawProducts;
  const db = requireDb();
  const snap = await getDocs(collection(db, 'products'));
  cachedRawProducts = snap.docs.map((d) => d.data() as StoredProduct);
  return cachedRawProducts;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossible de lire l'image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Format d'image invalide."));
      img.onload = () => {
        const maxDim = 560;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Compression image indisponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        if (dataUrl.length > 380000) {
          resolve(canvas.toDataURL('image/jpeg', 0.55));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const firestoreApi = {
  async getDashboard(): Promise<DashboardData> {
    const raw = await ensureRawLoaded();
    return computeDashboard(raw.map(hydrateProduct), cachedMovements);
  },

  async getAlerts(): Promise<AlertItem[]> {
    const raw = await ensureRawLoaded();
    return computeAlerts(raw.map(hydrateProduct));
  },

  async getMetadata(): Promise<CatalogMetadata> {
    const raw = await ensureRawLoaded();
    return computeMetadata(raw.map(hydrateProduct));
  },

  async listProducts(params?: ProductQueryParams): Promise<Product[]> {
    const raw = await ensureRawLoaded();
    return filterProductsLocally(raw.map(hydrateProduct), params);
  },

  async getProduct(productId: number): Promise<Product> {
    const raw = await ensureRawLoaded();
    const found = raw.find((p) => p.id === productId);
    if (!found) throw new Error('Article introuvable.');
    return hydrateProduct(found);
  },

  async createProduct(payload: ProductCreatePayload): Promise<Product> {
    const db = requireDb();
    const uid = requireUid();
    const now = new Date().toISOString();
    const productId = generateId();

    const existingSkus = new Set<string>(
      cachedRawProducts.flatMap((p) => (p.variants ?? []).map((v) => v.sku)),
    );

    const variants: StoredVariant[] = payload.variants.map((v, idx) => ({
      id: productId + idx + 1,
      sku: buildUniqueSku(
        payload.product_type,
        payload.brand,
        payload.category,
        v.color,
        v.size,
        existingSkus,
      ),
      size: v.size.trim().toUpperCase(),
      color: v.color.trim(),
      color_hex: v.color_hex ?? null,
      purchase_price: v.purchase_price ?? null,
      selling_price: v.selling_price ?? null,
      stock_quantity: Math.max(0, v.stock_quantity),
      min_stock_threshold: Math.max(0, v.min_stock_threshold),
      created_at: now,
      updated_at: now,
    }));

    const stored: StoredProduct = {
      id: productId,
      name: payload.name.trim(),
      product_type: payload.product_type,
      size_system: payload.size_system,
      brand: payload.brand.trim(),
      category: payload.category.trim(),
      description: payload.description?.trim() || null,
      purchase_price: payload.purchase_price,
      selling_price: payload.selling_price,
      image_url: payload.image_url?.trim() || null,
      is_active: true,
      variants,
      created_at: now,
      updated_at: now,
      updated_by: uid,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'products', String(productId)), stored);
    batch.set(doc(db, 'storefront_products', String(productId)), toPublicStorefrontDoc(stored));

    variants.forEach((v, idx) => {
      if (v.stock_quantity > 0) {
        const movId = generateId() + idx + 1;
        const mov: StoredMovement = {
          id: movId,
          variant_id: v.id,
          sku: v.sku,
          product_id: productId,
          product_name: stored.name,
          product_type: stored.product_type,
          brand: stored.brand,
          size: v.size,
          color: v.color,
          color_hex: v.color_hex,
          movement_type: 'restock',
          quantity_delta: v.stock_quantity,
          previous_stock: 0,
          new_stock: v.stock_quantity,
          unit_price: v.purchase_price ?? stored.purchase_price,
          reference: 'INIT-CATALOGUE',
          note: "Stock initial à la création de l'article",
          created_at: now,
          created_by: uid,
        };
        batch.set(doc(db, 'movements', String(movId)), mov);
      }
    });

    // Note: in offline mode, batch.commit() resolves locally after queueing to IndexedDB
    void batch.commit();
    return hydrateProduct(stored);
  },

  async updateProduct(productId: number, payload: ProductUpdatePayload): Promise<Product> {
    const db = requireDb();
    const uid = requireUid();
    const raw = cachedRawProducts.find((p) => p.id === productId);
    if (!raw) throw new Error('Article introuvable.');

    const updated: StoredProduct = {
      ...raw,
      name: payload.name !== undefined ? payload.name.trim() : raw.name,
      size_system: payload.size_system !== undefined ? payload.size_system : raw.size_system,
      brand: payload.brand !== undefined ? payload.brand.trim() : raw.brand,
      category: payload.category !== undefined ? payload.category.trim() : raw.category,
      description:
        payload.description !== undefined
          ? payload.description?.trim() || null
          : raw.description,
      purchase_price:
        payload.purchase_price !== undefined ? payload.purchase_price : raw.purchase_price,
      selling_price:
        payload.selling_price !== undefined ? payload.selling_price : raw.selling_price,
      image_url:
        payload.image_url !== undefined ? payload.image_url?.trim() || null : raw.image_url,
      is_active: payload.is_active !== undefined ? payload.is_active : raw.is_active,
      updated_at: new Date().toISOString(),
      updated_by: uid,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'products', String(productId)), updated);
    batch.set(doc(db, 'storefront_products', String(productId)), toPublicStorefrontDoc(updated));
    batch.set(doc(db, 'storefront_products', String(productId)), toPublicStorefrontDoc(updated));
    void batch.commit();
    return hydrateProduct(updated);
  },

  async deleteProduct(productId: number): Promise<void> {
    const db = requireDb();
    requireUid();
    void deleteDoc(doc(db, 'products', String(productId)));
    void deleteDoc(doc(db, 'storefront_products', String(productId)));
  },

  async addVariant(productId: number, payload: VariantCreatePayload): Promise<Variant> {
    const db = requireDb();
    const uid = requireUid();
    const raw = cachedRawProducts.find((p) => p.id === productId);
    if (!raw) throw new Error('Article introuvable.');

    const normSize = payload.size.trim().toUpperCase();
    const normColor = payload.color.trim();
    const dup = raw.variants.some(
      (v) => v.size.toUpperCase() === normSize && v.color.toLowerCase() === normColor.toLowerCase(),
    );
    if (dup) {
      throw new Error(`Une variante taille ${normSize} / couleur ${normColor} existe déjà.`);
    }

    const existingSkus = new Set<string>(
      cachedRawProducts.flatMap((p) => (p.variants ?? []).map((v) => v.sku)),
    );
    const now = new Date().toISOString();
    const newVar: StoredVariant = {
      id: generateId(),
      sku: buildUniqueSku(raw.product_type, raw.brand, raw.category, normColor, normSize, existingSkus),
      size: normSize,
      color: normColor,
      color_hex: payload.color_hex ?? null,
      purchase_price: payload.purchase_price ?? null,
      selling_price: payload.selling_price ?? null,
      stock_quantity: Math.max(0, payload.stock_quantity),
      min_stock_threshold: Math.max(0, payload.min_stock_threshold),
      created_at: now,
      updated_at: now,
    };

    const updated: StoredProduct = {
      ...raw,
      variants: [...raw.variants, newVar],
      updated_at: now,
      updated_by: uid,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'products', String(productId)), updated);
    batch.set(doc(db, 'storefront_products', String(productId)), toPublicStorefrontDoc(updated));
    if (newVar.stock_quantity > 0) {
      const movId = generateId() + 1;
      const mov: StoredMovement = {
        id: movId,
        variant_id: newVar.id,
        sku: newVar.sku,
        product_id: raw.id,
        product_name: raw.name,
        product_type: raw.product_type,
        brand: raw.brand,
        size: newVar.size,
        color: newVar.color,
        color_hex: newVar.color_hex,
        movement_type: 'restock',
        quantity_delta: newVar.stock_quantity,
        previous_stock: 0,
        new_stock: newVar.stock_quantity,
        unit_price: newVar.purchase_price ?? raw.purchase_price,
        reference: 'INIT-VARIANTE',
        note: "Stock initial à l'ajout de la variante",
        created_at: now,
        created_by: uid,
      };
      batch.set(doc(db, 'movements', String(movId)), mov);
    }
    void batch.commit();

    const hydrated = hydrateProduct(updated);
    return hydrated.variants.find((v) => v.id === newVar.id)!;
  },

  async updateVariant(variantId: number, payload: VariantUpdatePayload): Promise<Variant> {
    const db = requireDb();
    const uid = requireUid();
    const raw = cachedRawProducts.find((p) => p.variants.some((v) => v.id === variantId));
    if (!raw) throw new Error('Variante introuvable.');

    const now = new Date().toISOString();
    const nextVariants = raw.variants.map((v) => {
      if (v.id !== variantId) return v;
      return {
        ...v,
        size: payload.size !== undefined ? payload.size.trim().toUpperCase() : v.size,
        color: payload.color !== undefined ? payload.color.trim() : v.color,
        color_hex: payload.color_hex !== undefined ? payload.color_hex : v.color_hex,
        min_stock_threshold:
          payload.min_stock_threshold !== undefined
            ? payload.min_stock_threshold
            : v.min_stock_threshold,
        purchase_price:
          payload.purchase_price !== undefined ? payload.purchase_price : v.purchase_price,
        selling_price:
          payload.selling_price !== undefined ? payload.selling_price : v.selling_price,
        updated_at: now,
      };
    });

    const updated: StoredProduct = {
      ...raw,
      variants: nextVariants,
      updated_at: now,
      updated_by: uid,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'products', String(raw.id)), updated);
    batch.set(doc(db, 'storefront_products', String(raw.id)), toPublicStorefrontDoc(updated));
    void batch.commit();

    const hydrated = hydrateProduct(updated);
    return hydrated.variants.find((v) => v.id === variantId)!;
  },

  async deleteVariant(variantId: number): Promise<void> {
    const db = requireDb();
    const uid = requireUid();
    const raw = cachedRawProducts.find((p) => p.variants.some((v) => v.id === variantId));
    if (!raw) throw new Error('Variante introuvable.');
    if (raw.variants.length <= 1) {
      throw new Error(
        "Impossible de supprimer la dernière variante d'un article. Supprimez l'article entier si nécessaire.",
      );
    }

    const updated: StoredProduct = {
      ...raw,
      variants: raw.variants.filter((v) => v.id !== variantId),
      updated_at: new Date().toISOString(),
      updated_by: uid,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'products', String(raw.id)), updated);
    batch.set(doc(db, 'storefront_products', String(raw.id)), toPublicStorefrontDoc(updated));
    void batch.commit();
  },

  async uploadImage(file: File): Promise<{ image_url: string; filename: string }> {
    const dataUrl = await compressImageToDataUrl(file);
    return { image_url: dataUrl, filename: file.name };
  },

  async listMovements(params?: {
    movement_type?: MovementType | '';
    product_id?: number;
    variant_id?: number;
    search?: string;
    limit?: number;
  }): Promise<StockMovement[]> {
    const q = (params?.search ?? '').trim().toLowerCase();
    return cachedMovements
      .filter((m) => {
        if (params?.movement_type && m.movement_type !== params.movement_type) return false;
        if (params?.product_id && m.product_id !== params.product_id) return false;
        if (params?.variant_id && m.variant_id !== params.variant_id) return false;
        if (q) {
          const hit =
            m.sku.toLowerCase().includes(q) ||
            m.product_name.toLowerCase().includes(q) ||
            m.brand.toLowerCase().includes(q) ||
            (m.reference ?? '').toLowerCase().includes(q) ||
            (m.note ?? '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        return true;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
      .slice(0, params?.limit ?? 150);
  },

  async createMovement(payload: StockMovementCreatePayload): Promise<StockMovement> {
    const db = requireDb();
    const uid = requireUid();
    const raw = cachedRawProducts.find((p) => p.variants.some((v) => v.id === payload.variant_id));
    if (!raw) throw new Error('Variante (SKU) introuvable.');
    const variant = raw.variants.find((v) => v.id === payload.variant_id)!;

    const prevStock = variant.stock_quantity;
    let delta = 0;
    let newStock = prevStock;
    let unitPrice: number = variant.selling_price ?? raw.selling_price;

    if (payload.movement_type === 'restock') {
      delta = Math.max(1, payload.quantity ?? 0);
      newStock = prevStock + delta;
      unitPrice = variant.purchase_price ?? raw.purchase_price;
    } else if (payload.movement_type === 'sale') {
      const qty = Math.max(1, payload.quantity ?? 0);
      if (qty > prevStock) {
        throw new Error(`Stock insuffisant pour ${variant.sku} (disponible : ${prevStock}).`);
      }
      delta = -qty;
      newStock = prevStock + delta;
      unitPrice = variant.selling_price ?? raw.selling_price;
    } else if (payload.movement_type === 'return') {
      delta = Math.max(1, payload.quantity ?? 0);
      newStock = prevStock + delta;
      unitPrice = variant.selling_price ?? raw.selling_price;
    } else {
      if (payload.target_stock != null) {
        newStock = payload.target_stock;
        delta = newStock - prevStock;
        if (delta === 0) throw new Error(`Le stock est déjà exactement à ${prevStock}.`);
      } else {
        delta = payload.quantity ?? 0;
        if (delta === 0) throw new Error("L'écart d'ajustement doit être non nul.");
        newStock = prevStock + delta;
      }
      if (newStock < 0) throw new Error('Le stock ne peut pas devenir négatif.');
      unitPrice = variant.purchase_price ?? raw.purchase_price;
    }

    const now = new Date().toISOString();
    const updatedProduct: StoredProduct = {
      ...raw,
      variants: raw.variants.map((v) =>
        v.id === variant.id ? { ...v, stock_quantity: newStock, updated_at: now } : v,
      ),
      updated_at: now,
      updated_by: uid,
    };

    const movId = generateId();
    const movement: StoredMovement = {
      id: movId,
      variant_id: variant.id,
      sku: variant.sku,
      product_id: raw.id,
      product_name: raw.name,
      product_type: raw.product_type,
      brand: raw.brand,
      size: variant.size,
      color: variant.color,
      color_hex: variant.color_hex,
      movement_type: payload.movement_type,
      quantity_delta: delta,
      previous_stock: prevStock,
      new_stock: newStock,
      unit_price: unitPrice,
      reference: payload.reference?.trim() || null,
      note: payload.note?.trim() || null,
      created_at: now,
      created_by: uid,
    };

    const batch = writeBatch(db);
    batch.set(doc(db, 'products', String(raw.id)), updatedProduct);
    batch.set(doc(db, 'storefront_products', String(raw.id)), toPublicStorefrontDoc(updatedProduct));
    batch.set(doc(db, 'movements', String(movId)), movement);
    void batch.commit();

    return movement;
  },

  async listOrders(params?: OrderQueryParams): Promise<Order[]> {
    const q = (params?.search ?? '').trim().toLowerCase();
    return cachedOrders
      .filter((o) => {
        if (params?.order_status && o.order_status !== params.order_status) return false;
        if (params?.payment_status && o.payment_status !== params.payment_status) return false;
        if (q) {
          return (
            o.order_number.toLowerCase().includes(q) ||
            o.customer_name.toLowerCase().includes(q) ||
            o.customer_phone.toLowerCase().includes(q) ||
            o.payment_reference.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)
      .slice(0, params?.limit ?? 100);
  },

  async listOrdersByPhone(phone: string): Promise<Order[]> {
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 6) {
      throw new Error('Veuillez saisir au moins 6 chiffres du numéro de téléphone.');
    }
    const tail = digits.slice(-8);
    const pool: Order[] = [...cachedOrders, ...readGuestOrders()];
    const seen = new Set<string>();
    return pool.filter((o) => {
      if (seen.has(o.order_number)) return false;
      seen.add(o.order_number);
      return o.customer_phone.replace(/\D/g, '').includes(tail);
    });
  },

  async getStoreSettings(): Promise<StoreSettings> {
    return cachedSettings;
  },

  async updateStoreSettings(payload: Partial<StoreSettings>): Promise<StoreSettings> {
    const db = requireDb();
    const uid = requireUid();
    const next: StoreSettings = {
      ...cachedSettings,
      ...payload,
      free_shipping_threshold: 0,
    };
    cachedSettings = next;
    const batch = writeBatch(db);
    batch.set(doc(db, 'store_settings', 'main'), {
      ...next,
      updated_at: new Date().toISOString(),
      updated_by: uid,
    });
    void batch.commit();
    return next;
  },

  async listPromos(activeOnly = false): Promise<PromoCode[]> {
    return activeOnly ? cachedPromos.filter((p) => p.is_active) : [...cachedPromos];
  },

  async createPromo(payload: PromoCodeCreatePayload): Promise<PromoCode> {
    const db = requireDb();
    const uid = requireUid();
    const code = payload.code.trim().toUpperCase();
    if (cachedPromos.some((p) => p.code.toUpperCase() === code)) {
      throw new Error(`Le code promo « ${code} » existe déjà.`);
    }
    const promo: PromoCode = {
      id: generateId(),
      code,
      description: payload.description.trim(),
      promo_type: payload.promo_type,
      value: payload.value,
      min_order_amount: payload.min_order_amount,
      max_uses: payload.max_uses ?? null,
      uses_count: 0,
      is_active: true,
      created_at: new Date().toISOString(),
    };
    cachedPromos = [promo, ...cachedPromos];
    const batch = writeBatch(db);
    batch.set(doc(db, 'promo_codes', String(promo.id)), { ...promo, updated_by: uid });
    void batch.commit();
    return promo;
  },

  async togglePromo(promoId: number, isActive: boolean): Promise<PromoCode> {
    const db = requireDb();
    const uid = requireUid();
    const found = cachedPromos.find((p) => p.id === promoId);
    if (!found) throw new Error('Code promo introuvable.');
    const updated = { ...found, is_active: isActive };
    cachedPromos = cachedPromos.map((p) => (p.id === promoId ? updated : p));
    const batch = writeBatch(db);
    batch.set(doc(db, 'promo_codes', String(promoId)), { ...updated, updated_by: uid });
    void batch.commit();
    return updated;
  },

  async deletePromo(promoId: number): Promise<void> {
    const db = requireDb();
    requireUid();
    cachedPromos = cachedPromos.filter((p) => p.id !== promoId);
    void deleteDoc(doc(db, 'promo_codes', String(promoId)));
  },

  async validatePromo(code: string, subtotal: number): Promise<PromoValidation> {
    const clean = code.trim().toUpperCase();
    const promo = cachedPromos.find((p) => p.code.toUpperCase() === clean && p.is_active);
    if (!promo) throw new Error(`Code promo « ${clean} » invalide ou expiré.`);
    if (subtotal < promo.min_order_amount) {
      throw new Error(`Minimum d'achat de ${promo.min_order_amount} FCFA requis pour « ${clean} ».`);
    }
    if (promo.promo_type === 'percent') {
      return {
        valid: true,
        code: promo.code,
        description: promo.description,
        promo_type: promo.promo_type,
        discount_amount: Math.min(subtotal, Math.round((subtotal * promo.value) / 100)),
        free_shipping: false,
      };
    }
    if (promo.promo_type === 'fixed') {
      return {
        valid: true,
        code: promo.code,
        description: promo.description,
        promo_type: promo.promo_type,
        discount_amount: Math.min(subtotal, promo.value),
        free_shipping: false,
      };
    }
    return {
      valid: true,
      code: promo.code,
      description: promo.description,
      promo_type: promo.promo_type,
      discount_amount: 0,
      free_shipping: true,
    };
  },

  async getPaymentGatewayStatus(): Promise<PaymentGatewayStatus> {
    return {
      mode: 'sandbox',
      cinetpay_configured: false,
      stripe_configured: false,
      active_provider: 'sandbox',
      supported_methods: ['cash_on_delivery', 'wave', 'orange_money', 'mtn_momo'],
    };
  },

  async lookupOrder(orderNumber: string): Promise<Order> {
    const clean = orderNumber.trim().toUpperCase();
    const pool: Order[] = [...cachedOrders, ...readGuestOrders()];
    const found = pool.find(
      (o) =>
        o.order_number.toUpperCase() === clean ||
        o.receipt_code.toUpperCase() === clean ||
        o.payment_reference.toUpperCase() === clean,
    );
    if (!found) {
      throw new Error(`Aucune commande trouvée pour la référence « ${orderNumber} ».`);
    }
    return found;
  },

  async createOrder(payload: OrderCreatePayload): Promise<Order> {
    const uid = firebaseAuth?.currentUser?.uid ?? null;
    const isAuthed = Boolean(uid && firestoreDb);

    const qtyByVariant = new Map<number, number>();
    for (const item of payload.items) {
      qtyByVariant.set(item.variant_id, (qtyByVariant.get(item.variant_id) ?? 0) + item.quantity);
    }

    const now = new Date().toISOString();
    const year = new Date().getFullYear();
    const orderId = generateId();
    const existingCount = cachedOrders.length + readGuestOrders().length;
    const orderNumber = `EST-${year}-${String(existingCount + 1).padStart(4, '0')}`;
    const receiptCode = `RC-${orderNumber}`;
    const prefixes: Record<PaymentMethod, string> = {
      wave: 'WV',
      orange_money: 'OM',
      mtn_momo: 'MM',
      card: 'CB',
      cash_on_delivery: 'COD',
    };
    const randomTag = Math.random().toString(16).slice(2, 6).toUpperCase().padEnd(4, '0');
    const paymentRef = `${prefixes[payload.payment_method]}-${now.slice(0, 10).replace(/-/g, '')}-${randomTag}`;

    // Build items from authenticated raw products OR public storefront catalog (for guest checkout on Firebase Hosting)
    const items: OrderItem[] = [];
    let subtotal = 0;
    const modifiedProducts = new Map<number, StoredProduct>();
    const newMovements: StoredMovement[] = [];

    if (isAuthed) {
      const rawList = await ensureRawLoaded();
      let idx = 0;
      for (const [vid, qty] of qtyByVariant.entries()) {
        const prod = rawList.find((p) => p.variants.some((v) => v.id === vid));
        if (!prod) throw new Error(`Variante #${vid} introuvable.`);
        const workingProd = modifiedProducts.get(prod.id) ?? {
          ...prod,
          variants: prod.variants.map((v) => ({ ...v })),
        };
        const variant = workingProd.variants.find((v) => v.id === vid)!;
        if (variant.stock_quantity < qty) {
          throw new Error(
            `Stock insuffisant pour ${prod.name} (${variant.size}/${variant.color}) : ${variant.stock_quantity} disponible(s).`,
          );
        }

        const unitPrice = variant.selling_price ?? prod.selling_price;
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;

        const prevStock = variant.stock_quantity;
        variant.stock_quantity = prevStock - qty;
        variant.updated_at = now;
        workingProd.updated_at = now;
        workingProd.updated_by = uid!;
        modifiedProducts.set(prod.id, workingProd);

        items.push({
          id: orderId + idx + 1,
          variant_id: variant.id,
          product_id: prod.id,
          product_name: prod.name,
          brand: prod.brand,
          product_type: prod.product_type,
          sku: variant.sku,
          size: variant.size,
          color: variant.color,
          color_hex: variant.color_hex,
          image_url: prod.image_url,
          quantity: qty,
          unit_price: unitPrice,
          line_total: lineTotal,
        });

        newMovements.push({
          id: generateId() + idx + 1,
          variant_id: variant.id,
          sku: variant.sku,
          product_id: prod.id,
          product_name: prod.name,
          product_type: prod.product_type,
          brand: prod.brand,
          size: variant.size,
          color: variant.color,
          color_hex: variant.color_hex,
          movement_type: 'sale',
          quantity_delta: -qty,
          previous_stock: prevStock,
          new_stock: variant.stock_quantity,
          unit_price: unitPrice,
          reference: orderNumber,
          note: `Commande boutique EstouKids — ${payload.customer_name.trim()}`,
          created_at: now,
          created_by: uid!,
        });
        idx++;
      }
    } else {
      let idx = 0;
      for (const [vid, qty] of qtyByVariant.entries()) {
        const prod = cachedPublicProducts.find((p) => p.variants.some((v) => v.id === vid));
        if (!prod) throw new Error(`Variante #${vid} introuvable.`);
        const variant = prod.variants.find((v) => v.id === vid)!;
        const unitPrice = variant.selling_price;
        const lineTotal = unitPrice * qty;
        subtotal += lineTotal;
        items.push({
          id: orderId + idx + 1,
          variant_id: variant.id,
          product_id: prod.id,
          product_name: prod.name,
          brand: prod.brand,
          product_type: prod.product_type,
          sku: variant.sku,
          size: variant.size,
          color: variant.color,
          color_hex: variant.color_hex,
          image_url: prod.image_url,
          quantity: qty,
          unit_price: unitPrice,
          line_total: lineTotal,
        });
        idx++;
      }
    }

    const promoCodeApplied: string | null = null;
    const discountAmount = 0;

    const zone =
      DELIVERY_ZONES.find((z) => z.code === payload.delivery_zone) ?? DELIVERY_ZONES[1];
    const shippingFee =
      payload.delivery_method === 'pickup' ? 0 : (zone?.fee ?? STANDARD_SHIPPING_FEE_FCFA);

    const isPaid = payload.payment_method !== 'cash_on_delivery';
    const digits = (payload.payment_phone || payload.customer_phone || '').replace(/\D/g, '');
    const maskedAccount =
      payload.payment_method === 'card'
        ? `•••• •••• •••• ${(payload.card_last4 || '4242').slice(-4)}`
        : payload.payment_method === 'cash_on_delivery'
          ? 'Espèces / Mobile Money au livreur'
          : digits.length >= 4
            ? `••• •• ${digits.slice(-4, -2)} ${digits.slice(-2)}`
            : payload.customer_phone;

    const totalAmount = Math.max(0, subtotal - discountAmount) + shippingFee;

    const baseOrder: Order = {
      id: orderId,
      order_number: orderNumber,
      receipt_code: receiptCode,
      customer_name: payload.customer_name.trim(),
      customer_phone: payload.customer_phone.trim(),
      customer_email: payload.customer_email?.trim() || null,
      delivery_method: payload.delivery_method,
      delivery_zone: payload.delivery_method === 'delivery' ? (payload.delivery_zone ?? 'abidjan_periph') : null,
      shipping_address: payload.shipping_address?.trim() || null,
      shipping_city: payload.shipping_city?.trim() || null,
      notes: payload.notes?.trim() || null,
      promo_code: promoCodeApplied,
      discount_amount: discountAmount,
      payment_method: payload.payment_method,
      payment_status: isPaid ? 'paid' : 'pending_cod',
      payment_reference: paymentRef,
      payment_account_masked: maskedAccount,
      order_status: 'confirmed',
      currency: 'FCFA',
      subtotal,
      shipping_fee: shippingFee,
      total_amount: totalAmount,
      items_count: items.reduce((s, i) => s + i.quantity, 0),
      items,
      paid_at: isPaid ? now : null,
      created_at: now,
      updated_at: now,
    };

    saveGuestOrder(baseOrder);

    if (isAuthed && firestoreDb && uid) {
      const storedOrder: StoredOrder = {
        ...baseOrder,
        created_by: uid,
        updated_by: uid,
      };
      const batch = writeBatch(firestoreDb);
      batch.set(doc(firestoreDb, 'orders', String(orderId)), storedOrder);
      for (const [pid, updatedProd] of modifiedProducts.entries()) {
        batch.set(doc(firestoreDb, 'products', String(pid)), updatedProd);
        batch.set(doc(firestoreDb, 'storefront_products', String(pid)), toPublicStorefrontDoc(updatedProd));
      }
      for (const mov of newMovements) {
        batch.set(doc(firestoreDb, 'movements', String(mov.id)), mov);
      }
      void batch.commit();
    }

    return baseOrder;
  },

  async updateOrderStatus(orderId: number, payload: OrderStatusUpdatePayload): Promise<Order> {
    const db = requireDb();
    const uid = requireUid();
    const existing = cachedOrders.find((o) => o.id === orderId);
    if (!existing) throw new Error('Commande introuvable.');
    if (existing.order_status === 'cancelled' && payload.order_status && payload.order_status !== 'cancelled') {
      throw new Error('Une commande annulée ne peut pas être réactivée.');
    }

    const now = new Date().toISOString();
    const nextOrderStatus = payload.order_status ?? existing.order_status;
    let nextPaymentStatus = payload.payment_status ?? existing.payment_status;
    let nextPaidAt = existing.paid_at;
    if (nextPaymentStatus === 'paid' && !nextPaidAt) {
      nextPaidAt = now;
    }

    const batch = writeBatch(db);
    if (existing.order_status !== 'cancelled' && nextOrderStatus === 'cancelled') {
      if (nextPaymentStatus === 'paid') nextPaymentStatus = 'refunded';
      const modifiedProducts = new Map<number, StoredProduct>();
      existing.items.forEach((item, idx) => {
        if (!item.variant_id) return;
        const prod = cachedRawProducts.find((p) => p.variants.some((v) => v.id === item.variant_id));
        if (!prod) return;
        const working = modifiedProducts.get(prod.id) ?? {
          ...prod,
          variants: prod.variants.map((v) => ({ ...v })),
        };
        const variant = working.variants.find((v) => v.id === item.variant_id)!;
        const prev = variant.stock_quantity;
        variant.stock_quantity = prev + item.quantity;
        variant.updated_at = now;
        working.updated_at = now;
        working.updated_by = uid;
        modifiedProducts.set(prod.id, working);

        const mov: StoredMovement = {
          id: generateId() + idx + 1,
          variant_id: variant.id,
          sku: variant.sku,
          product_id: prod.id,
          product_name: prod.name,
          product_type: prod.product_type,
          brand: prod.brand,
          size: variant.size,
          color: variant.color,
          color_hex: variant.color_hex,
          movement_type: 'return',
          quantity_delta: item.quantity,
          previous_stock: prev,
          new_stock: variant.stock_quantity,
          unit_price: item.unit_price,
          reference: existing.order_number,
          note: `Réintégration stock suite à l'annulation de ${existing.order_number}`,
          created_at: now,
          created_by: uid,
        };
        batch.set(doc(db, 'movements', String(mov.id)), mov);
      });
      for (const [pid, updatedProd] of modifiedProducts.entries()) {
        batch.set(doc(db, 'products', String(pid)), updatedProd);
        batch.set(doc(db, 'storefront_products', String(pid)), toPublicStorefrontDoc(updatedProd));
      }
    }

    const updatedOrder: StoredOrder = {
      ...existing,
      order_status: nextOrderStatus,
      payment_status: nextPaymentStatus,
      paid_at: nextPaidAt,
      updated_at: now,
      updated_by: uid,
    };
    batch.set(doc(db, 'orders', String(orderId)), updatedOrder);
    await batch.commit();

    // Sync public zero-PII order_tracking mirror so the customer sees live status updates
    try {
      const trackRef = doc(db, 'order_tracking', existing.order_number);
      const trackSnap = await getDoc(trackRef);
      if (trackSnap.exists()) {
        await updateDoc(trackRef, {
          order_status: nextOrderStatus,
          payment_status: nextPaymentStatus,
          updated_at: now,
        });
      } else if (/^EST-\d{4}-[A-Z0-9]{4,10}$/.test(existing.order_number)) {
        await setDoc(trackRef, {
          order_number: existing.order_number,
          receipt_code: existing.receipt_code,
          order_status: nextOrderStatus,
          payment_status: nextPaymentStatus,
          payment_method: existing.payment_method,
          delivery_method: existing.delivery_method,
          shipping_city: existing.shipping_city ?? null,
          items_count: existing.items_count,
          subtotal: existing.subtotal,
          discount_amount: existing.discount_amount ?? 0,
          shipping_fee: existing.shipping_fee,
          total_amount: existing.total_amount,
          currency: 'FCFA',
          items_summary: existing.items.slice(0, 30).map((item) => ({
            product_name: item.product_name,
            size: item.size,
            color: item.color,
            quantity: item.quantity,
            line_total: item.line_total,
          })),
          created_at: existing.created_at,
          updated_at: now,
        });
      }
    } catch {
      // non-blocking tracking mirror sync
    }

    return updatedOrder;
  },

  async syncStorefrontCatalog(): Promise<number> {
    const raw = await ensureRawLoaded();
    return ensureStorefrontCatalogSynced(raw);
  },

  async downloadReceiptPdf(order: Order): Promise<void> {
    await downloadClientReceiptPdf(order);
  },

  async downloadExport(format: 'csv' | 'excel'): Promise<void> {
    const products = cachedRawProducts.map(hydrateProduct);
    if (format === 'csv') {
      exportClientCSV(products);
    } else {
      const dashboard = computeDashboard(products, cachedMovements);
      const alerts = computeAlerts(products);
      exportClientExcel(dashboard, products, alerts, cachedMovements);
    }
  },
};
