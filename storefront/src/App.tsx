import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutModal } from './components/CheckoutModal';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { ReceiptModal } from './components/ReceiptModal';
import { CatalogPage } from './pages/CatalogPage';
import { HomePage } from './pages/HomePage';
import { MaisonPage } from './pages/MaisonPage';
import { OrderTrackingPage } from './pages/OrderTrackingPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { SizeGuidePage } from './pages/SizeGuidePage';
import { subscribeLiveStorefront } from './services/storefrontApi';
import {
  DEFAULT_STORE_SETTINGS,
  type CartItem,
  type Order,
  type StoreProduct,
  type StoreSettings,
  type StoreVariant,
} from './types/store';

const CART_KEY = 'estoukids_boutique_cart_v1';
const FAVORITES_KEY = 'estoukids_boutique_favorites_v1';

function readStoredCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CartItem[]) : [];
  } catch {
    return [];
  }
}

function readStoredFavorites(): number[] {
  try {
    const raw = window.localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as number[]) : [];
  } catch {
    return [];
  }
}

interface ParsedLocation {
  pathname: string;
  search: string;
}

function getLocation(): ParsedLocation {
  if (typeof window === 'undefined') return { pathname: '/', search: '' };
  return {
    pathname: window.location.pathname || '/',
    search: window.location.search || '',
  };
}

export function App() {
  const [loc, setLoc] = useState<ParsedLocation>(getLocation);
  const [products, setProducts] = useState<StoreProduct[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_STORE_SETTINGS);
  const [loading, setLoading] = useState(true);

  const [cartItems, setCartItems] = useState<CartItem[]>(readStoredCart);
  const [favoriteIds, setFavoriteIds] = useState<number[]>(readStoredFavorites);

  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<Order | null>(null);
  const [toast, setToast] = useState<{ message: string; kind: 'success' | 'error' } | null>(null);

  const notify = useCallback((message: string, kind: 'success' | 'error' = 'success') => {
    setToast({ message, kind });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Browser back/forward sync
  useEffect(() => {
    const onPopState = () => setLoc(getLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Live Firestore storefront catalog + stock_holds + settings subscription
  useEffect(() => {
    return subscribeLiveStorefront((state) => {
      setProducts(state.products);
      setSettings(state.settings);
      setLoading(false);
    });
  }, []);

  // Persist cart & favorites
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore
    }
  }, [cartItems]);

  useEffect(() => {
    try {
      window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favoriteIds));
    } catch {
      // ignore
    }
  }, [favoriteIds]);

  // Reconcile cart stock & prices whenever live inventory updates
  useEffect(() => {
    if (products.length === 0) return;
    const varMap = new Map<number, StoreVariant>();
    for (const p of products) {
      for (const v of p.variants) {
        varMap.set(v.id, v);
      }
    }
    setCartItems((prev) => {
      let changed = false;
      const next: CartItem[] = [];
      for (const item of prev) {
        const live = varMap.get(item.variant_id);
        if (!live || live.stock_quantity <= 0) {
          changed = true;
          continue;
        }
        const bounded = Math.min(item.quantity, live.stock_quantity);
        if (
          bounded !== item.quantity ||
          item.max_stock !== live.stock_quantity ||
          item.unit_price !== live.selling_price
        ) {
          changed = true;
        }
        next.push({
          ...item,
          quantity: bounded,
          max_stock: live.stock_quantity,
          unit_price: live.selling_price,
        });
      }
      return changed ? next : prev;
    });
  }, [products]);

  const navigate = useCallback((path: string) => {
    const url = new URL(path, window.location.origin);
    window.history.pushState({}, '', `${url.pathname}${url.search}`);
    setLoc({ pathname: url.pathname, search: url.search });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSearchSubmit = useCallback(
    (term: string) => {
      if (!term) {
        navigate('/boutique');
      } else {
        navigate(`/boutique?q=${encodeURIComponent(term)}`);
      }
    },
    [navigate],
  );

  const favoritesSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const toggleFavorite = useCallback(
    (productId: number) => {
      setFavoriteIds((prev) => {
        if (prev.includes(productId)) {
          return prev.filter((id) => id !== productId);
        }
        notify('Ajouté à vos coups de cœur.');
        return [productId, ...prev];
      });
    },
    [notify],
  );

  const handleAddToCart = useCallback(
    (product: StoreProduct, variant: StoreVariant, quantity = 1) => {
      if (variant.stock_quantity <= 0) {
        notify('Cette taille est actuellement épuisée.', 'error');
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
        i.variant_id === variantId ? { ...i, quantity: Math.min(nextQty, i.max_stock) } : i,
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
    notify(`Commande ${order.order_number} confirmée !`);
  };

  const queryParams = useMemo(() => new URLSearchParams(loc.search), [loc.search]);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  // Route matching
  const productMatch = loc.pathname.match(/^\/produit\/(\d+)\/?$/);
  const matchedProduct = productMatch
    ? products.find((p) => p.id === Number(productMatch[1])) ?? null
    : null;

  // Dynamic page titles for SEO, tabs & sharing
  useEffect(() => {
    const brand = settings.store_name || 'EstouKids';
    if (matchedProduct) {
      document.title = `${matchedProduct.name} — ${brand}`;
    } else if (loc.pathname === '/vetements') {
      document.title = `Vêtements enfants (0-3M à 14 ans) — ${brand}`;
    } else if (loc.pathname === '/chaussures') {
      document.title = `Chaussures enfants (EU 20–38) — ${brand}`;
    } else if (loc.pathname === '/boutique') {
      document.title = `Toute la boutique — ${brand}`;
    } else if (loc.pathname === '/favoris') {
      document.title = `Mes coups de cœur — ${brand}`;
    } else if (loc.pathname === '/guide-des-tailles') {
      document.title = `Guide des tailles & pointures — ${brand}`;
    } else if (loc.pathname === '/suivi-commande') {
      document.title = `Suivre ma commande — ${brand}`;
    } else if (loc.pathname === '/notre-maison') {
      document.title = `Notre maison & livraison — ${brand}`;
    } else {
      document.title = `${brand} — Mode Enfants & Chaussures | Boutique 100% en Ligne`;
    }
  }, [loc.pathname, matchedProduct, settings.store_name]);

  return (
    <div className="flex min-h-dvh flex-col bg-[#FBF9F5] text-[#231915]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-[#231915] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
      >
        Aller au contenu principal
      </a>

      <Navbar
        currentPath={loc.pathname}
        settings={settings}
        cartCount={cartCount}
        wishlistCount={favoriteIds.length}
        onNavigate={navigate}
        onSearchSubmit={handleSearchSubmit}
        onOpenCart={() => setCartOpen(true)}
      />

      <main id="main-content" className="flex-1">
        {productMatch ? (
          <ProductDetailPage
            product={matchedProduct}
            allProducts={products}
            settings={settings}
            favorites={favoritesSet}
            onNavigate={navigate}
            onOpenProduct={(p) => navigate(`/produit/${p.id}`)}
            onToggleFavorite={toggleFavorite}
            onAddToCart={handleAddToCart}
          />
        ) : loc.pathname === '/boutique' ? (
          <CatalogPage
            mode="all"
            initialQuery={queryParams.get('q') ?? ''}
            initialSize={queryParams.get('taille') ?? ''}
            initialCategory={queryParams.get('categorie') ?? ''}
            products={products}
            favorites={favoritesSet}
            loading={loading}
            onNavigate={navigate}
            onOpenProduct={(p) => navigate(`/produit/${p.id}`)}
            onToggleFavorite={toggleFavorite}
            onQuickAdd={(p, v) => handleAddToCart(p, v, 1)}
          />
        ) : loc.pathname === '/vetements' ? (
          <CatalogPage
            mode="clothing"
            initialQuery={queryParams.get('q') ?? ''}
            initialSize={queryParams.get('taille') ?? ''}
            initialCategory={queryParams.get('categorie') ?? ''}
            products={products}
            favorites={favoritesSet}
            loading={loading}
            onNavigate={navigate}
            onOpenProduct={(p) => navigate(`/produit/${p.id}`)}
            onToggleFavorite={toggleFavorite}
            onQuickAdd={(p, v) => handleAddToCart(p, v, 1)}
          />
        ) : loc.pathname === '/chaussures' ? (
          <CatalogPage
            mode="shoes"
            initialQuery={queryParams.get('q') ?? ''}
            initialSize={queryParams.get('taille') ?? ''}
            initialCategory={queryParams.get('categorie') ?? ''}
            products={products}
            favorites={favoritesSet}
            loading={loading}
            onNavigate={navigate}
            onOpenProduct={(p) => navigate(`/produit/${p.id}`)}
            onToggleFavorite={toggleFavorite}
            onQuickAdd={(p, v) => handleAddToCart(p, v, 1)}
          />
        ) : loc.pathname === '/favoris' ? (
          <CatalogPage
            mode="favorites"
            products={products}
            favorites={favoritesSet}
            loading={loading}
            onNavigate={navigate}
            onOpenProduct={(p) => navigate(`/produit/${p.id}`)}
            onToggleFavorite={toggleFavorite}
            onQuickAdd={(p, v) => handleAddToCart(p, v, 1)}
          />
        ) : loc.pathname === '/guide-des-tailles' ? (
          <SizeGuidePage onNavigate={navigate} />
        ) : loc.pathname === '/suivi-commande' ? (
          <OrderTrackingPage
            settings={settings}
            onOpenReceipt={(order) => setActiveReceipt(order)}
          />
        ) : loc.pathname === '/notre-maison' ? (
          <MaisonPage settings={settings} onNavigate={navigate} />
        ) : (
          <HomePage
            products={products}
            settings={settings}
            favorites={favoritesSet}
            loading={loading}
            onNavigate={navigate}
            onOpenProduct={(p) => navigate(`/produit/${p.id}`)}
            onToggleFavorite={toggleFavorite}
            onQuickAdd={(p, v) => handleAddToCart(p, v, 1)}
          />
        )}
      </main>

      <Footer settings={settings} onNavigate={navigate} />

      {/* Native <dialog> Cart, Checkout & Receipt */}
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
        liveProducts={products}
        settings={settings}
        onClose={() => setCheckoutOpen(false)}
        onOrderCompleted={handleOrderCompleted}
      />

      <ReceiptModal
        order={activeReceipt}
        settings={settings}
        onClose={() => setActiveReceipt(null)}
        onNotify={notify}
      />

      {/* Live Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="safe-toast no-print fixed z-50 flex max-w-md items-center gap-2.5 rounded-full border border-white/10 bg-[#231915] px-4 py-3 text-xs font-medium text-white shadow-xl sm:px-5"
        >
          {toast.kind === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7AD1AE]" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-[#F29BA8]" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Fermer la notification"
            className="ml-1 rounded-full p-1 text-white/60 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
