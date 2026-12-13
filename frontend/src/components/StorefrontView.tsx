import { useMemo, useState } from 'react';
import {
  FileText,
  Footprints,
  LayoutDashboard,
  MessageCircle,
  Search,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  Sparkles,
  Truck,
  X,
} from 'lucide-react';
import {
  DEFAULT_STORE_SETTINGS,
  type CartItem,
  type Product,
  type ProductType,
  type StoreSettings,
  type Variant,
} from '../types/inventory';
import { formatFCFA, formatSizeLabel } from '../utils/format';
import { cleanWhatsAppDigits } from '../utils/whatsapp';

interface StorefrontViewProps {
  products: Product[];
  cartItems: CartItem[];
  settings?: StoreSettings;
  onOpenCart: () => void;
  onSelectProduct: (product: Product) => void;
  onQuickAddVariant: (product: Product, variant: Variant) => void;
  onOpenOrderLookup: () => void;
  onSwitchToAdmin: () => void;
}

const KIDS_AGE_QUICK_SIZES = ['2A', '3A', '4A', '6A', '8A', '10A', '12A', '14A'];
const KIDS_SHOE_QUICK_SIZES = ['20', '22', '24', '26', '28', '30', '32', '34', '36', '38'];

export function StorefrontView({
  products,
  cartItems,
  settings = DEFAULT_STORE_SETTINGS,
  onOpenCart,
  onSelectProduct,
  onQuickAddVariant,
  onOpenOrderLookup,
  onSwitchToAdmin,
}: StorefrontViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'' | ProductType>('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [sizeFilter, setSizeFilter] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active),
    [products],
  );

  const categories = useMemo(() => {
    const subset = typeFilter
      ? activeProducts.filter((p) => p.product_type === typeFilter)
      : activeProducts;
    return Array.from(new Set(subset.map((p) => p.category))).sort((a, b) =>
      a.localeCompare(b, 'fr'),
    );
  }, [activeProducts, typeFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (typeFilter && p.product_type !== typeFilter) return false;
      if (categoryFilter && p.category !== categoryFilter) return false;
      if (sizeFilter && !p.variants.some((v) => v.size === sizeFilter && (!inStockOnly || v.stock_quantity > 0))) {
        return false;
      }
      if (inStockOnly && p.total_stock === 0) return false;
      if (q) {
        const matchProd =
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q);
        const matchVar = p.variants.some(
          (v) => v.color.toLowerCase().includes(q) || v.sku.toLowerCase().includes(q),
        );
        if (!matchProd && !matchVar) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.selling_price - b.selling_price);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.selling_price - a.selling_price);
    }
    return list;
  }, [activeProducts, search, typeFilter, categoryFilter, sizeFilter, inStockOnly, sortBy]);

  const cartCount = cartItems.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cartItems.reduce((s, i) => s + i.unit_price * i.quantity, 0);

  const featuredShowcase = useMemo(() => {
    const cloth = activeProducts.find((p) => p.product_type === 'clothing');
    const shoe = activeProducts.find((p) => p.product_type === 'shoes');
    return [cloth, shoe].filter((p): p is Product => Boolean(p));
  }, [activeProducts]);

  const quickSizeList =
    typeFilter === 'clothing'
      ? KIDS_AGE_QUICK_SIZES
      : typeFilter === 'shoes'
        ? KIDS_SHOE_QUICK_SIZES
        : [];

  const handleChangeType = (next: '' | ProductType) => {
    setTypeFilter(next);
    setCategoryFilter('');
    setSizeFilter('');
  };

  return (
    <div className="min-h-dvh bg-[#F5F5F3] text-[#121314]">
      {/* Announcement Strip */}
      <div className="bg-[#25687D] px-4 py-2 text-center text-xs font-medium text-white">
        {settings.announcement_bar}
      </div>

      {/* Storefront Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-[#DFDFDA] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                handleChangeType('');
                setSearch('');
              }}
              className="flex items-center gap-2.5 text-left"
            >
              <img
                src="/logo-estoukids.jpg"
                alt="Logo EstouKids"
                className="h-10 w-10 rounded-full border border-[#DFDFDA] object-cover"
              />
              <div>
                <span className="font-editorial block text-xl leading-none font-medium text-[#121314]">
                  EstouKids
                </span>
                <span className="text-[11px] text-[#5C6066]">Mode Enfants &amp; Chaussures</span>
              </div>
            </button>

            <nav aria-label="Rayons boutique" className="hidden items-center gap-1 md:flex">
              {[
                { id: '', label: 'Toute la collection' },
                { id: 'clothing', label: 'Vêtements (2A–14A)' },
                { id: 'shoes', label: 'Chaussures (EU 20–38)' },
              ].map((nav) => (
                <button
                  key={nav.id || 'all'}
                  type="button"
                  onClick={() => handleChangeType(nav.id as '' | ProductType)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    typeFilter === nav.id
                      ? 'bg-[#ECF5F8] text-[#1C5162]'
                      : 'text-[#4A4E54] hover:bg-[#F5F5F3] hover:text-[#121314]'
                  }`}
                >
                  {nav.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenOrderLookup}
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#DFDFDA] bg-white px-3 py-2 text-xs font-medium text-[#121314] hover:border-[#25687D]"
            >
              <FileText className="h-3.5 w-3.5 text-[#25687D]" aria-hidden="true" />
              <span className="hidden sm:inline">Mon reçu / Suivi</span>
            </button>

            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#DFDFDA] bg-[#F5F5F3] px-3 py-2 text-xs font-medium text-[#121314] hover:border-[#121314] hover:bg-white"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-[#5C6066]" aria-hidden="true" />
              <span className="hidden md:inline">Gestion stock</span>
            </button>

            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Ouvrir le panier (${cartCount} articles)`}
              className="studio-btn inline-flex items-center gap-2 rounded-xl bg-[#121314] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#25687D]"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {cartCount > 0 ? formatFCFA(cartSubtotal) : 'Panier'}
              </span>
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/18 px-1.5 font-mono text-[11px] font-bold tabular-nums">
                {cartCount}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Editorial Hero */}
      {!search && !typeFilter && !categoryFilter && (
        <section className="border-b border-[#DFDFDA] bg-white">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:px-8 lg:py-14">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-[#FDF2F5] px-3 py-1 text-xs font-semibold text-[#9F3853]">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Collection Enfant &amp; Bébé · Stock temps réel
              </div>
              <h1 className="font-editorial mt-4 text-4xl leading-[1.08] font-medium tracking-[-0.02em] text-[#121314] sm:text-5xl">
                Des tenues et chaussures pensées pour grandir librement.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#5C6066] sm:text-base">
                Coton bio respirant du 2 au 14 ans et chaussures souples du EU 20 au 38. Commandez en ligne en quelques secondes avec paiement à la livraison, Wave, Orange Money ou MTN MoMo et recevez votre reçu PDF vérifié.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleChangeType('clothing')}
                  className="studio-btn inline-flex items-center gap-2 rounded-xl bg-[#25687D] px-5 py-3 text-sm font-semibold text-white hover:bg-[#1C5162]"
                >
                  <Shirt className="h-4 w-4" aria-hidden="true" />
                  Explorer les vêtements
                </button>
                <button
                  type="button"
                  onClick={() => handleChangeType('shoes')}
                  className="studio-btn inline-flex items-center gap-2 rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-5 py-3 text-sm font-semibold text-[#121314] hover:border-[#121314] hover:bg-white"
                >
                  <Footprints className="h-4 w-4 text-[#25687D]" aria-hidden="true" />
                  Explorer les chaussures
                </button>
              </div>

              <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#ECECE8] pt-5 text-xs">
                <div>
                  <p className="font-semibold text-[#121314]">Paiement local</p>
                  <p className="mt-0.5 text-[#5C6066]">Livraison, Wave, OM, MoMo</p>
                </div>
                <div>
                  <p className="font-semibold text-[#121314]">Reçu officiel PDF</p>
                  <p className="mt-0.5 text-[#5C6066]">QR code instantané</p>
                </div>
                <div>
                  <p className="font-semibold text-[#121314]">Échange 7 jours</p>
                  <p className="mt-0.5 text-[#5C6066]">Simple via WhatsApp</p>
                </div>
              </div>
            </div>

            {/* Right Lookbook Cards */}
            <div className="grid grid-cols-2 gap-4 lg:col-span-6">
              {featuredShowcase.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectProduct(item)}
                  className="editorial-card group flex flex-col overflow-hidden rounded-2xl border border-[#DFDFDA] bg-[#FAFAF8] text-left"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F5F5F3]">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.name}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      />
                    ) : null}
                  </div>
                  <div className="p-4">
                    <p className="text-[11px] font-medium text-[#25687D]">{item.brand}</p>
                    <p className="mt-0.5 line-clamp-2 text-sm font-semibold text-[#121314]">
                      {item.name}
                    </p>
                    <p className="mt-2 font-mono text-sm font-bold text-[#121314] tabular-nums">
                      {formatFCFA(item.selling_price)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Main Catalog Section */}
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Search & Filter Controls */}
        <search className="rounded-2xl border border-[#DFDFDA] bg-white p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <div className="relative flex-1">
              <label htmlFor="store-search" className="visually-hidden">
                Rechercher un vêtement ou une paire de chaussures enfant
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#787D84]"
                aria-hidden="true"
              />
              <input
                id="store-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher une robe, salopette, baskets, sandales, marque…"
                autoCorrect="off"
                spellCheck={false}
                className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] py-2.5 pr-9 pl-10 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Effacer la recherche"
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-[#5C6066] hover:text-[#121314]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Mobile/Compact Type Tabs */}
            <div className="inline-flex rounded-xl bg-[#F5F5F3] p-1">
              {[
                { id: '', label: 'Tous' },
                { id: 'clothing', label: 'Vêtements' },
                { id: 'shoes', label: 'Chaussures' },
              ].map((tab) => (
                <button
                  key={tab.id || 'all'}
                  type="button"
                  onClick={() => handleChangeType(tab.id as '' | ProductType)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    typeFilter === tab.id
                      ? 'bg-white text-[#121314] shadow-2xs'
                      : 'text-[#5C6066] hover:text-[#121314]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              aria-label="Trier les articles"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-xl border border-[#DFDFDA] bg-white px-3 py-2 text-xs font-medium text-[#121314]"
            >
              <option value="featured">Nouveautés</option>
              <option value="price_asc">Prix croissant</option>
              <option value="price_desc">Prix décroissant</option>
            </select>
          </div>

          {/* Categories + Quick Size Pills */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECECE8] pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCategoryFilter('')}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  categoryFilter === ''
                    ? 'bg-[#121314] text-white'
                    : 'bg-[#F5F5F3] text-[#4A4E54] hover:text-[#121314]'
                }`}
              >
                Toutes catégories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(categoryFilter === cat ? '' : cat)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    categoryFilter === cat
                      ? 'bg-[#25687D] text-white'
                      : 'bg-[#F5F5F3] text-[#4A4E54] hover:text-[#121314]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#4A4E54]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 rounded border-[#DFDFDA] accent-[#25687D]"
              />
              En stock uniquement
            </label>
          </div>

          {quickSizeList.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#ECECE8] pt-3">
              <span className="mr-1 text-xs font-medium text-[#5C6066]">
                {typeFilter === 'shoes' ? 'Pointures EU :' : 'Tailles âge :'}
              </span>
              {quickSizeList.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setSizeFilter(sizeFilter === sz ? '' : sz)}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold transition ${
                    sizeFilter === sz
                      ? 'border-[#25687D] bg-[#25687D] text-white'
                      : 'border-[#DFDFDA] bg-white text-[#121314] hover:border-[#121314]'
                  }`}
                >
                  {sz}
                </button>
              ))}
              {sizeFilter && (
                <button
                  type="button"
                  onClick={() => setSizeFilter('')}
                  className="ml-1 text-xs font-medium text-[#25687D] hover:underline"
                >
                  Effacer
                </button>
              )}
            </div>
          )}
        </search>

        {/* Results Count */}
        <div className="mt-6 mb-4 flex items-center justify-between">
          <h2 className="font-editorial text-2xl font-medium text-[#121314]">
            {typeFilter === 'clothing'
              ? 'Vêtements enfants (2A–14A)'
              : typeFilter === 'shoes'
                ? 'Chaussures enfants (EU 20–38)'
                : 'Catalogue EstouKids'}
          </h2>
          <p className="text-xs text-[#5C6066] tabular-nums">
            {filtered.length} article{filtered.length > 1 ? 's' : ''}
          </p>
        </div>

        {/* Product Grid */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#DFDFDA] bg-white p-12 text-center">
            <p className="font-editorial text-xl text-[#121314]">
              Aucun article ne correspond à ces critères
            </p>
            <p className="mt-1 text-xs text-[#5C6066]">
              Essayez un autre mot-clé ou réinitialisez vos filtres taille et catégorie.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                handleChangeType('');
                setInStockOnly(false);
              }}
              className="studio-btn mt-4 rounded-xl bg-[#121314] px-4 py-2 text-xs font-semibold text-white"
            >
              Afficher toute la boutique
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((product) => {
              const availableVariants = product.variants.filter((v) => v.stock_quantity > 0);
              const soldOut = availableVariants.length === 0;
              return (
                <article
                  key={product.id}
                  className="editorial-card flex flex-col overflow-hidden rounded-2xl border border-[#DFDFDA] bg-white"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="relative aspect-[5/4] w-full overflow-hidden bg-[#F5F5F3] text-left"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                    <span className="absolute top-3 left-3 rounded-full bg-white/92 px-2.5 py-1 text-[11px] font-semibold text-[#121314] shadow-xs">
                      {product.category}
                    </span>
                    {soldOut ? (
                      <span className="absolute top-3 right-3 rounded-full bg-[#9F1D2C] px-2.5 py-1 text-[11px] font-semibold text-white">
                        Épuisé
                      </span>
                    ) : product.total_stock <= 10 ? (
                      <span className="absolute top-3 right-3 rounded-full bg-[#FDF8EE] px-2.5 py-1 text-[11px] font-semibold text-[#8C5311] ring-1 ring-[#E8CFA2]">
                        Stock limité
                      </span>
                    ) : null}
                  </button>

                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#25687D]">{product.brand}</p>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product)}
                          className="mt-0.5 block text-left text-base font-semibold text-[#121314] hover:text-[#25687D]"
                        >
                          {product.name}
                        </button>
                      </div>
                      <p className="shrink-0 font-mono text-base font-bold text-[#121314] tabular-nums">
                        {formatFCFA(product.selling_price)}
                      </p>
                    </div>

                    {product.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-[#5C6066]">
                        {product.description}
                      </p>
                    )}

                    {/* Quick Available Sizes Strip */}
                    <div className="mt-3.5 flex-1">
                      <p className="mb-1.5 text-[11px] font-medium text-[#5C6066]">
                        Ajout rapide par {product.product_type === 'shoes' ? 'pointure' : 'taille'} :
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {product.variants.slice(0, 7).map((v) => {
                          const out = v.stock_quantity === 0;
                          return (
                            <button
                              key={v.id}
                              type="button"
                              disabled={out}
                              onClick={() => onQuickAddVariant(product, v)}
                              title={
                                out
                                  ? `${v.size} (${v.color}) — Épuisé`
                                  : `Ajouter ${product.name} taille ${v.size} (${v.color}) au panier`
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[11px] font-semibold transition ${
                                out
                                  ? 'cursor-not-allowed border-[#ECECE8] bg-[#F5F5F3] text-[#B4B4AA] line-through'
                                  : 'border-[#DFDFDA] bg-[#FAFAF8] text-[#121314] hover:border-[#25687D] hover:bg-[#ECF5F8] hover:text-[#1C5162]'
                              }`}
                            >
                              {v.color_hex && (
                                <span
                                  className="h-2 w-2 rounded-full border border-black/15"
                                  style={{ backgroundColor: v.color_hex }}
                                  aria-hidden="true"
                                />
                              )}
                              {formatSizeLabel(v.size, product.product_type)}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={soldOut}
                      onClick={() => onSelectProduct(product)}
                      className="studio-btn mt-4 w-full rounded-xl bg-[#121314] py-2.5 text-xs font-semibold text-white hover:bg-[#25687D] disabled:opacity-45"
                    >
                      {soldOut ? 'Indisponible' : 'Choisir taille & couleur'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Clean Boutique Footer */}
      <footer className="mt-12 border-t border-[#DFDFDA] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 py-8 text-xs text-[#5C6066] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <img
              src="/logo-estoukids.jpg"
              alt="EstouKids"
              className="h-9 w-9 rounded-full border border-[#DFDFDA] object-cover"
            />
            <div>
              <p className="font-editorial text-base font-medium text-[#121314]">{settings.store_name}</p>
              <p>{settings.store_address} · {settings.instagram_handle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href={`https://wa.me/${cleanWhatsAppDigits(settings.whatsapp_phone)}?text=${encodeURIComponent(`Bonjour ${settings.store_name}, j'ai une question sur la boutique.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E8E4E] px-3 py-1.5 font-semibold text-white hover:bg-[#17723E]"
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              WhatsApp {settings.whatsapp_phone}
            </a>
            <span className="inline-flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-[#25687D]" aria-hidden="true" />
              Boutique 100&nbsp;% en ligne · Livraison Abidjan &amp; Côte d&apos;Ivoire
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#164635]" aria-hidden="true" />
              Paiement à la livraison · Wave · Orange Money · MTN MoMo
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
