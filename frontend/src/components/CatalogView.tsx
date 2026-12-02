import { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Footprints,
  LayoutGrid,
  List,
  Plus,
  RotateCcw,
  Search,
  Shirt,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type {
  CatalogMetadata,
  Product,
  ProductType,
  Variant,
} from '../types/inventory';
import {
  AGE_CLOTHING_SIZES,
  AGE_SHOE_SIZES,
  CLOTHING_SIZES,
  SHOE_SIZES,
} from '../types/inventory';
import type { ProductQueryParams } from '../services/api';
import {
  formatFCFA,
  formatSizeLabel,
  productTypeLabel,
  stockStatusMeta,
} from '../utils/format';

interface CatalogViewProps {
  products: Product[];
  metadata: CatalogMetadata;
  filters: ProductQueryParams;
  loading: boolean;
  onChangeFilters: (next: ProductQueryParams) => void;
  onResetFilters: () => void;
  onOpenProduct: (productId: number) => void;
  onOpenNewProduct: () => void;
  onQuickMovement: (product: Product, variant: Variant) => void;
}

function sortVariantsBySize(variants: Variant[], type: ProductType): Variant[] {
  const order: readonly string[] =
    type === 'clothing'
      ? [...AGE_CLOTHING_SIZES, ...CLOTHING_SIZES]
      : [...AGE_SHOE_SIZES, ...SHOE_SIZES];
  return [...variants].sort((a, b) => {
    const ia = order.indexOf(a.size);
    const ib = order.indexOf(b.size);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.size.localeCompare(b.size, 'fr', { numeric: true });
  });
}

function groupVariantsByColor(product: Product) {
  const groups = new Map<
    string,
    { color: string; colorHex: string | null; variants: Variant[] }
  >();
  for (const variant of product.variants) {
    const key = variant.color;
    const existing = groups.get(key);
    if (existing) {
      existing.variants.push(variant);
    } else {
      groups.set(key, {
        color: variant.color,
        colorHex: variant.color_hex,
        variants: [variant],
      });
    }
  }
  return Array.from(groups.values()).map((g) => ({
    ...g,
    variants: sortVariantsBySize(g.variants, product.product_type),
  }));
}

export function CatalogView({
  products,
  metadata,
  filters,
  loading,
  onChangeFilters,
  onResetFilters,
  onOpenProduct,
  onOpenNewProduct,
  onQuickMovement,
}: CatalogViewProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.product_type) count++;
    if (filters.category) count++;
    if (filters.brand) count++;
    if (filters.size) count++;
    if (filters.color) count++;
    if (filters.stock_status) count++;
    return count;
  }, [filters]);

  const totalDisplayedUnits = useMemo(
    () => products.reduce((sum, p) => sum + p.total_stock, 0),
    [products],
  );
  const totalDisplayedVariants = useMemo(
    () => products.reduce((sum, p) => sum + p.variants.length, 0),
    [products],
  );

  const handleTypeSwitch = (nextType: ProductType | '') => {
    let nextSize = filters.size || '';
    if (
      nextType === 'clothing' &&
      nextSize &&
      !(CLOTHING_SIZES as readonly string[]).includes(nextSize) &&
      !(AGE_CLOTHING_SIZES as readonly string[]).includes(nextSize)
    ) {
      nextSize = '';
    }
    if (
      nextType === 'shoes' &&
      nextSize &&
      !(SHOE_SIZES as readonly string[]).includes(nextSize) &&
      !(AGE_SHOE_SIZES as readonly string[]).includes(nextSize)
    ) {
      nextSize = '';
    }
    onChangeFilters({ ...filters, product_type: nextType, size: nextSize });
  };

  return (
    <div className="space-y-7">
      {/* Editorial Header */}
      <header className="flex flex-col gap-4 border-b border-[#DFDFDA] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-[2rem] leading-[1.08] font-medium tracking-[-0.02em] text-[#121314] sm:text-[2.4rem]">
            Catalogue produits
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-[#5C6066] tabular-nums">
            <span>
              <strong className="font-semibold text-[#121314]">{products.length}</strong>{' '}
              référence{products.length > 1 ? 's' : ''}
            </span>
            <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
            <span>
              <strong className="font-semibold text-[#121314]">{totalDisplayedVariants}</strong> SKU
            </span>
            <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
            <span>
              <strong className="font-semibold text-[#121314]">{totalDisplayedUnits}</strong> unités en stock
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
          <div
            className="inline-flex rounded-lg border border-[#DFDFDA] bg-[#ECECE8] p-0.5"
            role="group"
            aria-label="Mode d'affichage du catalogue"
          >
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-pressed={viewMode === 'grid'}
              className={`studio-btn inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium ${
                viewMode === 'grid'
                  ? 'bg-white text-[#121314] shadow-[0_1px_2px_rgba(18,19,20,0.08)]'
                  : 'text-[#5C6066] hover:text-[#121314]'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              Galerie
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`studio-btn inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium ${
                viewMode === 'table'
                  ? 'bg-white text-[#121314] shadow-[0_1px_2px_rgba(18,19,20,0.08)]'
                  : 'text-[#5C6066] hover:text-[#121314]'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Registre SKU
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenNewProduct}
            className="studio-btn inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#121314] px-4 text-xs font-medium text-white hover:bg-[#164635] sm:flex-none"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Ajouter un article
          </button>
        </div>
      </header>

      {/* Search & Multi-Criteria Filter Bar */}
      <search className="rounded-xl border border-[#DFDFDA] bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Instant SKU / Name Search */}
          <div className="relative flex-1">
            <label htmlFor="catalog-search" className="visually-hidden">
              Rechercher par code SKU, nom, marque ou couleur
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#787D84]"
              aria-hidden="true"
            />
            <input
              id="catalog-search"
              name="search"
              type="search"
              value={filters.search ?? ''}
              onChange={(e) => onChangeFilters({ ...filters, search: e.target.value })}
              placeholder="Rechercher un SKU, un modèle, une marque ou une teinte…"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="h-11 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] pr-10 pl-10 text-[13.5px] text-[#121314] placeholder:text-[#787D84] transition focus:border-[#121314] focus:bg-white"
            />
            {filters.search && (
              <button
                type="button"
                onClick={() => onChangeFilters({ ...filters, search: '' })}
                aria-label="Effacer la recherche"
                className="absolute top-1/2 right-2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-[#5C6066] hover:bg-[#ECECE8] hover:text-[#121314]"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Product Type Segmented Control */}
          <div
            className="grid w-full shrink-0 grid-cols-3 rounded-lg border border-[#DFDFDA] bg-[#F5F5F3] p-0.5 sm:inline-flex sm:w-auto"
            role="group"
            aria-label="Filtrer par univers produit"
          >
            {[
              { id: '', label: 'Tous', icon: null },
              { id: 'clothing', label: 'Vêtements', icon: Shirt },
              { id: 'shoes', label: 'Chaussures', icon: Footprints },
            ].map((item) => {
              const Icon = item.icon;
              const active = (filters.product_type || '') === item.id;
              return (
                <button
                  key={item.id || 'all'}
                  type="button"
                  onClick={() => handleTypeSwitch(item.id as ProductType | '')}
                  className={`studio-btn inline-flex h-10 items-center justify-center gap-1.5 rounded-md px-2 text-[11.5px] font-medium min-[360px]:px-3.5 min-[360px]:text-xs ${
                    active
                      ? 'bg-white text-[#121314] shadow-[0_1px_2px_rgba(18,19,20,0.08)]'
                      : 'text-[#5C6066] hover:text-[#121314]'
                  }`}
                >
                  {Icon && (
                    <Icon
                      className="hidden h-3.5 w-3.5 shrink-0 min-[360px]:block"
                      aria-hidden="true"
                    />
                  )}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Secondary Filter Selects */}
        <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-[#ECECE8] pt-3.5 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label
              htmlFor="filter-category"
              className="mb-1.5 block text-[11.5px] font-medium text-[#5C6066]"
            >
              Catégorie
            </label>
            <select
              id="filter-category"
              value={filters.category ?? ''}
              onChange={(e) => onChangeFilters({ ...filters, category: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs font-medium text-[#121314] transition hover:border-[#B8B8B0] focus:border-[#121314]"
            >
              <option value="">Toutes les catégories</option>
              {metadata.categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-brand"
              className="mb-1.5 block text-[11.5px] font-medium text-[#5C6066]"
            >
              Maison / Marque
            </label>
            <select
              id="filter-brand"
              value={filters.brand ?? ''}
              onChange={(e) => onChangeFilters({ ...filters, brand: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs font-medium text-[#121314] transition hover:border-[#B8B8B0] focus:border-[#121314]"
            >
              <option value="">Toutes les marques</option>
              {metadata.brands.map((brand) => (
                <option key={brand} value={brand}>
                  {brand}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-size"
              className="mb-1.5 block text-[11.5px] font-medium text-[#5C6066]"
            >
              Taille / Âge / Pointure
            </label>
            <select
              id="filter-size"
              value={filters.size ?? ''}
              onChange={(e) => onChangeFilters({ ...filters, size: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs font-medium text-[#121314] transition hover:border-[#B8B8B0] focus:border-[#121314]"
            >
              <option value="">Toutes tailles &amp; âges</option>
              <optgroup label="Par âge (Bébé &amp; Enfant)">
                {(filters.product_type === 'shoes' ? AGE_SHOE_SIZES : AGE_CLOTHING_SIZES).map(
                  (s) => (
                    <option key={`age-${s}`} value={s}>
                      Âge {s}
                    </option>
                  ),
                )}
              </optgroup>
              {filters.product_type !== 'shoes' && (
                <optgroup label="Vêtements EU (XS – XXL)">
                  {CLOTHING_SIZES.map((s) => (
                    <option key={`cl-${s}`} value={s}>
                      Taille {s}
                    </option>
                  ))}
                </optgroup>
              )}
              {filters.product_type !== 'clothing' && (
                <optgroup label="Chaussures EU (18 – 46)">
                  {SHOE_SIZES.map((s) => (
                    <option key={`sh-${s}`} value={s}>
                      Pointure EU {s}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="filter-status"
              className="mb-1.5 block text-[11.5px] font-medium text-[#5C6066]"
            >
              Disponibilité
            </label>
            <select
              id="filter-status"
              value={filters.stock_status ?? ''}
              onChange={(e) => onChangeFilters({ ...filters, stock_status: e.target.value })}
              className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs font-medium text-[#121314] transition hover:border-[#B8B8B0] focus:border-[#121314]"
            >
              <option value="">Tous les statuts</option>
              <option value="alert">Alertes (critique + rupture)</option>
              <option value="out_of_stock">Rupture uniquement</option>
              <option value="low_stock">Stock critique uniquement</option>
              <option value="in_stock">Stock sain uniquement</option>
            </select>
          </div>

          <div className="flex items-end">
            <button
              type="button"
              disabled={activeFilterCount === 0 && !filters.search}
              onClick={onResetFilters}
              className="studio-btn inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3 text-xs font-medium text-[#5C6066] hover:border-[#121314] hover:bg-white hover:text-[#121314] disabled:opacity-45"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Réinitialiser {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
            </button>
          </div>
        </div>
      </search>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-[460px] animate-pulse rounded-xl border border-[#DFDFDA] bg-white"
            />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-[#DFDFDA] bg-white px-6 py-16 text-center">
          <SlidersHorizontal className="mx-auto h-8 w-8 text-[#787D84]" aria-hidden="true" />
          <h2 className="font-editorial mt-4 text-2xl font-medium text-[#121314]">
            Aucune référence ne correspond
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#5C6066]">
            Ajustez votre recherche ou réinitialisez les filtres pour afficher l&apos;ensemble du catalogue.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="studio-btn mt-5 inline-flex h-10 items-center rounded-lg bg-[#121314] px-4 text-xs font-medium text-white hover:bg-[#164635]"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {products.map((product) => {
            const hasOut = product.out_of_stock_variants > 0;
            const hasLow = product.low_stock_variants > 0;
            const colorGroups = groupVariantsByColor(product);
            const isShoes = product.product_type === 'shoes';

            return (
              <article
                key={product.id}
                className="editorial-card group flex flex-col overflow-hidden rounded-xl border border-[#DFDFDA] bg-white"
              >
                {/* Studio Visual Frame — 5:4 ratio matches lookbook & 400x320 product sheets cleanly */}
                <div className="relative aspect-[5/4] w-full overflow-hidden border-b border-[#ECECE8] bg-[#F3F2EE]">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.id)}
                    aria-label={`Ouvrir la fiche de ${product.name}`}
                    className="block h-full w-full text-left"
                  >
                    {product.image_url ? (
                      <img
                        src={product.image_url}
                        alt={product.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#8E9298]">
                        {isShoes ? (
                          <Footprints className="h-11 w-11 stroke-[1.4]" />
                        ) : (
                          <Shirt className="h-11 w-11 stroke-[1.4]" />
                        )}
                      </div>
                    )}
                  </button>

                  {/* Top-right Discreet Critical Stock Badges (never colliding with top-left brand stamp) */}
                  {(hasOut || hasLow) && (
                    <div className="pointer-events-none absolute top-3 right-3 flex flex-col items-end gap-1.5">
                      {hasOut && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#EEC4C9] bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#9F1D2C] shadow-[0_2px_8px_rgba(18,19,20,0.06)] backdrop-blur-sm tabular-nums">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#9F1D2C]" aria-hidden="true" />
                          {product.out_of_stock_variants} rupture{product.out_of_stock_variants > 1 ? 's' : ''}
                        </span>
                      )}
                      {hasLow && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8CFA2] bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-[#8C5311] shadow-[0_2px_8px_rgba(18,19,20,0.06)] backdrop-blur-sm tabular-nums">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#B9701A]" aria-hidden="true" />
                          {product.low_stock_variants} critique{product.low_stock_variants > 1 ? 's' : ''}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Subtle quick-open pill revealed on hover */}
                  <div className="pointer-events-none absolute right-3 bottom-3 translate-y-1 opacity-0 transition duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#DFDFDA] bg-white/95 px-2.5 py-1 text-[11px] font-medium text-[#121314] shadow-xs backdrop-blur-sm">
                      Fiche produit
                      <ArrowUpRight className="h-3 w-3 text-[#164635]" aria-hidden="true" />
                    </span>
                  </div>
                </div>

                {/* Editorial Card Content */}
                <div className="flex flex-1 flex-col p-5">
                  {/* Top Meta + Pricing Split */}
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-1.5 text-[12px]">
                        <span className="font-semibold text-[#121314]">{product.brand}</span>
                        <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
                        <span className="text-[#5C6066]">{product.category}</span>
                      </div>
                      <h2 className="mt-1">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(product.id)}
                          className="font-editorial block text-left text-[1.28rem] leading-[1.2] font-medium tracking-[-0.015em] text-[#121314] transition-colors hover:text-[#164635]"
                        >
                          {product.name}
                        </button>
                      </h2>
                    </div>

                    <div className="shrink-0 text-right tabular-nums">
                      <div className="font-mono text-[15px] font-semibold text-[#121314]">
                        {formatFCFA(product.selling_price)}
                      </div>
                      <div className="mt-0.5 text-[11px] font-medium text-[#164635]">
                        +{product.margin_rate}% marge
                      </div>
                    </div>
                  </div>

                  {/* Subtle Purchase Price & Colorways Line */}
                  <div className="mt-2.5 flex items-baseline justify-between gap-3 text-[11.5px] text-[#5C6066]">
                    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                      {colorGroups.map((cg) => (
                        <span key={cg.color} className="inline-flex items-center gap-1.5">
                          {cg.colorHex && (
                            <span
                              className="h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-black/15"
                              style={{ backgroundColor: cg.colorHex }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{cg.color}</span>
                        </span>
                      ))}
                    </div>
                    <span className="shrink-0 font-mono text-[11px] text-[#787D84] tabular-nums">
                      Achat {formatFCFA(product.purchase_price)}
                    </span>
                  </div>

                  {/* Structured Size / Age / Shoe Size Matrix */}
                  <div className="mt-4 flex-1 border-t border-[#ECECE8] pt-3.5">
                    <div className="mb-2.5 flex items-center justify-between text-[11.5px]">
                      <span className="font-medium text-[#5C6066]">
                        {product.size_system === 'age'
                          ? 'Tailles par âge'
                          : isShoes
                            ? 'Pointures EU'
                            : 'Tailles EU (XS–XXL)'}
                      </span>
                      <span className="font-mono font-medium text-[#121314] tabular-nums">
                        {product.total_stock} u.
                      </span>
                    </div>

                    <div className="space-y-3">
                      {colorGroups.map((cg) => (
                        <div key={cg.color}>
                          {colorGroups.length > 1 && (
                            <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[#5C6066]">
                              {cg.colorHex && (
                                <span
                                  className="h-2 w-2 rounded-full ring-1 ring-black/15"
                                  style={{ backgroundColor: cg.colorHex }}
                                  aria-hidden="true"
                                />
                              )}
                              <span>{cg.color}</span>
                            </div>
                          )}

                          <div
                            className={`grid gap-1.5 ${
                              isShoes ? 'grid-cols-5 sm:grid-cols-6' : 'grid-cols-4 sm:grid-cols-6'
                            }`}
                          >
                            {cg.variants.map((variant) => {
                              const status = stockStatusMeta(variant.stock_status);
                              const isOut = variant.stock_status === 'out_of_stock';
                              const isLow = variant.stock_status === 'low_stock';
                              const isSearchMatch =
                                Boolean(filters.search) &&
                                variant.sku
                                  .toLowerCase()
                                  .includes(filters.search!.trim().toLowerCase());

                              return (
                                <button
                                  key={variant.id}
                                  type="button"
                                  onClick={() => onQuickMovement(product, variant)}
                                  title={`${variant.sku} — ${variant.color} (${formatSizeLabel(variant.size, product.product_type)}) : ${variant.stock_quantity} en stock (seuil ${variant.min_stock_threshold}). Cliquer pour saisir un mouvement.`}
                                  className={`size-cell relative flex flex-col items-center justify-center rounded-lg border py-1.5 text-center ${status.cellClass} ${
                                    isSearchMatch ? 'ring-2 ring-[#164635] ring-offset-1' : ''
                                  }`}
                                >
                                  {(isOut || isLow) && (
                                    <span
                                      className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${status.dotClass}`}
                                      aria-hidden="true"
                                    />
                                  )}
                                  <span
                                    className={`font-mono text-[10.5px] leading-none font-medium ${
                                      isOut ? 'line-through opacity-75' : 'text-[#5C6066]'
                                    }`}
                                  >
                                    {variant.size}
                                  </span>
                                  <span className="mt-1 font-mono text-[12px] leading-none font-semibold tabular-nums">
                                    {variant.stock_quantity}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Quiet Editorial Footer */}
                  <footer className="mt-5 flex items-center justify-between border-t border-[#ECECE8] pt-3.5">
                    <span className="inline-flex items-center gap-1.5 text-[11.5px] text-[#5C6066] tabular-nums">
                      {isShoes ? (
                        <Footprints className="h-3.5 w-3.5 text-[#787D84]" aria-hidden="true" />
                      ) : (
                        <Shirt className="h-3.5 w-3.5 text-[#787D84]" aria-hidden="true" />
                      )}
                      {productTypeLabel(product.product_type)}
                      <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
                      <span className="font-mono">{product.variants.length} SKU</span>
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenProduct(product.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#121314] transition-colors hover:text-[#164635]"
                    >
                      Gérer les variantes
                      <ArrowUpRight
                        className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </button>
                  </footer>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Dense Editorial SKU Ledger Table */
        <div className="overflow-hidden rounded-xl border border-[#DFDFDA] bg-white">
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Registre complet des SKU en stock"
          >
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DFDFDA] bg-[#F7F7F5] text-[11px] font-semibold text-[#5C6066]">
                  <th className="py-3.5 pr-3 pl-5">Code SKU</th>
                  <th className="px-3 py-3.5">Article</th>
                  <th className="px-3 py-3.5">Univers</th>
                  <th className="px-3 py-3.5">Teinte &amp; Taille</th>
                  <th className="px-3 py-3.5 text-right">Tarif vente / achat</th>
                  <th className="px-3 py-3.5 text-right">Stock / Seuil</th>
                  <th className="px-3 py-3.5">Statut</th>
                  <th className="py-3.5 pr-5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8]">
                {products.flatMap((product) =>
                  product.variants.map((variant) => {
                    const st = stockStatusMeta(variant.stock_status);
                    return (
                      <tr key={variant.id} className="transition-colors hover:bg-[#FAFAF8]">
                        <td className="py-3 pr-3 pl-5 font-mono text-[11px] font-medium text-[#121314]">
                          {variant.sku}
                        </td>
                        <td className="px-3 py-3">
                          <button
                            type="button"
                            onClick={() => onOpenProduct(product.id)}
                            className="text-left text-[13px] font-semibold text-[#121314] transition-colors hover:text-[#164635]"
                          >
                            {product.name}
                          </button>
                          <p className="text-[11px] text-[#5C6066]">
                            {product.brand} / {product.category}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-[#5C6066]">
                          {productTypeLabel(product.product_type)}
                        </td>
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            {variant.color_hex && (
                              <span
                                className="h-3 w-3 rounded-full ring-1 ring-black/15"
                                style={{ backgroundColor: variant.color_hex }}
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-[#121314]">{variant.color}</span>
                            <span className="rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#121314]">
                              {formatSizeLabel(variant.size, product.product_type)}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums">
                          <span className="font-semibold text-[#121314]">
                            {formatFCFA(variant.selling_price)}
                          </span>
                          <span className="block text-[10.5px] text-[#787D84]">
                            {formatFCFA(variant.purchase_price)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right font-mono font-semibold text-[#121314] tabular-nums">
                          {variant.stock_quantity}
                          <span className="font-normal text-[#787D84]">
                            {' '}
                            / {variant.min_stock_threshold}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.badgeClass}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`} aria-hidden="true" />
                            {st.label}
                          </span>
                        </td>
                        <td className="py-3 pr-5 pl-3 text-right">
                          <button
                            type="button"
                            onClick={() => onQuickMovement(product, variant)}
                            className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#DFDFDA] bg-white px-2.5 py-1.5 text-[11.5px] font-medium text-[#121314] hover:border-[#121314]"
                          >
                            <ArrowLeftRight className="h-3 w-3 text-[#5C6066]" aria-hidden="true" />
                            Mouvement
                          </button>
                        </td>
                      </tr>
                    );
                  }),
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
