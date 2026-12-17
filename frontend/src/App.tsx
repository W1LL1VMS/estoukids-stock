import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Menu,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { CartDrawer } from './components/CartDrawer';
import { CatalogView } from './components/CatalogView';
import { CheckoutModal } from './components/CheckoutModal';
import { DashboardView } from './components/DashboardView';
import { LoginScreen } from './components/LoginScreen';
import { MobileConnectModal } from './components/MobileConnectModal';
import { MovementModal, type MovementModalPreset } from './components/MovementModal';
import { MovementsView } from './components/MovementsView';
import { OrderLookupModal } from './components/OrderLookupModal';
import { OrdersAdminView } from './components/OrdersAdminView';
import { ProductDetailDrawer } from './components/ProductDetailDrawer';
import { ProductModal } from './components/ProductModal';
import { ReceiptModal } from './components/ReceiptModal';
import { SettingsPromosView } from './components/SettingsPromosView';
import { AtelierMark, Sidebar, type NavTab } from './components/Sidebar';
import { StoreProductModal } from './components/StoreProductModal';
import { StorefrontView } from './components/StorefrontView';
import {
  api,
  isLocalBackendPreferred,
  type ProductQueryParams,
} from './services/api';
import { firebaseAuth, isFirebaseConfigured } from './services/firebase';
import {
  filterProductsLocally,
  loadPublicStorefrontData,
  subscribeFirestoreInventory,
} from './services/firestoreInventory';
import {
  DEFAULT_STORE_SETTINGS,
  type AlertItem,
  type CartItem,
  type CatalogMetadata,
  type DashboardData,
  type MovementType,
  type Order,
  type Product,
  type ProductType,
  type StockMovement,
  type StoreSettings,
  type Variant,
} from './types/inventory';

type AppSurface = 'storefront' | 'admin';

const VALID_TABS: NavTab[] = ['dashboard', 'orders', 'catalog', 'movements', 'alerts', 'settings'];

const PUBLIC_STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL?.trim() || 'https://estoukids-boutique.web.app';

function getInitialSurface(): AppSurface {
  if (typeof window === 'undefined') return 'admin';
  const params = new URLSearchParams(window.location.search);
  const mode = params.get('mode');
  if (mode === 'storefront') {
    return 'storefront';
  }
  return 'admin';
}

function getInitialTab(): NavTab {
  if (typeof window === 'undefined') return 'dashboard';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('tab') as NavTab | null;
  if (raw && VALID_TABS.includes(raw)) return raw;
  return 'dashboard';
}

const OFFLINE_CACHE_KEY = 'atelier_stock_offline_cache_v1';
const CART_STORAGE_KEY = 'estoukids_cart_v1';

interface OfflineSnapshot {
  dashboard: DashboardData;
  allProducts: Product[];
  metadata: CatalogMetadata;
  alerts: AlertItem[];
  movements?: StockMovement[];
  orders?: Order[];
  savedAt: string;
}

function readOfflineSnapshot(): OfflineSnapshot | null {
  try {
    const raw = window.localStorage.getItem(OFFLINE_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OfflineSnapshot;
  } catch {
    return null;
  }
}

function writeOfflineSnapshot(partial: Partial<OfflineSnapshot>): void {
  try {
    const existing = readOfflineSnapshot();
    const merged = {
      ...existing,
      ...partial,
      savedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(OFFLINE_CACHE_KEY, JSON.stringify(merged));
  } catch {
    // ignore storage quota errors
  }
}

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

const EMPTY_METADATA: CatalogMetadata = {
  clothing_sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
  shoe_sizes: [
    '18', '19', '20', '21', '22', '23', '24', '25', '26', '27', '28', '29', '30',
    '31', '32', '33', '34', '35', '36', '37', '38', '39', '40', '41', '42', '43', '44', '45', '46',
  ],
  age_clothing_sizes: [
    '0-3M', '3-6M', '6-9M', '9-12M', '12-18M', '18-24M',
    '2A', '3A', '4A', '5A', '6A', '8A', '10A', '12A', '14A', '16A',
  ],
  age_shoe_sizes: [
    '0-3M', '3-6M', '6-12M', '12-18M', '18-24M',
    '2A', '3A', '4A', '5A', '6A', '8A', '10A', '12A', '14A',
  ],
  brands: [],
  categories: [],
  colors: [],
};

export function App() {
  const useCloudMode = isFirebaseConfigured && !isLocalBackendPreferred();

  const [surface, setSurfaceState] = useState<AppSurface>(getInitialSurface);
  const [activeTab, setActiveTabState] = useState<NavTab>(getInitialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const setSurface = useCallback((next: AppSurface, nextTab?: NavTab) => {
    setSurfaceState(next);
    if (nextTab) setActiveTabState(nextTab);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next === 'storefront') {
        url.searchParams.delete('mode');
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('mode', 'admin');
        if (nextTab && nextTab !== 'dashboard') {
          url.searchParams.set('tab', nextTab);
        } else {
          url.searchParams.delete('tab');
        }
      }
      window.history.replaceState({}, '', url.toString());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const setActiveTab = useCallback((next: NavTab) => {
    setActiveTabState(next);
    setSurfaceState('admin');
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('mode', 'admin');
      if (next === 'dashboard') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', next);
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Firebase Auth & Cloud Sync states (active only in Cloud mode)
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(!useCloudMode);
  const [cloudOffline, setCloudOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );
  const [pendingSync, setPendingSync] = useState(false);

  // Core data states
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [metadata, setMetadata] = useState<CatalogMetadata>(EMPTY_METADATA);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);

  // Storefront Cart & Checkout states
  const [cartItems, setCartItems] = useState<CartItem[]>(readStoredCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [storeProduct, setStoreProduct] = useState<Product | null>(null);
  const [activeReceipt, setActiveReceipt] = useState<Order | null>(null);
  const [lookupOpen, setLookupOpen] = useState(false);

  // Filter states
  const [catalogFilters, setCatalogFilters] = useState<ProductQueryParams>({
    search: '',
    product_type: '',
    category: '',
    brand: '',
    size: '',
    stock_status: '',
  });
  const [movementTypeFilter, setMovementTypeFilter] = useState<MovementType | ''>('');
  const [movementSearch, setMovementSearch] = useState('');

  // UI states
  const [initialLoading, setInitialLoading] = useState(true);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [offlineMode, setOfflineMode] = useState<{ savedAt: string } | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'excel' | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);

  // Admin Modals & Drawer
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementPreset, setMovementPreset] = useState<MovementModalPreset | null>(null);
  const [mobileConnectOpen, setMobileConnectOpen] = useState(false);

  const notify = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  }, []);

  // Track seen order IDs to chime & alert live when a customer places a new order
  const seenOrderIdsRef = useRef<Set<number> | null>(null);

  const playOrderChime = useCallback(() => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      [660, 880].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.14);
        gain.gain.setValueAtTime(0.001, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + idx * 0.14 + 0.3);
      });
    } catch {
      // AudioContext blocked until first user gesture
    }
  }, []);

  useEffect(() => {
    if (orders.length === 0) return;
    if (seenOrderIdsRef.current === null) {
      seenOrderIdsRef.current = new Set(orders.map((o) => o.id));
      return;
    }
    const brandNew = orders.filter((o) => !seenOrderIdsRef.current!.has(o.id));
    if (brandNew.length > 0) {
      brandNew.forEach((o) => seenOrderIdsRef.current!.add(o.id));
      const latest = brandNew[0];
      playOrderChime();
      notify(
        `Nouvelle commande ${latest.order_number} de ${latest.customer_name} (${Math.round(latest.total_amount).toLocaleString('fr-FR')} FCFA) !`,
        'success',
      );
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(`Nouvelle commande ${storeSettings.store_name}`, {
            body: `${latest.order_number} · ${latest.customer_name} · ${Math.round(latest.total_amount).toLocaleString('fr-FR')} FCFA`,
            icon: '/logo-estoukids.jpg',
          });
        } catch {
          // ignore mobile Notification constructor limitations
        }
      }
    }
  }, [orders, notify, playOrderChime, storeSettings.store_name]);

  const demoProducts = useMemo(
    () => allProducts.filter((p) => (p.image_url ?? '').startsWith('/products/') && (p.image_url ?? '').endsWith('.svg')),
    [allProducts],
  );

  const handleClearDemoProducts = useCallback(async () => {
    if (demoProducts.length === 0) return;
    for (const prod of demoProducts) {
      await api.deleteProduct(prod.id);
    }
    notify(
      `${demoProducts.length} article${demoProducts.length > 1 ? 's' : ''} de démonstration supprimé${demoProducts.length > 1 ? 's' : ''}. Ajoutez maintenant vos vrais articles !`,
      'success',
    );
  }, [demoProducts, notify]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist cart to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore storage quota errors
    }
  }, [cartItems]);

  // Reconcile cart stock ceilings whenever live catalog refreshes
  useEffect(() => {
    if (allProducts.length === 0) return;
    const variantLookup = new Map<number, { product: Product; variant: Variant }>();
    for (const p of allProducts) {
      for (const v of p.variants) {
        variantLookup.set(v.id, { product: p, variant: v });
      }
    }
    setCartItems((prev) => {
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        const live = variantLookup.get(item.variant_id);
        if (!live || live.variant.stock_quantity === 0) {
          changed = true;
          continue;
        }
        const boundedQty = Math.min(item.quantity, live.variant.stock_quantity);
        if (
          boundedQty !== item.quantity ||
          item.max_stock !== live.variant.stock_quantity ||
          item.unit_price !== live.variant.selling_price
        ) {
          changed = true;
        }
        next.push({
          ...item,
          quantity: boundedQty,
          max_stock: live.variant.stock_quantity,
          unit_price: live.variant.selling_price,
        });
      }
      return changed ? next : prev;
    });
  }, [allProducts]);

  const fetchCoreData = useCallback(async () => {
    try {
      setGlobalError(null);
      const [dashData, productsData, metaData, alertsData, ordersData, settingsData] =
        await Promise.all([
          api.getDashboard(),
          api.listProducts(),
          api.getMetadata(),
          api.getAlerts(),
          api.listOrders().catch(() => [] as Order[]),
          api.getStoreSettings().catch(() => DEFAULT_STORE_SETTINGS),
        ]);
      setDashboard(dashData);
      setAllProducts(productsData);
      setMetadata(metaData);
      setAlerts(alertsData);
      setOrders(ordersData);
      setStoreSettings(settingsData);
      setOfflineMode(null);
      writeOfflineSnapshot({
        dashboard: dashData,
        allProducts: productsData,
        metadata: metaData,
        alerts: alertsData,
        orders: ordersData,
      });
    } catch (err) {
      const cached = readOfflineSnapshot();
      if (cached?.dashboard) {
        setDashboard(cached.dashboard);
        setAllProducts(cached.allProducts ?? []);
        setFilteredProducts(cached.allProducts ?? []);
        setMetadata(cached.metadata ?? EMPTY_METADATA);
        setAlerts(cached.alerts ?? []);
        if (cached.movements) setMovements(cached.movements);
        if (cached.orders) setOrders(cached.orders);
        setOfflineMode({ savedAt: cached.savedAt });
        setGlobalError(null);
      } else {
        setGlobalError(
          err instanceof Error
            ? err.message
            : "Le serveur EstouKids ne répond pas. Vérifiez que le backend local est démarré puis réessayez.",
        );
      }
    } finally {
      setInitialLoading(false);
    }
  }, []);

  const fetchFilteredCatalog = useCallback(async (filters: ProductQueryParams) => {
    setCatalogLoading(true);
    try {
      const items = await api.listProducts(filters);
      setFilteredProducts(items);
    } catch {
      const cached = readOfflineSnapshot();
      if (cached?.allProducts) {
        setFilteredProducts(filterProductsLocally(cached.allProducts, filters));
      }
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const fetchMovements = useCallback(async (type: MovementType | '', search: string) => {
    try {
      const items = await api.listMovements({
        movement_type: type,
        search,
        limit: 150,
      });
      setMovements(items);
      if (!type && !search) {
        writeOfflineSnapshot({ movements: items });
      }
    } catch {
      const cached = readOfflineSnapshot();
      if (cached?.movements) setMovements(cached.movements);
    }
  }, []);

  useEffect(() => {
    const onOnline = () => setCloudOffline(false);
    const onOffline = () => setCloudOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (!useCloudMode || !firebaseAuth) return;
    return onAuthStateChanged(firebaseAuth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
  }, [useCloudMode]);

  useEffect(() => {
    if (useCloudMode) {
      if (!authUser) {
        // Public Storefront on Firebase Hosting works immediately without requiring staff login
        let cancelled = false;
        loadPublicStorefrontData()
          .then((pub) => {
            if (cancelled) return;
            setAllProducts(pub.products);
            setStoreSettings(pub.settings);
            setInitialLoading(false);
          })
          .catch(() => {
            if (!cancelled) setInitialLoading(false);
          });
        return () => {
          cancelled = true;
        };
      }
      setInitialLoading(true);
      setGlobalError(null);
      void loadPublicStorefrontData().then((pub) => {
        setStoreSettings(pub.settings);
      });
      return subscribeFirestoreInventory(
        (snap) => {
          setDashboard(snap.dashboard);
          setAllProducts(snap.products);
          setMetadata(snap.metadata);
          setAlerts(snap.alerts);
          setMovements(snap.movements);
          setOrders(snap.orders);
          setPendingSync(snap.hasPendingWrites);
          if (snap.fromCache && !navigator.onLine) {
            setCloudOffline(true);
          }
          setInitialLoading(false);
        },
        (err) => {
          setGlobalError(err.message);
          setInitialLoading(false);
        },
      );
    }
    fetchCoreData();
  }, [useCloudMode, authUser, fetchCoreData]);

  useEffect(() => {
    if (useCloudMode) return;
    const timer = window.setTimeout(() => {
      fetchFilteredCatalog(catalogFilters);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [useCloudMode, catalogFilters, fetchFilteredCatalog]);

  useEffect(() => {
    if (useCloudMode) return;
    const timer = window.setTimeout(() => {
      fetchMovements(movementTypeFilter, movementSearch);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [useCloudMode, movementTypeFilter, movementSearch, fetchMovements]);

  const displayedCatalogProducts = useMemo(() => {
    if (!useCloudMode) return filteredProducts;
    return filterProductsLocally(allProducts, catalogFilters);
  }, [useCloudMode, allProducts, catalogFilters, filteredProducts]);

  const displayedMovements = useMemo(() => {
    if (!useCloudMode) return movements;
    const q = movementSearch.trim().toLowerCase();
    return movements
      .filter((m) => {
        if (movementTypeFilter && m.movement_type !== movementTypeFilter) return false;
        if (q) {
          return (
            m.sku.toLowerCase().includes(q) ||
            m.product_name.toLowerCase().includes(q) ||
            m.brand.toLowerCase().includes(q) ||
            (m.reference ?? '').toLowerCase().includes(q) ||
            (m.note ?? '').toLowerCase().includes(q)
          );
        }
        return true;
      })
      .slice(0, 150);
  }, [useCloudMode, movements, movementTypeFilter, movementSearch]);

  const refreshAll = useCallback(
    async (successMsg?: string) => {
      if (useCloudMode) {
        if (successMsg) notify(successMsg, 'success');
        return;
      }
      await Promise.all([
        fetchCoreData(),
        fetchFilteredCatalog(catalogFilters),
        fetchMovements(movementTypeFilter, movementSearch),
      ]);
      if (successMsg) notify(successMsg, 'success');
    },
    [
      useCloudMode,
      fetchCoreData,
      fetchFilteredCatalog,
      catalogFilters,
      fetchMovements,
      movementTypeFilter,
      movementSearch,
      notify,
    ],
  );

  // Cart Operations
  const handleAddToCart = useCallback(
    (product: Product, variant: Variant, quantity = 1) => {
      if (variant.stock_quantity <= 0) {
        notify('Cette taille est en rupture de stock.', 'error');
        return;
      }
      setCartItems((prev) => {
        const existing = prev.find((i) => i.variant_id === variant.id);
        if (existing) {
          const nextQty = Math.min(existing.quantity + quantity, variant.stock_quantity);
          return prev.map((i) =>
            i.variant_id === variant.id
              ? { ...i, quantity: nextQty, max_stock: variant.stock_quantity }
              : i,
          );
        }
        return [
          ...prev,
          {
            variant_id: variant.id,
            product_id: product.id,
            product_name: product.name,
            brand: product.brand,
            product_type: product.product_type,
            sku: variant.sku,
            size: variant.size,
            color: variant.color,
            color_hex: variant.color_hex,
            image_url: product.image_url,
            unit_price: variant.selling_price,
            quantity: Math.min(quantity, variant.stock_quantity),
            max_stock: variant.stock_quantity,
          },
        ];
      });
      notify(`Ajouté au panier : ${product.name} (${variant.size})`);
    },
    [notify],
  );

  const handleUpdateCartQty = (variantId: number, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.variant_id !== variantId));
      return;
    }
    setCartItems((prev) =>
      prev.map((i) =>
        i.variant_id === variantId
          ? { ...i, quantity: Math.min(nextQty, i.max_stock) }
          : i,
      ),
    );
  };

  const handleRemoveCartItem = (variantId: number) => {
    setCartItems((prev) => prev.filter((i) => i.variant_id !== variantId));
  };

  const handleOrderCompleted = (order: Order) => {
    setCartItems([]);
    setCheckoutOpen(false);
    setCartOpen(false);
    setActiveReceipt(order);
    void refreshAll(`Commande ${order.order_number} confirmée ! Reçu prêt.`);
  };

  const handleExport = async (format: 'csv' | 'excel') => {
    setExporting(format);
    try {
      await api.downloadExport(format);
      notify(
        format === 'csv'
          ? 'Export CSV téléchargé.'
          : 'Classeur Excel (.xlsx) téléchargé.',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Erreur lors de l'export.", 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleNavigateCatalogType = (type: ProductType) => {
    setCatalogFilters({
      search: '',
      product_type: type,
      category: '',
      brand: '',
      size: '',
      stock_status: '',
    });
    setActiveTab('catalog');
  };

  const openQuickRestock = (alert: AlertItem) => {
    setMovementPreset({
      variantId: alert.variant_id,
      movementType: 'restock',
      quantity: alert.suggested_restock_qty,
      reference: `REAPPRO-${alert.brand.slice(0, 4).toUpperCase()}`,
      note: `Réapprovisionnement automatique (seuil ${alert.min_stock_threshold})`,
    });
    setMovementModalOpen(true);
  };

  const openVariantMovement = (
    _product: Product,
    variant: Variant,
    mode?: 'restock' | 'sale',
  ) => {
    setMovementPreset({
      variantId: variant.id,
      movementType: mode ?? (variant.stock_quantity === 0 ? 'restock' : 'sale'),
      quantity: mode === 'restock' ? Math.max(variant.min_stock_threshold * 2, 5) : 1,
    });
    setMovementModalOpen(true);
  };

  const selectedProduct =
    selectedProductId != null
      ? allProducts.find((p) => p.id === selectedProductId) ?? null
      : null;

  const pendingOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.order_status === 'confirmed' ||
          o.order_status === 'preparing' ||
          o.order_status === 'shipped',
      ).length,
    [orders],
  );

  if (useCloudMode && !authReady && surface === 'admin') {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#F5F5F3]">
        <div className="flex flex-col items-center gap-3">
          <AtelierMark className="h-14 w-14 animate-pulse" />
          <p className="text-xs font-medium text-[#5C6066]">Chargement d&apos;EstouKids…</p>
        </div>
      </div>
    );
  }

  if (useCloudMode && !authUser && surface === 'admin') {
    return (
      <div className="relative">
        <button
          type="button"
          onClick={() => setSurface('storefront')}
          className="fixed top-4 left-4 z-50 rounded-lg border border-[#DFDFDA] bg-white px-3 py-1.5 text-xs font-semibold text-[#121314] shadow-xs hover:border-[#25687D]"
        >
          ← Retour à la boutique
        </button>
        <LoginScreen />
      </div>
    );
  }

  return (
    <>
      {surface === 'storefront' ? (
        globalError ? (
          <div className="flex min-h-dvh items-center justify-center bg-[#F5F5F3] p-6">
            <div className="max-w-md rounded-2xl border border-[#EEC4C9] bg-white p-8 text-center">
              <AlertTriangle className="mx-auto h-8 w-8 text-[#9F1D2C]" aria-hidden="true" />
              <h1 className="font-editorial mt-3 text-2xl font-medium text-[#121314]">
                Boutique momentanément indisponible
              </h1>
              <p className="mt-2 text-sm text-[#5C6066]">{globalError}</p>
              <button
                type="button"
                onClick={() => refreshAll()}
                className="studio-btn mt-5 inline-flex items-center gap-2 rounded-xl bg-[#25687D] px-4 py-2.5 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Réessayer
              </button>
            </div>
          </div>
        ) : (
          <StorefrontView
            products={allProducts}
            cartItems={cartItems}
            settings={storeSettings}
            onOpenCart={() => setCartOpen(true)}
            onSelectProduct={(prod) => setStoreProduct(prod)}
            onQuickAddVariant={(prod, variant) => handleAddToCart(prod, variant, 1)}
            onOpenOrderLookup={() => setLookupOpen(true)}
            onSwitchToAdmin={() => setSurface('admin', 'dashboard')}
          />
        )
      ) : (
        <div className="flex min-h-dvh bg-[#F5F5F3] text-[#121314]">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            alertCount={dashboard?.total_alerts_count ?? 0}
            outOfStockCount={dashboard?.out_of_stock_count ?? 0}
            pendingOrdersCount={pendingOrdersCount}
            totalUnits={dashboard?.total_units_in_stock}
            totalProducts={dashboard?.total_products}
            onOpenStorefront={() => {
              if (useCloudMode) {
                window.open(PUBLIC_STOREFRONT_URL, '_blank', 'noopener,noreferrer');
              } else {
                setSurface('storefront');
              }
            }}
            onOpenNewProduct={() => {
              setEditingProduct(null);
              setProductModalOpen(true);
            }}
            onOpenNewMovement={() => {
              setMovementPreset(null);
              setMovementModalOpen(true);
            }}
            onOpenMobileConnect={() => setMobileConnectOpen(true)}
            onExport={handleExport}
            exporting={exporting}
            mobileOpen={mobileMenuOpen}
            onCloseMobile={() => setMobileMenuOpen(false)}
            cloudMode={useCloudMode}
            syncOffline={cloudOffline}
            pendingSync={pendingSync}
            userEmail={authUser?.email ?? null}
            onSignOut={
              useCloudMode && firebaseAuth
                ? () => {
                    if (firebaseAuth) void signOut(firebaseAuth);
                  }
                : undefined
            }
          />

          <div className="flex min-w-0 flex-1 flex-col">
            {/* Mobile Admin Top Bar */}
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#DFDFDA] bg-[#ECECE8]/95 px-3 backdrop-blur-sm min-[360px]:px-4 lg:hidden">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  aria-label="Ouvrir le menu de navigation"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#121314] hover:bg-black/5"
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('dashboard')}
                  className="flex min-w-0 items-center gap-2"
                >
                  <AtelierMark className="h-8 w-8 shrink-0" />
                  <span className="font-editorial truncate text-[1.1rem] font-medium tracking-[-0.01em] text-[#121314]">
                    EstouKids
                  </span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (useCloudMode) {
                    window.open(PUBLIC_STOREFRONT_URL, '_blank', 'noopener,noreferrer');
                  } else {
                    setSurface('storefront');
                  }
                }}
                className="inline-flex h-8 shrink-0 items-center rounded-lg bg-[#25687D] px-2.5 text-xs font-semibold text-white"
              >
                Boutique
              </button>
            </header>

            <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-7 lg:px-10 lg:py-9">
              {useCloudMode && cloudOffline && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C2DCE5] bg-[#ECF5F8] px-4 py-3 text-xs text-[#1C5162]">
                  <div className="flex items-center gap-2.5">
                    <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Mode hors ligne actif</strong> — Vos modifications seront synchronisées automatiquement dès le retour de la connexion.
                    </span>
                  </div>
                </div>
              )}
              {!useCloudMode && offlineMode && !globalError && (
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8CFA2] bg-[#FDF8EE] px-4 py-3 text-xs text-[#8C5311]">
                  <div className="flex items-center gap-2.5">
                    <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      <strong>Mode lecture hors ligne</strong> — Serveur local momentanément injoignable.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => refreshAll('Connexion au serveur local rétablie.')}
                    className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#E8CFA2] bg-white px-3 py-1.5 text-xs font-semibold text-[#121314]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Reconnecter
                  </button>
                </div>
              )}
              {globalError ? (
                <div className="mx-auto mt-10 max-w-lg rounded-xl border border-[#EEC4C9] bg-white p-8 text-center">
                  <AlertTriangle className="mx-auto h-8 w-8 text-[#9F1D2C]" aria-hidden="true" />
                  <h1 className="font-editorial mt-3 text-2xl font-medium text-[#121314]">
                    Connexion au serveur impossible
                  </h1>
                  <p className="mt-2 text-sm text-[#5C6066]">{globalError}</p>
                  <button
                    type="button"
                    onClick={() => refreshAll()}
                    className="studio-btn mt-6 inline-flex items-center gap-2 rounded-lg bg-[#121314] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#164635]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    Réessayer la connexion
                  </button>
                </div>
              ) : initialLoading || !dashboard ? (
                <div className="space-y-6" aria-busy="true" aria-label="Chargement de l'inventaire">
                  <div className="h-9 w-56 animate-pulse rounded-lg bg-[#E4E4DE]" />
                  <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#DFDFDA] bg-[#DFDFDA] sm:grid-cols-2 xl:grid-cols-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="h-28 animate-pulse bg-white p-5" />
                    ))}
                  </div>
                  <div className="h-72 animate-pulse rounded-xl border border-[#DFDFDA] bg-white" />
                </div>
              ) : activeTab === 'dashboard' ? (
                <DashboardView
                  data={dashboard}
                  onQuickRestock={openQuickRestock}
                  onOpenProduct={(id) => setSelectedProductId(id)}
                  onNavigateAlerts={() => setActiveTab('alerts')}
                  onNavigateMovements={() => setActiveTab('movements')}
                  onNavigateCatalog={handleNavigateCatalogType}
                />
              ) : activeTab === 'orders' ? (
                <OrdersAdminView
                  orders={orders}
                  settings={storeSettings}
                  onOpenReceipt={(order) => setActiveReceipt(order)}
                  onOrdersUpdated={(msg) => refreshAll(msg)}
                  onOpenStorefront={() => {
                    if (useCloudMode) {
                      window.open(PUBLIC_STOREFRONT_URL, '_blank', 'noopener,noreferrer');
                    } else {
                      setSurface('storefront');
                    }
                  }}
                />
              ) : activeTab === 'settings' ? (
                <SettingsPromosView
                  settings={storeSettings}
                  demoProductsCount={demoProducts.length}
                  onClearDemoProducts={handleClearDemoProducts}
                  onTestOrderChime={playOrderChime}
                  onSettingsUpdated={(next, msg) => {
                    setStoreSettings(next);
                    notify(msg, 'success');
                  }}
                  onNotify={notify}
                />
              ) : activeTab === 'catalog' ? (
                <CatalogView
                  products={displayedCatalogProducts}
                  metadata={metadata}
                  filters={catalogFilters}
                  loading={catalogLoading}
                  onChangeFilters={setCatalogFilters}
                  onResetFilters={() =>
                    setCatalogFilters({
                      search: '',
                      product_type: '',
                      category: '',
                      brand: '',
                      size: '',
                      stock_status: '',
                    })
                  }
                  onOpenProduct={(id) => setSelectedProductId(id)}
                  onOpenNewProduct={() => {
                    setEditingProduct(null);
                    setProductModalOpen(true);
                  }}
                  onQuickMovement={openVariantMovement}
                />
              ) : activeTab === 'movements' ? (
                <MovementsView
                  movements={displayedMovements}
                  typeFilter={movementTypeFilter}
                  search={movementSearch}
                  onChangeTypeFilter={setMovementTypeFilter}
                  onChangeSearch={setMovementSearch}
                  onOpenNewMovement={() => {
                    setMovementPreset(null);
                    setMovementModalOpen(true);
                  }}
                  onOpenProduct={(id) => setSelectedProductId(id)}
                />
              ) : (
                <AlertsView
                  alerts={alerts}
                  onQuickRestock={openQuickRestock}
                  onOpenProduct={(id) => setSelectedProductId(id)}
                />
              )}
            </main>
          </div>

          {/* Admin Modals & Drawers */}
          <ProductDetailDrawer
            product={selectedProduct}
            onClose={() => setSelectedProductId(null)}
            onEditProduct={(prod) => {
              setEditingProduct(prod);
              setProductModalOpen(true);
            }}
            onQuickMovement={openVariantMovement}
            onDataChanged={(msg) => refreshAll(msg)}
            onDeleted={(msg) => refreshAll(msg)}
          />

          <ProductModal
            open={productModalOpen}
            editingProduct={editingProduct}
            onClose={() => {
              setProductModalOpen(false);
              setEditingProduct(null);
            }}
            onSuccess={(msg, prod) => {
              refreshAll(msg);
              if (!editingProduct) {
                setSelectedProductId(prod.id);
              }
            }}
          />

          <MovementModal
            open={movementModalOpen}
            products={allProducts}
            preset={movementPreset}
            onClose={() => {
              setMovementModalOpen(false);
              setMovementPreset(null);
            }}
            onSuccess={(msg) => refreshAll(msg)}
          />

          <MobileConnectModal
            open={mobileConnectOpen}
            onClose={() => setMobileConnectOpen(false)}
          />
        </div>
      )}

      {/* Storefront & Shared E-Commerce Dialogs */}
      <StoreProductModal
        product={storeProduct}
        settings={storeSettings}
        onClose={() => setStoreProduct(null)}
        onAddToCart={handleAddToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={cartItems}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onCheckout={() => {
          setCartOpen(false);
          setCheckoutOpen(true);
        }}
      />

      <CheckoutModal
        open={checkoutOpen}
        items={cartItems}
        settings={storeSettings}
        onClose={() => setCheckoutOpen(false)}
        onOrderCompleted={handleOrderCompleted}
      />

      <OrderLookupModal
        open={lookupOpen}
        recentOrders={orders}
        onClose={() => setLookupOpen(false)}
        onFoundOrder={(order) => setActiveReceipt(order)}
      />

      <ReceiptModal
        order={activeReceipt}
        settings={storeSettings}
        onClose={() => setActiveReceipt(null)}
        onNotify={notify}
      />

      {/* Accessible Live Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-2.5 rounded-lg border border-white/10 bg-[#121314] px-4 py-3 text-xs font-medium text-white shadow-xl"
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#78B89E]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F28B96]" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fermer la notification"
            className="ml-2 rounded p-1 text-white/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}

export default App;
