import { Heart } from 'lucide-react';
import type { StoreProduct, StoreVariant } from '../types/store';
import { formatFCFA, formatSizeLabel } from '../utils/format';

interface ProductCardProps {
  product: StoreProduct;
  isFavorite: boolean;
  onToggleFavorite: (productId: number) => void;
  onOpenProduct: (product: StoreProduct) => void;
  onQuickAdd: (product: StoreProduct, variant: StoreVariant) => void;
}

export function ProductCard({
  product,
  isFavorite,
  onToggleFavorite,
  onOpenProduct,
  onQuickAdd,
}: ProductCardProps) {
  const availableVariants = product.variants.filter((v) => v.stock_quantity > 0);
  const soldOut = availableVariants.length === 0;

  const uniqueColors = Array.from(
    new Map(product.variants.map((v) => [v.color, v.color_hex])).entries(),
  );

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onOpenProduct(product);
  };

  return (
    <article className="product-card group relative flex flex-col overflow-hidden rounded-2xl border border-[#E5DDD2] bg-white">
      {/* Visual Media */}
      <div className="product-frame relative aspect-[4/4] w-full overflow-hidden bg-[#F4F0E8]">
        <a
          href={`/produit/${product.id}`}
          onClick={handleLinkClick}
          className="block h-full w-full"
          aria-label={`Voir ${product.name}`}
        >
          {product.image_url ? (
            <img
              src={product.image_url}
              alt={product.name}
              width={480}
              height={480}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-xs text-[#857870]">
              {product.name}
            </div>
          )}
        </a>

        {/* Status Pill */}
        {soldOut ? (
          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#231915]/88 px-3 py-1 text-[11px] font-semibold text-white">
            Épuisé
          </span>
        ) : product.total_stock <= 8 ? (
          <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-[#FDF7EC]/95 px-3 py-1 text-[11px] font-semibold text-[#945814] ring-1 ring-[#EAD0A4]">
            Dernières pièces
          </span>
        ) : null}

        {/* Wishlist Toggle */}
        <button
          type="button"
          onClick={() => onToggleFavorite(product.id)}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Retirer ${product.name} de mes favoris`
              : `Ajouter ${product.name} à mes favoris`
          }
          className="touch-control maison-btn absolute top-3 right-3 z-10 flex h-9 w-9 items-center justify-center rounded-full bg-white/92 text-[#231915] shadow-xs hover:bg-white"
        >
          <Heart
            className={`h-4 w-4 ${isFavorite ? 'fill-[#C8647F] text-[#C8647F]' : 'text-[#62564F]'}`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Product Body (adapts to container width via @container product-card) */}
      <div className="product-card-body flex flex-1 flex-col">
        <div className="product-card-head">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#1F6478]">{product.brand}</p>
            <h3 className="mt-0.5 text-[15px] leading-snug font-semibold text-[#231915]">
              <a
                href={`/produit/${product.id}`}
                onClick={handleLinkClick}
                className="hover:text-[#1F6478]"
              >
                {product.name}
              </a>
            </h3>
          </div>
          <p className="shrink-0 font-mono text-[15px] font-semibold text-[#231915] tabular-nums">
            {formatFCFA(product.selling_price)}
          </p>
        </div>

        {/* Color Dots */}
        {uniqueColors.length > 0 && (
          <div className="mt-2.5 flex items-center gap-1.5 text-xs text-[#62564F]">
            <span className="flex items-center gap-1" aria-hidden="true">
              {uniqueColors.slice(0, 4).map(([name, hex]) => (
                <span
                  key={name}
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: hex || '#D6C7B2' }}
                />
              ))}
            </span>
            <span className="truncate text-[11.5px]">
              {uniqueColors.map(([name]) => name).join(', ')}
            </span>
          </div>
        )}

        {/* Quick-Add Size Row */}
        <div className="mt-4 flex-1">
          <p className="mb-2 text-[11.5px] text-[#62564F]">
            Ajout rapide ({product.product_type === 'shoes' ? 'pointure' : 'taille'}) :
          </p>
          <div className="flex flex-wrap gap-1.5">
            {product.variants.slice(0, 6).map((variant) => {
              const out = variant.stock_quantity <= 0;
              return (
                <button
                  key={variant.id}
                  type="button"
                  disabled={out}
                  onClick={() => onQuickAdd(product, variant)}
                  aria-label={
                    out
                      ? `${product.name} taille ${variant.size} épuisée`
                      : `Ajouter ${product.name} taille ${variant.size} (${variant.color}) au panier`
                  }
                  className={`touch-pill maison-btn rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold ${
                    out
                      ? 'cursor-not-allowed border-[#EFE9DF] bg-[#FBF9F5] text-[#B8AEA4] line-through'
                      : 'border-[#E5DDD2] bg-[#FBF9F5] text-[#231915] hover:border-[#1F6478] hover:bg-[#EAF4F7] hover:text-[#164C5C]'
                  }`}
                >
                  {formatSizeLabel(variant.size, product.product_type)}
                </button>
              );
            })}
            {product.variants.length > 6 && (
              <a
                href={`/produit/${product.id}`}
                onClick={handleLinkClick}
                className="inline-flex items-center px-1.5 text-[11px] font-medium text-[#1F6478] hover:underline"
              >
                +{product.variants.length - 6}
              </a>
            )}
          </div>
        </div>

        <footer className="mt-4 pt-2">
          <a
            href={`/produit/${product.id}`}
            onClick={handleLinkClick}
            className={`maison-btn flex min-h-11 w-full items-center justify-center rounded-xl py-2.5 text-xs font-semibold ${
              soldOut
                ? 'border border-[#E5DDD2] bg-[#FBF9F5] text-[#857870]'
                : 'bg-[#231915] text-[#FBF9F5] hover:bg-[#1F6478]'
            }`}
          >
            {soldOut ? 'Voir la fiche article' : 'Choisir taille et couleur'}
          </a>
        </footer>
      </div>
    </article>
  );
}
