import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import type { CartItem } from '../types/store';
import { formatFCFA, formatSizeLabel } from '../utils/format';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (variantId: number, quantity: number) => void;
  onRemoveItem: (variantId: number) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  const dialogRef = useModalDialog(open, onClose);

  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="cart-drawer-heading"
      closedby="any"
      className="maison-drawer"
    >
      <div className="flex h-full flex-col bg-[#FBF9F5] shadow-2xl">
        {/* Header */}
        <div className="safe-drawer-header flex items-center justify-between border-b border-[#E5DDD2] bg-white px-4 py-4 min-[360px]:px-6 min-[360px]:py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#1F6478]" aria-hidden="true" />
            <h1 id="cart-drawer-heading" className="font-editorial text-2xl font-medium text-[#231915]">
              Mon panier
            </h1>
            <span className="rounded-full bg-[#EAF4F7] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#164C5C] tabular-nums">
              {totalCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panier"
            className="touch-control flex h-10 w-10 items-center justify-center rounded-full text-[#62564F] hover:bg-[#F2ECE3] hover:text-[#231915]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-4 py-5 min-[360px]:px-6">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F2ECE3] text-[#857870]">
                <ShoppingBag className="h-7 w-7" aria-hidden="true" />
              </div>
              <p className="font-editorial mt-4 text-2xl text-[#231915]">Votre panier est vide</p>
              <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-[#62564F]">
                Choisissez la taille ou la pointure de votre enfant sur un article pour commencer votre commande.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="maison-btn mt-6 rounded-full bg-[#1F6478] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#164C5C]"
              >
                Découvrir les articles
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5DDD2]">
              {items.map((item) => (
                <li key={item.variant_id} className="flex gap-4 py-4 first:pt-0">
                  <div className="h-22 w-20 shrink-0 overflow-hidden rounded-xl border border-[#E5DDD2] bg-[#F2ECE3]">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.product_name}
                        className="h-full w-full object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#1F6478]">{item.brand}</p>
                        <p className="truncate text-sm font-semibold text-[#231915]">
                          {item.product_name}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#62564F]">
                          {item.color_hex && (
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: item.color_hex }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{item.color}</span>
                          <span>·</span>
                          <span className="rounded bg-[#F2ECE3] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#231915]">
                            {formatSizeLabel(item.size, item.product_type)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.variant_id)}
                        aria-label={`Retirer ${item.product_name}`}
                        className="touch-control flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[#857870] hover:bg-[#FDF2F4] hover:text-[#A0253A]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full border border-[#E5DDD2] bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.variant_id, item.quantity - 1)}
                          aria-label="Diminuer la quantité"
                          className="touch-control flex h-9 w-9 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-7 text-center font-mono text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.max_stock}
                          onClick={() => onUpdateQty(item.variant_id, item.quantity + 1)}
                          aria-label="Augmenter la quantité"
                          className="touch-control flex h-9 w-9 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3] disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="font-mono text-sm font-semibold text-[#231915] tabular-nums">
                        {formatFCFA(item.unit_price * item.quantity)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer Checkout Summary */}
        {items.length > 0 && (
          <div className="safe-drawer-footer border-t border-[#E5DDD2] bg-white px-4 py-4 min-[360px]:px-6 min-[360px]:py-5">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#62564F]">
                <span>Sous-total articles</span>
                <span className="font-mono font-medium text-[#231915] tabular-nums">
                  {formatFCFA(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#62564F]">
                <span>Livraison</span>
                <span className="text-[11px] font-medium">
                  Selon commune (dès 1 500 FCFA)
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#E5DDD2] pt-3">
                <span className="text-sm font-semibold text-[#231915]">Sous-total</span>
                <span className="font-mono text-xl font-bold text-[#231915] tabular-nums">
                  {formatFCFA(subtotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="maison-btn mt-4 w-full rounded-full bg-[#1F6478] py-3.5 text-sm font-semibold text-white hover:bg-[#164C5C]"
            >
              Finaliser ma commande
            </button>
            <p className="mt-2.5 text-center text-[11px] text-[#62564F]">
              Paiement à la livraison · Transfert Wave · Orange Money · MTN MoMo
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
