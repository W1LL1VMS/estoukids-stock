import { useEffect, useMemo, useState } from 'react';
import { Heart, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import {
  AGE_SIZES_ORDER,
  EU_SHOE_SIZES_ORDER,
  type ProductType,
  type StoreProduct,
  type StoreVariant,
} from '../types/store';

interface CatalogPageProps {
  mode: 'all' | 'clothing' | 'shoes' | 'favorites';
  initialQuery?: string;
  initialSize?: string;
  initialCategory?: string;
  products: StoreProduct[];
  favorites: Set<number>;
  loading: boolean;
  onNavigate: (path: string) => void;
  onOpenProduct: (product: StoreProduct) => void;
  onToggleFavorite: (productId: number) => void;
  onQuickAdd: (product: StoreProduct, variant: StoreVariant) => void;
}

export function CatalogPage({
  mode,
  initialQuery = '',
  initialSize = '',
  initialCategory = '',
  products,
  favorites,
  loading,
  onNavigate,
  onOpenProduct,
  onToggleFavorite,
  onQuickAdd,
}: CatalogPageProps) {
  const [search, setSearch] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState<'' | ProductType>(
    mode === 'clothing' ? 'clothing' : mode === 'shoes' ? 'shoes' : '',
  );
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [sizeFilter, setSizeFilter] = useState(initialSize);
  const [colorFilter, setColorFilter] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    setTypeFilter(mode === 'clothing' ? 'clothing' : mode === 'shoes' ? 'shoes' : '');
    setCategoryFilter(initialCategory);
    setSizeFilter(initialSize);
    setSearch(initialQuery);
    setColorFilter('');
  }, [mode, initialQuery, initialSize, initialCategory]);

  const baseProducts = useMemo(() => {
    const active = products.filter((p) => p.is_active);
    if (mode === 'favorites') {
      return active.filter((p) => favorites.has(p.id));
    }
    return active;
  }, [products, mode, favorites]);

  const scopedForFacets = useMemo(
    () => (typeFilter ? baseProducts.filter((p) => p.product_type === typeFilter) : baseProducts),
    [baseProducts, typeFilter],
  );

  const categories = useMemo(
    () =>
      Array.from(new Set(scopedForFacets.map((p) => p.category))).sort((a, b) =>
        a.localeCompare(b, 'fr'),
      ),
    [scopedForFacets],
  );

  const availableColors = useMemo(() => {
    const map = new Map<string, string | null>();
    for (const p of scopedForFacets) {
      for (const v of p.variants) {
        if (!map.has(v.color)) map.set(v.color, v.color_hex);
      }
    }
    return Array.from(map.entries())
      .map(([name, hex]) => ({ name, hex }))
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [scopedForFacets]);

  const availableSizes = useMemo(() => {
    const set = new Set<string>();
    for (const p of scopedForFacets) {
      for (const v of p.variants) {
        if (!inStockOnly || v.stock_quantity > 0) set.add(v.size);
      }
    }
    const order = [...AGE_SIZES_ORDER, ...EU_SHOE_SIZES_ORDER] as string[];
    return Array.from(set).sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b, 'fr');
    });
  }, [scopedForFacets, inStockOnly]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseProducts.filter((p) => {
      if (typeFilter && p.product_type !== typeFilter) return false;
      if (categoryFilter && p.category !== categoryFilter) return false;
      if (inStockOnly && p.total_stock <= 0) return false;
      if (sizeFilter) {
        const hasSize = p.variants.some(
          (v) => v.size.toUpperCase() === sizeFilter.toUpperCase() && (!inStockOnly || v.stock_quantity > 0),
        );
        if (!hasSize) return false;
      }
      if (colorFilter) {
        const hasColor = p.variants.some(
          (v) => v.color.toLowerCase() === colorFilter.toLowerCase(),
        );
        if (!hasColor) return false;
      }
      if (q) {
        const prodHit =
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q);
        const varHit = p.variants.some(
          (v) =>
            v.color.toLowerCase().includes(q) ||
            v.size.toLowerCase().includes(q) ||
            v.sku.toLowerCase().includes(q),
        );
        if (!prodHit && !varHit) return false;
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
  }, [baseProducts, search, typeFilter, categoryFilter, sizeFilter, colorFilter, inStockOnly, sortBy]);

  const activeFiltersCount =
    (categoryFilter ? 1 : 0) +
    (sizeFilter ? 1 : 0) +
    (colorFilter ? 1 : 0) +
    (inStockOnly ? 1 : 0);

  const resetAllFilters = () => {
    setSearch('');
    setCategoryFilter('');
    setSizeFilter('');
    setColorFilter('');
    setInStockOnly(false);
    if (mode === 'all' || mode === 'favorites') setTypeFilter('');
  };

  const title =
    mode === 'clothing'
      ? 'Vêtements enfants'
      : mode === 'shoes'
        ? 'Chaussures enfants'
        : mode === 'favorites'
          ? 'Mes coups de cœur'
          : 'Toute la boutique';

  const subtitle =
    mode === 'clothing'
      ? 'Du 0-3M au 14 ans — matières respirantes pour l’école, les sorties et les cérémonies.'
      : mode === 'shoes'
        ? 'Du EU 20 au 38 — premiers pas à scratch, sandales cuir et baskets souples.'
        : mode === 'favorites'
          ? 'Retrouvez ici les modèles que vous avez mis de côté.'
          : 'Explorez l’ensemble du catalogue EstouKids synchronisé en temps réel avec la boutique.';

  const filtersPanel = (
    <div className="space-y-6">
      {/* Rayon switcher (only on /boutique and /favoris) */}
      {(mode === 'all' || mode === 'favorites') && (
        <div>
          <h2 className="text-xs font-semibold text-[#231915]">Rayon</h2>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[
              { id: '', label: 'Tout voir' },
              { id: 'clothing', label: 'Vêtements' },
              { id: 'shoes', label: 'Chaussures' },
            ].map((tab) => (
              <button
                key={tab.id || 'all'}
                type="button"
                onClick={() => {
                  setTypeFilter(tab.id as '' | ProductType);
                  setCategoryFilter('');
                  setSizeFilter('');
                }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                  typeFilter === tab.id
                    ? 'bg-[#1F6478] text-white'
                    : 'border border-[#E5DDD2] bg-white text-[#62564F] hover:border-[#231915] hover:text-[#231915]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Categories */}
      {categories.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-[#231915]">Catégories</h2>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('')}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                !categoryFilter
                  ? 'bg-[#231915] text-white'
                  : 'border border-[#E5DDD2] bg-white text-[#62564F] hover:text-[#231915]'
              }`}
            >
              Toutes
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(categoryFilter === cat ? '' : cat)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  categoryFilter === cat
                    ? 'bg-[#1F6478] text-white'
                    : 'border border-[#E5DDD2] bg-white text-[#62564F] hover:border-[#231915] hover:text-[#231915]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Size Matrix */}
      {availableSizes.length > 0 && (
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold text-[#231915]">
              {typeFilter === 'shoes' ? 'Pointures (EU)' : 'Tailles & pointures'}
            </h2>
            {sizeFilter && (
              <button
                type="button"
                onClick={() => setSizeFilter('')}
                className="text-xs font-medium text-[#1F6478] hover:underline"
              >
                Effacer
              </button>
            )}
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {availableSizes.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setSizeFilter(sizeFilter === sz ? '' : sz)}
                className={`touch-pill rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition ${
                  sizeFilter.toUpperCase() === sz.toUpperCase()
                    ? 'border-[#1F6478] bg-[#1F6478] text-white'
                    : 'border-[#E5DDD2] bg-white text-[#231915] hover:border-[#231915]'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Colors */}
      {availableColors.length > 0 && (
        <div>
          <h2 className="text-xs font-semibold text-[#231915]">Couleurs</h2>
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {availableColors.slice(0, 14).map((c) => {
              const active = colorFilter.toLowerCase() === c.name.toLowerCase();
              return (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => setColorFilter(active ? '' : c.name)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'border-[#231915] bg-[#231915] text-white'
                      : 'border-[#E5DDD2] bg-white text-[#62564F] hover:border-[#231915] hover:text-[#231915]'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-black/15"
                    style={{ backgroundColor: c.hex || '#D6C7B2' }}
                    aria-hidden="true"
                  />
                  {c.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Availability Toggle */}
      <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#E5DDD2] bg-white px-3.5 py-3 text-xs font-medium text-[#231915]">
        <span>En stock uniquement</span>
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => setInStockOnly(e.target.checked)}
          className="h-4 w-4 rounded border-[#D8CEC0] accent-[#1F6478]"
        />
      </label>

      {activeFiltersCount > 0 && (
        <button
          type="button"
          onClick={resetAllFilters}
          className="w-full rounded-xl border border-[#E5DDD2] bg-[#F2ECE3] py-2.5 text-xs font-semibold text-[#231915] hover:border-[#231915]"
        >
          Réinitialiser les filtres ({activeFiltersCount})
        </button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Collection Header */}
      <div className="border-b border-[#E5DDD2] pb-8">
        <h1 className="font-editorial section-display font-medium text-[#231915]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-[#62564F]">{subtitle}</p>

        {/* Search + Sort Bar */}
        <search className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-md">
            <label htmlFor="catalog-search" className="visually-hidden">
              Rechercher dans cette collection
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#857870]"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un modèle, une couleur, une taille…"
              className="w-full rounded-full border border-[#E5DDD2] bg-white py-2.5 pr-9 pl-10 text-sm text-[#231915] focus:border-[#1F6478]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Effacer la recherche"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-full p-1 text-[#62564F] hover:text-[#231915]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              aria-expanded={mobileFiltersOpen}
              className="touch-control inline-flex items-center gap-2 rounded-full border border-[#E5DDD2] bg-white px-4 py-2.5 text-xs font-semibold text-[#231915] lg:hidden"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-[#1F6478]" aria-hidden="true" />
              Filtres{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
            </button>

            <p className="hidden text-xs text-[#62564F] tabular-nums sm:block">
              {filtered.length} article{filtered.length > 1 ? 's' : ''}
            </p>

            <select
              aria-label="Trier les articles"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="rounded-full border border-[#E5DDD2] bg-white px-4 py-2.5 text-xs font-medium text-[#231915]"
            >
              <option value="featured">Nouveautés</option>
              <option value="price_asc">Prix croissant</option>
              <option value="price_desc">Prix décroissant</option>
            </select>
          </div>
        </search>

        {/* Mobile Collapsible Filters */}
        {mobileFiltersOpen && (
          <div className="mt-5 rounded-2xl border border-[#E5DDD2] bg-[#F2ECE3]/65 p-5 lg:hidden">
            {filtersPanel}
          </div>
        )}
      </div>

      {/* Main Grid with Desktop Filter Rail */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside aria-label="Filtres produits" className="hidden lg:col-span-3 lg:block">
          <div className="sticky top-28 rounded-2xl border border-[#E5DDD2] bg-[#F2ECE3]/55 p-5">
            {filtersPanel}
          </div>
        </aside>

        <div className="lg:col-span-9">
          {loading && filtered.length === 0 ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3" aria-busy="true">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-96 animate-pulse rounded-2xl border border-[#E5DDD2] bg-[#F2ECE3]/60"
                />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-[#E5DDD2] bg-white px-6 py-16 text-center">
              {mode === 'favorites' && favorites.size === 0 ? (
                <>
                  <Heart className="mx-auto h-8 w-8 text-[#C8647F]" aria-hidden="true" />
                  <h2 className="font-editorial mt-4 text-2xl font-medium text-[#231915]">
                    Vous n&apos;avez pas encore de favoris
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-[#62564F]">
                    Touchez le cœur sur les vêtements ou chaussures qui vous plaisent pour les retrouver facilement ici.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/boutique')}
                    className="maison-btn mt-6 rounded-full bg-[#1F6478] px-6 py-3 text-xs font-semibold text-white hover:bg-[#164C5C]"
                  >
                    Explorer la boutique
                  </button>
                </>
              ) : (
                <>
                  <h2 className="font-editorial text-2xl font-medium text-[#231915]">
                    Aucun article ne correspond à ces critères
                  </h2>
                  <p className="mx-auto mt-2 max-w-sm text-sm text-[#62564F]">
                    Essayez de retirer un filtre de taille ou de couleur pour voir les modèles disponibles.
                  </p>
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="maison-btn mt-6 rounded-full bg-[#231915] px-6 py-3 text-xs font-semibold text-white hover:bg-[#1F6478]"
                  >
                    Afficher toute la collection
                  </button>
                </>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {filtered.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isFavorite={favorites.has(product.id)}
                  onToggleFavorite={onToggleFavorite}
                  onOpenProduct={onOpenProduct}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
