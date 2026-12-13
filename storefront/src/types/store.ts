export type ProductType = 'clothing' | 'shoes';
export type SizeSystem = 'european' | 'age';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type PaymentMethod =
  | 'cash_on_delivery'
  | 'wave'
  | 'orange_money'
  | 'mtn_momo'
  | 'card';

export type PaymentStatus = 'paid' | 'pending_cod' | 'refunded';

export type OrderStatus =
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type DeliveryMethod = 'delivery' | 'pickup';
export type PromoType = 'percent' | 'fixed' | 'free_shipping';

export const AGE_SIZES_ORDER = [
  '0-3M', '3-6M', '6-9M', '9-12M', '12-18M', '18-24M',
  '2A', '3A', '4A', '5A', '6A', '8A', '10A', '12A', '14A', '16A',
] as const;

export const EU_SHOE_SIZES_ORDER = [
  '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
  '31', '32', '33', '34', '35', '36', '37', '38', '39', '40',
] as const;

export interface DeliveryZone {
  code: string;
  label: string;
  communes: string;
  fee: number;
  eta: string;
}

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    code: 'abidjan_centre',
    label: 'Abidjan Centre',
    communes: 'Cocody, Plateau, Marcory, Treichville',
    fee: 1500,
    eta: 'Livraison à domicile',
  },
  {
    code: 'abidjan_periph',
    label: 'Abidjan Périphérie',
    communes: 'Yopougon, Abobo, Koumassi, Port-Bouët, Adjamé',
    fee: 2000,
    eta: 'Livraison à domicile',
  },
  {
    code: 'grand_abidjan',
    label: 'Grand Abidjan',
    communes: 'Bingerville, Grand-Bassam, Anyama, Songon',
    fee: 3000,
    eta: 'Livraison à domicile',
  },
  {
    code: 'interieur',
    label: "Intérieur de la Côte d'Ivoire",
    communes: 'Yamoussoukro, Bouaké, San-Pédro, Daloa, Korhogo',
    fee: 4000,
    eta: 'Expédition interurbaine',
  },
];

export interface StoreVariant {
  id: number;
  product_id: number;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  selling_price: number;
  stock_quantity: number;
  min_stock_threshold: number;
  stock_status: StockStatus;
}

export interface StoreProduct {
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
  total_stock: number;
  colors: string[];
  sizes: string[];
  variants: StoreVariant[];
  created_at: string;
  updated_at: string;
}

export interface StoreSettings {
  store_name: string;
  tagline: string;
  announcement_bar: string;
  whatsapp_phone: string;
  contact_email: string;
  store_address: string;
  instagram_handle: string;
  free_shipping_threshold: number;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  store_name: 'EstouKids',
  tagline: 'Mode Enfants & Chaussures (0-3M à 14 ans · EU 20–38)',
  announcement_bar:
    "Livraison à Abidjan et partout en Côte d'Ivoire · Paiement à la livraison, Wave, Orange Money & MTN MoMo",
  whatsapp_phone: '+225 07 69 54 33 92',
  contact_email: 'contact@estoukids.shop',
  store_address: "Boutique 100% en ligne — Livraison Abidjan & Côte d'Ivoire",
  instagram_handle: '@estoukids.shop',
  free_shipping_threshold: 0,
};

export interface PromoCode {
  id: number;
  code: string;
  description: string;
  promo_type: PromoType;
  value: number;
  min_order_amount: number;
  max_uses: number | null;
  uses_count: number;
  is_active: boolean;
  created_at: string;
}

export interface PromoValidation {
  valid: boolean;
  code: string;
  description: string;
  promo_type: PromoType;
  discount_amount: number;
  free_shipping: boolean;
}

export interface CartItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  brand: string;
  product_type: ProductType;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  image_url: string | null;
  unit_price: number;
  quantity: number;
  max_stock: number;
}

export interface OrderItem {
  id: number;
  variant_id: number | null;
  product_id: number;
  product_name: string;
  brand: string;
  product_type: ProductType;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  image_url: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface Order {
  id: number;
  order_number: string;
  receipt_code: string;
  customer_name: string;
  customer_phone: string;
  customer_email: string | null;
  delivery_method: DeliveryMethod;
  delivery_zone: string | null;
  shipping_address: string | null;
  shipping_city: string | null;
  notes: string | null;
  promo_code: string | null;
  discount_amount: number;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string;
  payment_account_masked: string | null;
  order_status: OrderStatus;
  currency: string;
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  items_count: number;
  items: OrderItem[];
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderTrackingSummaryItem {
  product_name: string;
  size: string;
  color: string;
  quantity: number;
  line_total: number;
}

export interface OrderTrackingRecord {
  order_number: string;
  receipt_code: string;
  order_status: OrderStatus;
  payment_status: PaymentStatus;
  payment_method: PaymentMethod;
  delivery_method: DeliveryMethod;
  shipping_city: string | null;
  items_count: number;
  subtotal: number;
  discount_amount: number;
  shipping_fee: number;
  total_amount: number;
  currency: string;
  items_summary: OrderTrackingSummaryItem[];
  created_at: string;
  updated_at: string;
}

export interface StockHold {
  order_id: number;
  order_number: string;
  product_id: number;
  variant_id: number;
  quantity: number;
  applied: boolean;
  created_at: string;
}
