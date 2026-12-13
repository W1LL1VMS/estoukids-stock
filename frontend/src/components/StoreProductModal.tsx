import { useEffect, useMemo, useState } from 'react';
import { Check, MessageCircle, Minus, Plus, ShieldCheck, ShoppingBag, Truck, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import {
  DEFAULT_STORE_SETTINGS,
  type Product,
  type StoreSettings,
  type Variant,
} from '../types/inventory';
import { formatFCFA, formatSizeLabel } from '../utils/format';
import { buildProductInquiryWhatsAppUrl } from '../utils/whatsapp';

interface StoreProductModalProps {
  product: Product | null;
  settings?: StoreSettings;
  onClose: () => void;
  onAddToCart: (product: Product, variant: Variant, quantity: number) => void;
}

export function StoreProductModal({
  product,
  settings = DEFAULT_STORE_SETTINGS,
  onClose,
  onAddToCart,
}: StoreProductModalProps) {
  const open = Boolean(product);
  const dialogRef = useModalDialog(open, onClose);

  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [quantity, setQuantity] = useState<number>(1);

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
  }, [product]);

  const handleSelectColor = (colorName: string) => {
    setSelectedColor(colorName);
    if (!product) return;
    const subset = product.variants.filter((v) => v.color === colorName);
    const firstAvail = subset.find((v) => v.stock_quantity > 0) ?? subset[0] ?? null;
    setSelectedVariantId(firstAvail?.id ?? null);
    setQuantity(1);
  };

  const handleAdd = () => {
    if (!product || !activeVariant || activeVariant.stock_quantity <= 0) return;
    onAddToCart(product, activeVariant, quantity);
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="store-product-title"
      closedby="any"
      className="atelier-dialog max-w-3xl"
    >
      {product && (
        <div className="grid max-h-[92dvh] grid-cols-1 overflow-hidden rounded-2xl border border-[#DFDFDA] bg-white shadow-2xl md:grid-cols-12">
          {/* Left Image */}
          <div className="relative flex items-center justify-center bg-[#F5F5F3] p-6 md:col-span-5">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="max-h-72 w-full rounded-xl object-contain"
              />
            ) : null}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer la fiche produit"
              className="absolute top-3 right-3 rounded-lg bg-white/90 p-1.5 text-[#5C6066] shadow-xs hover:text-[#121314] md:hidden"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* Right Selection Details */}
          <div className="flex flex-col justify-between overflow-y-auto p-6 md:col-span-7">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#25687D]">
                    {product.brand} · {product.category}
                  </p>
                  <h1
                    id="store-product-title"
                    className="font-editorial mt-1 text-2xl leading-snug font-medium text-[#121314]"
                  >
                    {product.name}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Fermer la fiche produit"
                  className="hidden rounded-lg p-1.5 text-[#5C6066] hover:bg-[#F5F5F3] hover:text-[#121314] md:block"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-3 font-mono text-2xl font-bold text-[#121314] tabular-nums">
                {formatFCFA(activeVariant?.selling_price ?? product.selling_price)}
              </p>

              {product.description && (
                <p className="mt-2.5 text-sm leading-relaxed text-[#5C6066]">
                  {product.description}
                </p>
              )}

              {/* Color Swatches */}
              <div className="mt-5">
                <p className="text-xs font-semibold text-[#121314]">
                  Couleur : <span className="font-normal text-[#5C6066]">{selectedColor}</span>
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {colorOptions.map((c) => {
                    const active = c.name === selectedColor;
                    return (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => handleSelectColor(c.name)}
                        className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                          active
                            ? 'border-[#121314] bg-[#121314] text-white'
                            : 'border-[#DFDFDA] bg-white text-[#121314] hover:border-[#121314]'
                        }`}
                      >
                        {c.hex && (
                          <span
                            className="h-3 w-3 rounded-full border border-black/20"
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

              {/* Size / Shoe Size Selector */}
              <div className="mt-5">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-[#121314]">
                    {product.product_type === 'shoes'
                      ? 'Choisir la pointure enfant'
                      : 'Choisir la taille enfant'}
                  </p>
                  {activeVariant && (
                    <span
                      className={`text-xs font-medium ${
                        activeVariant.stock_quantity === 0
                          ? 'text-[#9F1D2C]'
                          : activeVariant.stock_quantity <= activeVariant.min_stock_threshold
                            ? 'text-[#8C5311]'
                            : 'text-[#164635]'
                      }`}
                    >
                      {activeVariant.stock_quantity === 0
                        ? 'Rupture de stock'
                        : activeVariant.stock_quantity <= activeVariant.min_stock_threshold
                          ? `Plus que ${activeVariant.stock_quantity} en stock`
                          : `${activeVariant.stock_quantity} disponibles`}
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap gap-2">
                  {variantsForColor.map((v) => {
                    const out = v.stock_quantity === 0;
                    const active = v.id === selectedVariantId;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={out}
                        onClick={() => {
                          setSelectedVariantId(v.id);
                          setQuantity(1);
                        }}
                        className={`relative min-w-14 rounded-xl border px-3 py-2 font-mono text-xs font-semibold transition ${
                          out
                            ? 'cursor-not-allowed border-[#ECECE8] bg-[#F5F5F3] text-[#A0A4AB] line-through'
                            : active
                              ? 'border-[#25687D] bg-[#25687D] text-white shadow-xs'
                              : 'border-[#DFDFDA] bg-white text-[#121314] hover:border-[#121314]'
                        }`}
                      >
                        {formatSizeLabel(v.size, product.product_type)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quantity & Add CTA */}
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center rounded-xl border border-[#DFDFDA] bg-[#FAFAF8]">
                  <button
                    type="button"
                    disabled={quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Diminuer la quantité"
                    className="flex h-11 w-10 items-center justify-center text-[#121314] hover:bg-white disabled:opacity-40"
                  >
                    <Minus className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <span className="min-w-9 text-center font-mono text-sm font-semibold tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={!activeVariant || quantity >= activeVariant.stock_quantity}
                    onClick={() =>
                      setQuantity((q) =>
                        activeVariant ? Math.min(activeVariant.stock_quantity, q + 1) : q,
                      )
                    }
                    aria-label="Augmenter la quantité"
                    className="flex h-11 w-10 items-center justify-center text-[#121314] hover:bg-white disabled:opacity-40"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={!activeVariant || activeVariant.stock_quantity === 0}
                  onClick={handleAdd}
                  className="studio-btn flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#121314] px-5 text-sm font-semibold text-white hover:bg-[#25687D] disabled:opacity-45"
                >
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  {activeVariant && activeVariant.stock_quantity > 0
                    ? `Ajouter au panier · ${formatFCFA(activeVariant.selling_price * quantity)}`
                    : 'Indisponible'}
                </button>
              </div>
            </div>

            {/* Trust Micro-bar + WhatsApp Question */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#ECECE8] pt-4 text-[11px] text-[#5C6066]">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <Truck className="h-3.5 w-3.5 text-[#25687D]" aria-hidden="true" />
                  Livraison express (dès 1 500 FCFA)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#164635]" aria-hidden="true" />
                  Échange 7j
                </span>
                {activeVariant && (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#787D84]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    {activeVariant.sku}
                  </span>
                )}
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
                className="inline-flex items-center gap-1.5 font-semibold text-[#1E8E4E] hover:underline"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Question WhatsApp
              </a>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
