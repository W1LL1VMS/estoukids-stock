import type {
  AlertItem,
  CatalogMetadata,
  DashboardData,
  MovementType,
  Order,
  OrderCreatePayload,
  OrderStatus,
  OrderStatusUpdatePayload,
  PaymentGatewayStatus,
  PaymentStatus,
  Product,
  ProductCreatePayload,
  ProductType,
  ProductUpdatePayload,
  PromoCode,
  PromoCodeCreatePayload,
  PromoValidation,
  StockMovement,
  StockMovementCreatePayload,
  StoreSettings,
  Variant,
  VariantCreatePayload,
  VariantUpdatePayload,
} from '../types/inventory';
import { isFirebaseConfigured } from './firebase';
import { firestoreApi } from './firestoreInventory';

const API_BASE = '/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let message = `Erreur serveur (${response.status})`;
    try {
      const data = await response.json();
      if (typeof data?.detail === 'string') {
        message = data.detail;
      } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
        message = data.detail[0].msg;
      }
    } catch {
      // keep fallback message
    }
    throw new Error(message);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  return response.json() as Promise<T>;
}

export interface ProductQueryParams {
  search?: string;
  product_type?: ProductType | '';
  category?: string;
  brand?: string;
  size?: string;
  color?: string;
  stock_status?: string;
}

export interface OrderQueryParams {
  order_status?: OrderStatus | '';
  payment_status?: PaymentStatus | '';
  search?: string;
  limit?: number;
}

export interface NetworkInfo {
  port: number;
  local_url: string;
  lan_ips: string[];
  lan_urls: string[];
  standalone_frontend: boolean;
}

export const localApi = {
  getNetworkInfo(): Promise<NetworkInfo> {
    return request<NetworkInfo>('/network-info');
  },

  getDashboard(): Promise<DashboardData> {
    return request<DashboardData>('/dashboard');
  },

  getAlerts(params?: { severity?: string; product_type?: string }): Promise<AlertItem[]> {
    const query = new URLSearchParams();
    if (params?.severity) query.set('severity', params.severity);
    if (params?.product_type) query.set('product_type', params.product_type);
    const qs = query.toString();
    return request<AlertItem[]>(`/dashboard/alerts${qs ? `?${qs}` : ''}`);
  },

  getMetadata(): Promise<CatalogMetadata> {
    return request<CatalogMetadata>('/products/metadata');
  },

  listProducts(params?: ProductQueryParams): Promise<Product[]> {
    const query = new URLSearchParams();
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.product_type) query.set('product_type', params.product_type);
    if (params?.category) query.set('category', params.category);
    if (params?.brand) query.set('brand', params.brand);
    if (params?.size) query.set('size', params.size);
    if (params?.color) query.set('color', params.color);
    if (params?.stock_status) query.set('stock_status', params.stock_status);
    const qs = query.toString();
    return request<Product[]>(`/products${qs ? `?${qs}` : ''}`);
  },

  getProduct(productId: number): Promise<Product> {
    return request<Product>(`/products/${productId}`);
  },

  createProduct(payload: ProductCreatePayload): Promise<Product> {
    return request<Product>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProduct(productId: number, payload: ProductUpdatePayload): Promise<Product> {
    return request<Product>(`/products/${productId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteProduct(productId: number): Promise<void> {
    return request<void>(`/products/${productId}`, { method: 'DELETE' });
  },

  addVariant(productId: number, payload: VariantCreatePayload): Promise<Variant> {
    return request<Variant>(`/products/${productId}/variants`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateVariant(variantId: number, payload: VariantUpdatePayload): Promise<Variant> {
    return request<Variant>(`/products/variants/${variantId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  deleteVariant(variantId: number): Promise<void> {
    return request<void>(`/products/variants/${variantId}`, { method: 'DELETE' });
  },

  async uploadImage(file: File): Promise<{ image_url: string; filename: string }> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await fetch(`${API_BASE}/products/upload-image`, {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      let message = "Impossible d'envoyer l'image.";
      try {
        const err = await response.json();
        if (err?.detail) message = err.detail;
      } catch {
        // ignore
      }
      throw new Error(message);
    }
    return response.json();
  },

  listMovements(params?: {
    movement_type?: MovementType | '';
    product_id?: number;
    variant_id?: number;
    search?: string;
    limit?: number;
  }): Promise<StockMovement[]> {
    const query = new URLSearchParams();
    if (params?.movement_type) query.set('movement_type', params.movement_type);
    if (params?.product_id) query.set('product_id', String(params.product_id));
    if (params?.variant_id) query.set('variant_id', String(params.variant_id));
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<StockMovement[]>(`/movements${qs ? `?${qs}` : ''}`);
  },

  createMovement(payload: StockMovementCreatePayload): Promise<StockMovement> {
    return request<StockMovement>('/movements', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  listOrders(params?: OrderQueryParams): Promise<Order[]> {
    const query = new URLSearchParams();
    if (params?.order_status) query.set('order_status', params.order_status);
    if (params?.payment_status) query.set('payment_status', params.payment_status);
    if (params?.search?.trim()) query.set('search', params.search.trim());
    if (params?.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<Order[]>(`/orders${qs ? `?${qs}` : ''}`);
  },

  createOrder(payload: OrderCreatePayload): Promise<Order> {
    return request<Order>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  lookupOrder(orderNumber: string): Promise<Order> {
    return request<Order>(`/orders/lookup/${encodeURIComponent(orderNumber.trim())}`);
  },

  listOrdersByPhone(phone: string): Promise<Order[]> {
    return request<Order[]>(`/orders/by-phone/${encodeURIComponent(phone.trim())}`);
  },

  getStoreSettings(): Promise<StoreSettings> {
    return request<StoreSettings>('/store/settings');
  },

  updateStoreSettings(payload: Partial<StoreSettings>): Promise<StoreSettings> {
    return request<StoreSettings>('/store/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  listPromos(activeOnly = false): Promise<PromoCode[]> {
    return request<PromoCode[]>(`/store/promos${activeOnly ? '?active_only=true' : ''}`);
  },

  createPromo(payload: PromoCodeCreatePayload): Promise<PromoCode> {
    return request<PromoCode>('/store/promos', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  togglePromo(promoId: number, isActive: boolean): Promise<PromoCode> {
    return request<PromoCode>(`/store/promos/${promoId}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    });
  },

  deletePromo(promoId: number): Promise<void> {
    return request<void>(`/store/promos/${promoId}`, { method: 'DELETE' });
  },

  validatePromo(code: string, subtotal: number): Promise<PromoValidation> {
    return request<PromoValidation>('/store/promos/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    });
  },

  getPaymentGatewayStatus(): Promise<PaymentGatewayStatus> {
    return request<PaymentGatewayStatus>('/store/payment-gateway');
  },

  updateOrderStatus(orderId: number, payload: OrderStatusUpdatePayload): Promise<Order> {
    return request<Order>(`/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async downloadReceiptPdf(order: Order): Promise<void> {
    const response = await fetch(
      `${API_BASE}/orders/${encodeURIComponent(order.order_number)}/receipt.pdf`,
    );
    if (!response.ok) {
      throw new Error('Impossible de générer le reçu PDF.');
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Recu_EstouKids_${order.order_number}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async downloadExport(format: 'csv' | 'excel'): Promise<void> {
    const response = await fetch(`${API_BASE}/exports/${format}`);
    if (!response.ok) {
      throw new Error("Échec de l'exportation du fichier.");
    }
    const blob = await response.blob();
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="([^"]+)"/);
    const filename = match?.[1] || `inventaire_estoukids.${format === 'csv' ? 'csv' : 'xlsx'}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async syncStorefrontCatalog(): Promise<number> {
    return 0;
  },
};

const LOCAL_PREF_KEY = 'estoukids_runtime_backend';

export function isLocalBackendPreferred(): boolean {
  if (!isFirebaseConfigured) return true;
  if (typeof window === 'undefined') return false;
  const params = new URLSearchParams(window.location.search);
  if (params.get('backend') === 'local') {
    window.localStorage.setItem(LOCAL_PREF_KEY, 'local');
    return true;
  }
  if (params.get('backend') === 'cloud') {
    window.localStorage.setItem(LOCAL_PREF_KEY, 'cloud');
    return false;
  }
  const stored = window.localStorage.getItem(LOCAL_PREF_KEY);
  if (stored === 'local') return true;
  if (stored === 'cloud') return false;
  // On localhost / 127.0.0.1, default to local FastAPI when running locally;
  // on Firebase Hosting (*.web.app / custom domain), default to Cloud Firestore.
  const host = window.location.hostname;
  return (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    /^192\.168\.\d+\.\d+$/.test(host) ||
    /^10\.\d+\.\d+\.\d+$/.test(host)
  );
}

export function setRuntimeBackendPreference(mode: 'local' | 'cloud'): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(LOCAL_PREF_KEY, mode);
  }
}

export function getActiveApi() {
  if (!isFirebaseConfigured || isLocalBackendPreferred()) {
    return localApi;
  }
  return {
    getNetworkInfo: async (): Promise<NetworkInfo> => ({
      port: 443,
      local_url: window.location.origin,
      lan_ips: [],
      lan_urls: [window.location.origin],
      standalone_frontend: true,
    }),
    ...firestoreApi,
  };
}

export const api = new Proxy({} as typeof localApi, {
  get(_target, prop: keyof typeof localApi) {
    const active = getActiveApi();
    return active[prop];
  },
});
