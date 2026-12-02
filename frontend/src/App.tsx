import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Menu,
  RefreshCw,
  WifiOff,
  X,
} from 'lucide-react';
import { AlertsView } from './components/AlertsView';
import { CatalogView } from './components/CatalogView';
import { DashboardView } from './components/DashboardView';
import { MobileConnectModal } from './components/MobileConnectModal';
import { MovementModal, type MovementModalPreset } from './components/MovementModal';
import { MovementsView } from './components/MovementsView';
import { ProductDetailDrawer } from './components/ProductDetailDrawer';
import { ProductModal } from './components/ProductModal';
import { AtelierMark, Sidebar, type NavTab } from './components/Sidebar';
import { api, type ProductQueryParams } from './services/api';
import type {
  AlertItem,
  CatalogMetadata,
  DashboardData,
  MovementType,
  Product,
  ProductType,
  StockMovement,
  Variant,
} from './types/inventory';

const VALID_TABS: NavTab[] = ['dashboard', 'catalog', 'movements', 'alerts'];

function getInitialTab(): NavTab {
  if (typeof window === 'undefined') return 'dashboard';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('tab') as NavTab | null;
  if (raw && VALID_TABS.includes(raw)) return raw;
  return 'dashboard';
}

const OFFLINE_CACHE_KEY = 'atelier_stock_offline_cache_v1';

interface OfflineSnapshot {
  dashboard: DashboardData;
  allProducts: Product[];
  metadata: CatalogMetadata;
  alerts: AlertItem[];
  movements?: StockMovement[];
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
  const [activeTab, setActiveTabState] = useState<NavTab>(getInitialTab);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Sync active tab with URL query param for deep linking & clean refresh
  const setActiveTab = useCallback((next: NavTab) => {
    setActiveTabState(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (next === 'dashboard') {
        url.searchParams.delete('tab');
      } else {
        url.searchParams.set('tab', next);
      }
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  // Core data states
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [metadata, setMetadata] = useState<CatalogMetadata>(EMPTY_METADATA);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);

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

  // Modals & Drawer
  const [selectedProductId, setSelectedProductId] = useState<number | null>(null);
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementPreset, setMovementPreset] = useState<MovementModalPreset | null>(null);
  const [mobileConnectOpen, setMobileConnectOpen] = useState(false);

  const notify = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const fetchCoreData = useCallback(async () => {
    try {
      setGlobalError(null);
      const [dashData, productsData, metaData, alertsData] = await Promise.all([
        api.getDashboard(),
        api.listProducts(),
        api.getMetadata(),
        api.getAlerts(),
      ]);
      setDashboard(dashData);
      setAllProducts(productsData);
      setMetadata(metaData);
      setAlerts(alertsData);
      setOfflineMode(null);
      writeOfflineSnapshot({
        dashboard: dashData,
        allProducts: productsData,
        metadata: metaData,
        alerts: alertsData,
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
        setOfflineMode({ savedAt: cached.savedAt });
        setGlobalError(null);
      } else {
        setGlobalError(
          err instanceof Error
            ? err.message
            : "Le serveur d'inventaire ne répond pas. Vérifiez que le service local est démarré puis réessayez.",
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
        const q = (filters.search ?? '').trim().toLowerCase();
        const localFiltered = cached.allProducts.filter((p) => {
          if (filters.product_type && p.product_type !== filters.product_type) return false;
          if (filters.category && p.category !== filters.category) return false;
          if (filters.brand && p.brand !== filters.brand) return false;
          if (filters.size && !p.variants.some((v) => v.size === filters.size)) return false;
          if (filters.stock_status === 'alert' && p.low_stock_variants === 0 && p.out_of_stock_variants === 0) return false;
          if (filters.stock_status === 'out_of_stock' && p.out_of_stock_variants === 0) return false;
          if (filters.stock_status === 'low_stock' && p.low_stock_variants === 0) return false;
          if (q) {
            const matchesProduct =
              p.name.toLowerCase().includes(q) ||
              p.brand.toLowerCase().includes(q) ||
              p.category.toLowerCase().includes(q);
            const matchesVariant = p.variants.some(
              (v) => v.sku.toLowerCase().includes(q) || v.color.toLowerCase().includes(q),
            );
            if (!matchesProduct && !matchesVariant) return false;
          }
          return true;
        });
        setFilteredProducts(localFiltered);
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
      if (cached?.movements) {
        setMovements(cached.movements);
      }
    }
  }, []);

  // Initial load
  useEffect(() => {
    fetchCoreData();
  }, [fetchCoreData]);

  // Debounced instant search & filters for catalog
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchFilteredCatalog(catalogFilters);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [catalogFilters, fetchFilteredCatalog]);

  // Debounced movements filter
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchMovements(movementTypeFilter, movementSearch);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [movementTypeFilter, movementSearch, fetchMovements]);

  const refreshAll = useCallback(
    async (successMsg?: string) => {
      await Promise.all([
        fetchCoreData(),
        fetchFilteredCatalog(catalogFilters),
        fetchMovements(movementTypeFilter, movementSearch),
      ]);
      if (successMsg) notify(successMsg, 'success');
    },
    [
      fetchCoreData,
      fetchFilteredCatalog,
      catalogFilters,
      fetchMovements,
      movementTypeFilter,
      movementSearch,
      notify,
    ],
  );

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

  return (
    <div className="flex min-h-dvh bg-[#F5F5F3] text-[#121314]">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        alertCount={dashboard?.total_alerts_count ?? 0}
        outOfStockCount={dashboard?.out_of_stock_count ?? 0}
        totalUnits={dashboard?.total_units_in_stock}
        totalProducts={dashboard?.total_products}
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
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Bar */}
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
          {(dashboard?.total_alerts_count ?? 0) > 0 && (
            <button
              type="button"
              onClick={() => setActiveTab('alerts')}
              aria-label={`${dashboard?.total_alerts_count} alertes stock`}
              className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-[#EEC4C9] bg-[#FDF2F3] px-2.5 text-xs font-semibold whitespace-nowrap text-[#9F1D2C] tabular-nums min-[360px]:h-9 min-[360px]:px-3"
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#9F1D2C]" aria-hidden="true" />
              <span>{dashboard?.total_alerts_count}</span>
              <span className="hidden min-[340px]:inline">alertes</span>
            </button>
          )}
        </header>

        {/* Main Workspace */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-7 lg:px-10 lg:py-9">
          {offlineMode && !globalError && (
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8CFA2] bg-[#FDF8EE] px-4 py-3 text-xs text-[#8C5311]">
              <div className="flex items-center gap-2.5">
                <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  <strong>Mode lecture hors ligne</strong> — Serveur local momentanément injoignable.
                  Données en cache du{' '}
                  {new Intl.DateTimeFormat('fr-FR', {
                    day: '2-digit',
                    month: 'short',
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(new Date(offlineMode.savedAt))}
                  .
                </span>
              </div>
              <button
                type="button"
                onClick={() => refreshAll('Connexion au serveur local rétablie.')}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#E8CFA2] bg-white px-3 py-1.5 text-xs font-semibold text-[#121314] hover:border-[#121314]"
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
              <div className="space-y-2">
                <div className="h-9 w-56 animate-pulse rounded-lg bg-[#E4E4DE]" />
                <div className="h-4 w-96 max-w-full animate-pulse rounded-md bg-[#EAEAE4]" />
              </div>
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
          ) : activeTab === 'catalog' ? (
            <CatalogView
              products={filteredProducts}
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
              movements={movements}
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

      {/* Product Detail Slide-Over Drawer */}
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

      {/* Create / Edit Product Modal */}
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

      {/* Stock Movement Modal */}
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

      {/* Mobile & Offline Local Network Modal */}
      <MobileConnectModal
        open={mobileConnectOpen}
        onClose={() => setMobileConnectOpen(false)}
      />

      {/* Accessible Live Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-2.5 rounded-lg border border-white/10 bg-[#121314] px-4 py-3 text-xs font-medium text-white shadow-xl"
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
    </div>
  );
}

export default App;
