export type ProductType = 'clothing' | 'shoes';
export type SizeSystem = 'european' | 'age';
export type MovementType = 'restock' | 'sale' | 'return' | 'adjustment';
export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export const CLOTHING_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'] as const;
export const SHOE_SIZES = [
  '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
  '31', '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46',
] as const;
export const AGE_CLOTHING_SIZES = [
  '0-3M', '3-6M', '6-9M', '9-12M', '12-18M', '18-24M',
  '2A', '3A', '4A', '5A', '6A', '8A', '10A', '12A', '14A', '16A',
] as const;
export const AGE_SHOE_SIZES = [
  '0-3M', '3-6M', '6-12M', '12-18M', '18-24M',
  '2A', '3A', '4A', '5A', '6A', '8A', '10A', '12A', '14A',
] as const;

export const CLOTHING_CATEGORIES = [
  'Vestes & Manteaux',
  'T-Shirts & Tops',
  'Pulls & Maille',
  'Chemises & Surchemises',
  'Pantalons & Jeans',
  'Robes & Jupes',
  'Sweats & Hoodies',
] as const;

export const SHOE_CATEGORIES = [
  'Sneakers',
  'Boots & Bottines',
  'Mocassins & Derbies',
  'Running & Trail',
  'Sandales & Mules',
] as const;

export const COLOR_PRESETS: Array<{ name: string; hex: string }> = [
  { name: 'Noir', hex: '#18181B' },
  { name: 'Blanc Cassé', hex: '#F5F4F0' },
  { name: 'Écru', hex: '#EFE9DC' },
  { name: 'Bleu Marine', hex: '#1E293B' },
  { name: 'Camel', hex: '#C19A6B' },
  { name: 'Tabac', hex: '#7C4D2B' },
  { name: 'Kaki Olive', hex: '#556046' },
  { name: 'Bordeaux', hex: '#6D1D2A' },
  { name: 'Gris Chiné', hex: '#9CA3AF' },
  { name: 'Indigo Brut', hex: '#22334D' },
  { name: 'Émeraude', hex: '#1E5B4C' },
  { name: 'Sable', hex: '#D6C7B2' },
];

export interface Variant {
  id: number;
  product_id: number;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  purchase_price: number;
  selling_price: number;
  stock_quantity: number;
  min_stock_threshold: number;
  stock_status: StockStatus;
  stock_purchase_value: number;
  stock_selling_value: number;
  potential_margin: number;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: number;
  name: string;
  product_type: ProductType;
  size_system: SizeSystem;
  brand: string;
  category: string;
  description: string | null;
  purchase_price: number;
  selling_price: number;
  unit_margin: number;
  margin_rate: number;
  image_url: string | null;
  is_active: boolean;
  total_stock: number;
  low_stock_variants: number;
  out_of_stock_variants: number;
  total_purchase_value: number;
  total_selling_value: number;
  colors: string[];
  sizes: string[];
  variants: Variant[];
  created_at: string;
  updated_at: string;
}

export interface VariantCreatePayload {
  size: string;
  color: string;
  color_hex?: string | null;
  stock_quantity: number;
  min_stock_threshold: number;
  purchase_price?: number | null;
  selling_price?: number | null;
}

export interface ProductCreatePayload {
  name: string;
  product_type: ProductType;
  size_system: SizeSystem;
  brand: string;
  category: string;
  description?: string | null;
  purchase_price: number;
  selling_price: number;
  image_url?: string | null;
  variants: VariantCreatePayload[];
}

export interface ProductUpdatePayload {
  name?: string;
  size_system?: SizeSystem;
  brand?: string;
  category?: string;
  description?: string | null;
  purchase_price?: number;
  selling_price?: number;
  image_url?: string | null;
  is_active?: boolean;
}

export interface VariantUpdatePayload {
  size?: string;
  color?: string;
  color_hex?: string | null;
  min_stock_threshold?: number;
  purchase_price?: number | null;
  selling_price?: number | null;
}

export interface StockMovement {
  id: number;
  variant_id: number;
  sku: string;
  product_id: number;
  product_name: string;
  product_type: ProductType;
  brand: string;
  size: string;
  color: string;
  color_hex: string | null;
  movement_type: MovementType;
  quantity_delta: number;
  previous_stock: number;
  new_stock: number;
  unit_price: number | null;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export interface StockMovementCreatePayload {
  variant_id: number;
  movement_type: MovementType;
  quantity?: number | null;
  target_stock?: number | null;
  reference?: string | null;
  note?: string | null;
}

export interface AlertItem {
  variant_id: number;
  product_id: number;
  product_name: string;
  product_type: ProductType;
  brand: string;
  category: string;
  image_url: string | null;
  sku: string;
  size: string;
  color: string;
  color_hex: string | null;
  stock_quantity: number;
  min_stock_threshold: number;
  deficit: number;
  stock_status: StockStatus;
  purchase_price: number;
  selling_price: number;
  suggested_restock_qty: number;
  estimated_restock_cost: number;
}

export interface TopSeller {
  product_id: number;
  product_name: string;
  product_type: ProductType;
  brand: string;
  category: string;
  image_url: string | null;
  units_sold: number;
  units_returned: number;
  net_units_sold: number;
  revenue: number;
  estimated_profit: number;
  current_stock: number;
}

export interface CategoryBreakdown {
  category: string;
  product_type: ProductType;
  product_count: number;
  total_units: number;
  purchase_value: number;
  selling_value: number;
  potential_margin: number;
}

export interface TypeSummary {
  product_type: ProductType;
  label: string;
  product_count: number;
  variant_count: number;
  total_units: number;
  purchase_value: number;
  selling_value: number;
  alert_count: number;
}

export interface DailySalesPoint {
  date: string;
  units_sold: number;
  revenue: number;
  restocked_units: number;
}

export interface DashboardData {
  total_products: number;
  total_variants: number;
  total_units_in_stock: number;
  total_purchase_value: number;
  total_selling_value: number;
  potential_margin: number;
  potential_margin_rate: number;
  low_stock_count: number;
  out_of_stock_count: number;
  total_alerts_count: number;
  total_units_sold: number;
  total_revenue: number;
  total_returns: number;
  type_breakdown: TypeSummary[];
  category_breakdown: CategoryBreakdown[];
  top_sellers: TopSeller[];
  sales_trend: DailySalesPoint[];
  urgent_alerts: AlertItem[];
  recent_movements: StockMovement[];
}

export interface CatalogMetadata {
  clothing_sizes: string[];
  shoe_sizes: string[];
  age_clothing_sizes: string[];
  age_shoe_sizes: string[];
  brands: string[];
  categories: string[];
  colors: string[];
}

export type PaymentMethod =
  | 'wave'
  | 'orange_money'
  | 'mtn_momo'
  | 'card'
  | 'cash_on_delivery';

export type PaymentStatus = 'paid' | 'pending_cod' | 'refunded';

export type OrderStatus =
  | 'confirmed'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type DeliveryMethod = 'delivery' | 'pickup';

export const FREE_SHIPPING_THRESHOLD_FCFA = 35000;
export const STANDARD_SHIPPING_FEE_FCFA = 2000;

export interface DeliveryZone {
  code: string;
  label: string;
  cities: string;
  fee: number;
  eta: string;
}

export const DELIVERY_ZONES: DeliveryZone[] = [
  {
    code: 'abidjan_centre',
    label: 'Abidjan Centre (Cocody, Plateau, Marcory, Treichville)',
    cities: 'Cocody, Plateau, Marcory, Treichville',
    fee: 1500,
    eta: 'Livraison à domicile',
  },
  {
    code: 'abidjan_periph',
    label: 'Abidjan Périphérie (Yopougon, Abobo, Koumassi, Port-Bouët, Adjamé)',
    cities: 'Yopougon, Abobo, Koumassi, Port-Bouët, Adjamé',
    fee: 2000,
    eta: 'Livraison à domicile',
  },
  {
    code: 'grand_abidjan',
    label: 'Grand Abidjan (Bingerville, Grand-Bassam, Anyama, Songon)',
    cities: 'Bingerville, Grand-Bassam, Anyama, Songon',
    fee: 3000,
    eta: 'Livraison à domicile',
  },
  {
    code: 'interieur',
    label: 'Intérieur du pays (Yamoussoukro, Bouaké, San-Pédro, Korhogo…)',
    cities: 'Yamoussoukro, Bouaké, San-Pédro, Daloa, Korhogo',
    fee: 4000,
    eta: 'Expédition interurbaine',
  },
];

export type PromoType = 'percent' | 'fixed' | 'free_shipping';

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

export interface PromoCodeCreatePayload {
  code: string;
  description: string;
  promo_type: PromoType;
  value: number;
  min_order_amount: number;
  max_uses?: number | null;
}

export interface PromoValidation {
  valid: boolean;
  code: string;
  description: string;
  promo_type: PromoType;
  discount_amount: number;
  free_shipping: boolean;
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

export interface PaymentGatewayStatus {
  mode: string;
  cinetpay_configured: boolean;
  stripe_configured: boolean;
  active_provider: string;
  supported_methods: string[];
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

export interface OrderItemInput {
  variant_id: number;
  quantity: number;
}

export interface OrderCreatePayload {
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  delivery_method: DeliveryMethod;
  delivery_zone?: string | null;
  shipping_address?: string | null;
  shipping_city?: string | null;
  notes?: string | null;
  promo_code?: string | null;
  payment_method: PaymentMethod;
  payment_phone?: string | null;
  card_last4?: string | null;
  items: OrderItemInput[];
}

export interface OrderStatusUpdatePayload {
  order_status?: OrderStatus;
  payment_status?: PaymentStatus;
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
  shipping_address: string | null;
  shipping_city: string | null;
  notes: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  payment_reference: string;
  payment_account_masked: string | null;
  order_status: OrderStatus;
  currency: string;
  delivery_zone?: string | null;
  promo_code?: string | null;
  discount_amount?: number;
  subtotal: number;
  shipping_fee: number;
  total_amount: number;
  items_count: number;
  items: OrderItem[];
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}
