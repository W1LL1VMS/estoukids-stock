import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import type { CartItem } from '../types/inventory';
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
      aria-labelledby="cart-drawer-title"
      closedby="any"
      className="atelier-drawer"
    >
      <div className="flex h-full flex-col bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DFDFDA] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#25687D]" aria-hidden="true" />
            <h1 id="cart-drawer-title" className="font-editorial text-xl font-medium text-[#121314]">
              Votre panier
            </h1>
            <span className="rounded-full bg-[#ECF5F8] px-2 py-0.5 font-mono text-xs font-semibold text-[#1C5162] tabular-nums">
              {totalCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le panier"
            className="rounded-lg p-1.5 text-[#5C6066] hover:bg-[#F5F5F3] hover:text-[#121314]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Cart Items List */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#F5F5F3] text-[#787D84]">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="font-editorial mt-4 text-xl text-[#121314]">Votre panier est vide</p>
              <p className="mt-1 max-w-xs text-xs text-[#5C6066]">
                Choisissez la taille ou la pointure enfant qui convient sur un article pour l&apos;ajouter ici.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="studio-btn mt-5 rounded-lg bg-[#121314] px-4 py-2 text-xs font-semibold text-white hover:bg-[#25687D]"
              >
                Parcourir la boutique
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#ECECE8]">
              {items.map((item) => (
                <li key={item.variant_id} className="flex gap-3.5 py-4 first:pt-0">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-[#DFDFDA] bg-[#F5F5F3]">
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
                        <p className="text-[11px] font-medium text-[#5C6066]">{item.brand}</p>
                        <p className="truncate text-sm font-semibold text-[#121314]">
                          {item.product_name}
                        </p>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-[#5C6066]">
                          {item.color_hex && (
                            <span
                              className="h-2.5 w-2.5 rounded-full border border-black/15"
                              style={{ backgroundColor: item.color_hex }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{item.color}</span>
                          <span>·</span>
                          <span className="rounded bg-[#F5F5F3] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#121314]">
                            {formatSizeLabel(item.size, item.product_type)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.variant_id)}
                        aria-label={`Retirer ${item.product_name}`}
                        className="rounded-lg p-1.5 text-[#787D84] hover:bg-[#FDF2F3] hover:text-[#9F1D2C]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-[#DFDFDA] bg-[#FAFAF8]">
                        <button
                          type="button"
                          onClick={() => onUpdateQty(item.variant_id, item.quantity - 1)}
                          aria-label="Diminuer la quantité"
                          className="flex h-7 w-7 items-center justify-center text-[#121314] hover:bg-white"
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
                          className="flex h-7 w-7 items-center justify-center text-[#121314] hover:bg-white disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <p className="font-mono text-sm font-semibold text-[#121314] tabular-nums">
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
          <div className="border-t border-[#DFDFDA] bg-[#F5F5F3] px-6 py-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#5C6066]">
                <span>Sous-total articles</span>
                <span className="font-mono font-medium text-[#121314] tabular-nums">
                  {formatFCFA(subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#5C6066]">
                <span>Livraison</span>
                <span className="text-[11px] font-medium text-[#5C6066]">
                  Selon commune (dès 1 500 FCFA)
                </span>
              </div>
              <div className="flex items-baseline justify-between border-t border-[#DFDFDA] pt-2.5">
                <span className="text-sm font-semibold text-[#121314]">Sous-total</span>
                <span className="font-mono text-lg font-bold text-[#121314] tabular-nums">
                  {formatFCFA(subtotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={onCheckout}
              className="studio-btn mt-4 w-full rounded-xl bg-[#25687D] py-3 text-sm font-semibold text-white hover:bg-[#1C5162]"
            >
              Passer au paiement
            </button>
            <p className="mt-2 text-center text-[11px] text-[#5C6066]">
              Paiement à la livraison · Wave · Orange Money · MTN MoMo
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
