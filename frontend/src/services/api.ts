import type {
  AlertItem,
  CatalogMetadata,
  DashboardData,
  MovementType,
  Product,
  ProductCreatePayload,
  ProductType,
  ProductUpdatePayload,
  StockMovement,
  StockMovementCreatePayload,
  Variant,
  VariantCreatePayload,
  VariantUpdatePayload,
} from '../types/inventory';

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

export interface NetworkInfo {
  port: number;
  local_url: string;
  lan_ips: string[];
  lan_urls: string[];
  standalone_frontend: boolean;
}

export const api = {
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
};
