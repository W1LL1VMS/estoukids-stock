import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Ruler,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import type { StoreProduct, StoreSettings, StoreVariant } from '../types/store';
import { formatFCFA, formatSizeLabel } from '../utils/format';
import { buildProductInquiryWhatsAppUrl } from '../utils/whatsapp';

interface ProductDetailPageProps {
  product: StoreProduct | null;
  allProducts: StoreProduct[];
  settings: StoreSettings;
  favorites: Set<number>;
  onNavigate: (path: string) => void;
  onOpenProduct: (product: StoreProduct) => void;
  onToggleFavorite: (productId: number) => void;
  onAddToCart: (product: StoreProduct, variant: StoreVariant, quantity: number) => void;
}

export function ProductDetailPage({
  product,
  allProducts,
  settings,
  favorites,
  onNavigate,
  onOpenProduct,
  onToggleFavorite,
  onAddToCart,
}: ProductDetailPageProps) {
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);

  const colorOptions = useMemo(() => {
    if (!product) return [];
    const map = new Map<string, string | null>();
    for (const v of product.variants) {
      if (!map.has(v.color)) map.set(v.color, v.color_hex);
    }
    return Array.from(map.entries()).map(([name, hex]) => ({ name, hex }));
  }, [product]);

  const variantsForColor = useMemo(() => {
    if (!product) return [];
    return product.variants.filter((v) => v.color === selectedColor);
  }, [product, selectedColor]);

  const activeVariant = useMemo(
    () => variantsForColor.find((v) => v.id === selectedVariantId) ?? null,
    [variantsForColor, selectedVariantId],
  );

  useEffect(() => {
    if (!product) return;
    const firstInStock = product.variants.find((v) => v.stock_quantity > 0) ?? product.variants[0];
    if (firstInStock) {
      setSelectedColor(firstInStock.color);
      setSelectedVariantId(firstInStock.id);
    } else {
      setSelectedColor('');
      setSelectedVariantId(null);
    }
    setQuantity(1);
  }, [product?.id]);

  const related = useMemo(() => {
    if (!product) return [];
    return allProducts
      .filter((p) => p.is_active && p.id !== product.id && p.product_type === product.product_type)
      .slice(0, 4);
  }, [allProducts, product]);

  if (!product) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-20 text-center">
        <h1 className="font-editorial text-3xl font-medium text-[#231915]">Article introuvable</h1>
        <p className="mt-2 text-sm text-[#62564F]">
          Cet article n&apos;est plus disponible dans notre catalogue actuel.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('/boutique')}
          className="maison-btn mt-6 rounded-full bg-[#1F6478] px-6 py-3 text-xs font-semibold text-white hover:bg-[#164C5C]"
        >
          Retourner à la boutique
        </button>
      </div>
    );
  }

  const handleSelectColor = (color: string) => {
    setSelectedColor(color);
    const subset = product.variants.filter((v) => v.color === color);
    const nextVar = subset.find((v) => v.stock_quantity > 0) ?? subset[0] ?? null;
    setSelectedVariantId(nextVar?.id ?? null);
    setQuantity(1);
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${product.name} — ${settings.store_name}`,
          text: `${product.name} (${formatFCFA(product.selling_price)}) sur ${settings.store_name}`,
          url: shareUrl,
        });
        return;
      } catch {
        // user cancelled share
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // ignore
    }
  };

  const isFav = favorites.has(product.id);
  const price = activeVariant?.selling_price ?? product.selling_price;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Breadcrumb */}
      <nav aria-label="Fil d'Ariane" className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() =>
            onNavigate(product.product_type === 'shoes' ? '/chaussures' : '/vetements')
          }
          className="inline-flex items-center gap-2 text-xs font-medium text-[#62564F] hover:text-[#1F6478]"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Retour aux {product.product_type === 'shoes' ? 'chaussures' : 'vêtements'}
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#231915] hover:border-[#1F6478]"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#1D5A44]" aria-hidden="true" />
                Lien copié
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5 text-[#1F6478]" aria-hidden="true" />
                Partager
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(product.id)}
            aria-pressed={isFav}
            aria-label={isFav ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#E5DDD2] bg-white hover:border-[#C8647F]"
          >
            <Heart
              className={`h-4 w-4 ${isFav ? 'fill-[#C8647F] text-[#C8647F]' : 'text-[#62564F]'}`}
              aria-hidden="true"
            />
          </button>
        </div>
      </nav>

      {/* Product Main Layout — dual-pane on unfolded Fold/iPhone Duo, top/bottom Flex Mode on Flip */}
      <div className="fold-dual-pane fold-flex-split grid grid-cols-1 gap-8 md:grid-cols-12 lg:gap-10">
        {/* Left / Top Gallery */}
        <div className="fold-flex-media md:col-span-6">
          <div className="overflow-hidden rounded-[1.5rem] border border-[#E5DDD2] bg-[#F4F0E8]">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                width={800}
                height={800}
                fetchPriority="high"
                className="aspect-[4/4] w-full object-cover"
              />
            ) : (
              <div className="flex aspect-[4/4] items-center justify-center text-sm text-[#857870]">
                {product.name}
              </div>
            )}
          </div>
        </div>

        {/* Right / Bottom Purchase Column */}
        <div className="fold-flex-controls md:col-span-6">
          <p className="text-xs font-semibold text-[#1F6478]">
            {product.brand} · {product.category}
          </p>
          <h1 className="font-editorial mt-2 text-3xl leading-tight font-medium text-[#231915] sm:text-4xl">
            {product.name}
          </h1>

          <p className="mt-4 font-mono text-2xl font-bold text-[#231915] tabular-nums">
            {formatFCFA(price)}
          </p>

          {product.description && (
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-[#62564F]">
              {product.description}
            </p>
          )}

          {/* Color Selection */}
          <div className="mt-7">
            <p className="text-xs font-semibold text-[#231915]">
              Couleur : <span className="font-normal text-[#62564F]">{selectedColor}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {colorOptions.map((c) => {
                const active = c.name === selectedColor;
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => handleSelectColor(c.name)}
                    className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium transition ${
                      active
                        ? 'border-[#231915] bg-[#231915] text-white'
                        : 'border-[#E5DDD2] bg-white text-[#231915] hover:border-[#231915]'
                    }`}
                  >
                    {c.hex && (
                      <span
                        className="h-3.5 w-3.5 rounded-full border border-black/15"
                        style={{ backgroundColor: c.hex }}
                        aria-hidden="true"
                      />
                    )}
                    {c.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Size Selection */}
          <div className="mt-7">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#231915]">
                {product.product_type === 'shoes'
                  ? 'Choisir la pointure enfant'
                  : 'Choisir la taille enfant'}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/guide-des-tailles')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1F6478] hover:underline"
              >
                <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                Guide des tailles
              </button>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {variantsForColor.map((variant) => {
                const out = variant.stock_quantity <= 0;
                const active = variant.id === selectedVariantId;
                return (
                  <button
                    key={variant.id}
                    type="button"
                    disabled={out}
                    onClick={() => {
                      setSelectedVariantId(variant.id);
                      setQuantity(1);
                    }}
                    className={`touch-pill min-w-16 rounded-xl border px-3.5 py-2.5 font-mono text-xs font-semibold transition ${
                      out
                        ? 'cursor-not-allowed border-[#EFE9DF] bg-[#FBF9F5] text-[#B8AEA4] line-through'
                        : active
                          ? 'border-[#1F6478] bg-[#1F6478] text-white'
                          : 'border-[#E5DDD2] bg-white text-[#231915] hover:border-[#231915]'
                    }`}
                  >
                    {formatSizeLabel(variant.size, product.product_type)}
                  </button>
                );
              })}
            </div>

            {activeVariant && (
              <p
                className={`mt-2.5 text-xs font-medium ${
                  activeVariant.stock_quantity <= 0
                    ? 'text-[#A0253A]'
                    : activeVariant.stock_quantity <= activeVariant.min_stock_threshold
                      ? 'text-[#945814]'
                      : 'text-[#1D5A44]'
                }`}
              >
                {activeVariant.stock_quantity <= 0
                  ? 'Cette taille est actuellement épuisée.'
                  : activeVariant.stock_quantity <= activeVariant.min_stock_threshold
                    ? `Dernières pièces — plus que ${activeVariant.stock_quantity} disponible${activeVariant.stock_quantity > 1 ? 's' : ''}`
                    : `En stock (${activeVariant.stock_quantity} disponibles)`}
              </p>
            )}
          </div>

          {/* Quantity & Primary CTA */}
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <div className="inline-flex h-12 items-center justify-between rounded-full border border-[#E5DDD2] bg-white px-1.5 sm:w-36">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Diminuer la quantité"
                className="touch-control flex h-10 w-10 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3] disabled:opacity-35"
              >
                <Minus className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className="font-mono text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                disabled={!activeVariant || quantity >= activeVariant.stock_quantity}
                onClick={() =>
                  setQuantity((q) =>
                    activeVariant ? Math.min(activeVariant.stock_quantity, q + 1) : q,
                  )
                }
                aria-label="Augmenter la quantité"
                className="touch-control flex h-10 w-10 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3] disabled:opacity-35"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stock_quantity <= 0}
              onClick={() => {
                if (activeVariant && activeVariant.stock_quantity > 0) {
                  onAddToCart(product, activeVariant, quantity);
                }
              }}
              className="maison-btn flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#1F6478] px-6 text-sm font-semibold text-white hover:bg-[#164C5C] disabled:opacity-45"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {activeVariant && activeVariant.stock_quantity > 0
                ? `Ajouter au panier · ${formatFCFA(price * quantity)}`
                : 'Taille indisponible'}
            </button>
          </div>

          <a
            href={buildProductInquiryWhatsAppUrl(
              product,
              settings,
              activeVariant?.size,
              selectedColor,
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="maison-btn mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#1D5A44]/40 bg-[#EEF6F2]/70 px-5 text-xs font-semibold text-[#1D5A44] hover:bg-[#EEF6F2]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Demander un conseil taille ou réserver sur WhatsApp
          </a>

          {/* Trust Disclosures */}
          <div className="mt-8 divide-y divide-[#E5DDD2] border-y border-[#E5DDD2]">
            <details className="maison-details group py-4" open>
              <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-[#231915]">
                <span className="inline-flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                  Livraison à domicile
                </span>
                <ChevronDown
                  className="h-4 w-4 text-[#62564F] transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#62564F]">
                <p>Abidjan Centre (Cocody, Plateau, Marcory, Treichville) : 1 500 FCFA.</p>
                <p>Abidjan Périphérie (Yopougon, Abobo, Koumassi, Port-Bouët) : 2 000 FCFA.</p>
                <p>Grand Abidjan : 3 000 FCFA · Intérieur du pays : 4 000 FCFA. Boutique 100&nbsp;% en ligne livrée chez vous.</p>
              </div>
            </details>

            <details className="maison-details group py-4">
              <summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-[#231915]">
                <span className="inline-flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#1D5A44]" aria-hidden="true" />
                  Paiement &amp; échange sous 7 jours
                </span>
                <ChevronDown
                  className="h-4 w-4 text-[#62564F] transition group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="mt-3 space-y-1.5 text-xs leading-relaxed text-[#62564F]">
                <p>
                  Réglez à la livraison (espèces ou Mobile Money) ou par transfert Wave, Orange Money ou MTN MoMo.
                </p>
                <p>
                  Si la taille ne convient pas, l&apos;échange est possible sous 7 jours via notre service client WhatsApp sur présentation du reçu PDF.
                </p>
              </div>
            </details>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {related.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-20 border-t border-[#E5DDD2] pt-12">
          <h2 id="related-heading" className="font-editorial text-2xl font-medium text-[#231915]">
            Vous aimerez aussi
          </h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                isFavorite={favorites.has(item.id)}
                onToggleFavorite={onToggleFavorite}
                onOpenProduct={onOpenProduct}
                onQuickAdd={(p, v) => onAddToCart(p, v, 1)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
