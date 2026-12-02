import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Sliders,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { api } from '../services/api';
import type { MovementType, Product, Variant } from '../types/inventory';
import { formatSizeLabel } from '../utils/format';

export interface MovementModalPreset {
  variantId?: number;
  movementType?: MovementType;
  quantity?: number;
  reference?: string;
  note?: string;
}

interface MovementModalProps {
  open: boolean;
  products: Product[];
  preset?: MovementModalPreset | null;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

export function MovementModal({
  open,
  products,
  preset,
  onClose,
  onSuccess,
}: MovementModalProps) {
  const dialogRef = useModalDialog(open, onClose);

  const flatVariants = useMemo(() => {
    const items: Array<{ product: Product; variant: Variant }> = [];
    for (const p of products) {
      for (const v of p.variants) {
        items.push({ product: p, variant: v });
      }
    }
    return items;
  }, [products]);

  const [variantId, setVariantId] = useState<number>(0);
  const [movementType, setMovementType] = useState<MovementType>('sale');
  const [adjustmentMode, setAdjustmentMode] = useState<'target' | 'delta'>('target');
  const [quantity, setQuantity] = useState<string>('1');
  const [targetStock, setTargetStock] = useState<string>('0');
  const [reference, setReference] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const defaultVariantId = preset?.variantId ?? flatVariants[0]?.variant.id ?? 0;
    setVariantId(defaultVariantId);
    setMovementType(preset?.movementType ?? 'sale');
    setQuantity(String(preset?.quantity ?? 1));
    const found = flatVariants.find((item) => item.variant.id === defaultVariantId);
    setTargetStock(String(found?.variant.stock_quantity ?? 0));
    setAdjustmentMode('target');
    setReference(preset?.reference ?? '');
    setNote(preset?.note ?? '');
  }, [open, preset, flatVariants]);

  const selected = useMemo(
    () => flatVariants.find((item) => item.variant.id === variantId) ?? null,
    [flatVariants, variantId],
  );

  const projectedStock = useMemo(() => {
    if (!selected) return null;
    const cur = selected.variant.stock_quantity;
    if (movementType === 'restock' || movementType === 'return') {
      const q = Number.parseInt(quantity, 10);
      return Number.isNaN(q) ? cur : cur + Math.max(0, q);
    }
    if (movementType === 'sale') {
      const q = Number.parseInt(quantity, 10);
      return Number.isNaN(q) ? cur : cur - Math.max(0, q);
    }
    if (adjustmentMode === 'target') {
      const t = Number.parseInt(targetStock, 10);
      return Number.isNaN(t) ? cur : t;
    }
    const d = Number.parseInt(quantity, 10);
    return Number.isNaN(d) ? cur : cur + d;
  }, [selected, movementType, adjustmentMode, quantity, targetStock]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) {
      setError('Veuillez sélectionner une variante (SKU).');
      return;
    }
    setError(null);
    setSubmitting(true);

    try {
      const payload =
        movementType === 'adjustment' && adjustmentMode === 'target'
          ? {
              variant_id: selected.variant.id,
              movement_type: movementType,
              target_stock: Number.parseInt(targetStock, 10),
              reference: reference || undefined,
              note: note || undefined,
            }
          : {
              variant_id: selected.variant.id,
              movement_type: movementType,
              quantity: Number.parseInt(quantity, 10),
              reference: reference || undefined,
              note: note || undefined,
            };

      const res = await api.createMovement(payload);
      onSuccess(
        `Mouvement enregistré sur ${res.sku} : ${res.previous_stock} → ${res.new_stock} u.`,
      );
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer le mouvement.");
    } finally {
      setSubmitting(false);
    }
  };

  const movementOptions: Array<{
    id: MovementType;
    title: string;
    desc: string;
    icon: typeof ArrowDownLeft;
    tone: string;
  }> = [
    {
      id: 'restock',
      title: 'Réapprovisionnement',
      desc: 'Entrée fournisseur (+)',
      icon: ArrowDownLeft,
      tone: 'border-[#164635] bg-[#EEF4F1] text-[#164635]',
    },
    {
      id: 'sale',
      title: 'Vente boutique',
      desc: 'Sortie commande (-)',
      icon: ArrowUpRight,
      tone: 'border-[#24486E] bg-[#F1F5FA] text-[#24486E]',
    },
    {
      id: 'return',
      title: 'Retour client',
      desc: 'Réintégration stock (+)',
      icon: RotateCcw,
      tone: 'border-[#6B4A2F] bg-[#F7F3EE] text-[#6B4A2F]',
    },
    {
      id: 'adjustment',
      title: 'Ajustement',
      desc: 'Correction inventaire (±)',
      icon: Sliders,
      tone: 'border-[#8C5311] bg-[#FDF8EE] text-[#8C5311]',
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="movement-dialog-title"
      closedby="any"
      className="atelier-dialog max-w-xl"
    >
      <div className="flex max-h-[90dvh] flex-col overflow-hidden rounded-xl border border-[#DFDFDA] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#DFDFDA] px-6 py-5">
          <div>
            <h1
              id="movement-dialog-title"
              className="font-editorial text-2xl leading-tight font-medium text-[#121314]"
            >
              Enregistrer un mouvement
            </h1>
            <p className="mt-1 text-xs text-[#5C6066]">
              Actualisation immédiate du stock, des alertes et du journal.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6066] hover:bg-[#F5F5F3] hover:text-[#121314]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#EEC4C9] bg-[#FDF2F3] px-3.5 py-2.5 text-xs font-medium text-[#9F1D2C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Movement Type Selector */}
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-[#121314]">
              Nature de l&apos;opération
            </legend>
            <div className="grid grid-cols-2 gap-2.5">
              {movementOptions.map((opt) => {
                const Icon = opt.icon;
                const active = movementType === opt.id;
                return (
                  <label
                    key={opt.id}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border p-3 transition ${
                      active
                        ? opt.tone
                        : 'border-[#DFDFDA] bg-white text-[#121314] hover:border-[#B8B8B0]'
                    }`}
                  >
                    <input
                      type="radio"
                      name="movement_type"
                      value={opt.id}
                      checked={active}
                      onChange={() => {
                        setMovementType(opt.id);
                        setError(null);
                      }}
                      className="visually-hidden"
                    />
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <div>
                      <div className="text-xs font-semibold">{opt.title}</div>
                      <div className="text-[11px] opacity-75">{opt.desc}</div>
                    </div>
                  </label>
                );
              })}
            </div>
          </fieldset>

          {/* Variant selector */}
          <div>
            <label htmlFor="movement-variant" className="mb-1.5 block text-xs font-semibold text-[#121314]">
              Article / Taille / SKU <span aria-hidden="true" className="text-[#9F1D2C]">*</span>
            </label>
            <select
              id="movement-variant"
              name="variant_id"
              required
              value={variantId}
              onChange={(e) => {
                const nextId = Number(e.target.value);
                setVariantId(nextId);
                const found = flatVariants.find((item) => item.variant.id === nextId);
                if (found) setTargetStock(String(found.variant.stock_quantity));
              }}
              className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
            >
              {products.map((p) => (
                <optgroup key={p.id} label={`${p.brand} — ${p.name}`}>
                  {p.variants.map((v) => (
                    <option key={v.id} value={v.id}>
                      {formatSizeLabel(v.size, p.product_type)} / {v.color} ({v.sku}) — Stock : {v.stock_quantity}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>

          {/* Quantity or Target Stock */}
          {movementType === 'adjustment' ? (
            <div className="space-y-3 rounded-xl border border-[#DFDFDA] bg-[#F7F7F5] p-3.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustmentMode('target')}
                  className={`studio-btn flex-1 rounded-lg py-2 text-xs font-medium ${
                    adjustmentMode === 'target'
                      ? 'bg-[#121314] text-white'
                      : 'border border-[#DFDFDA] bg-white text-[#5C6066]'
                  }`}
                >
                  Définir le stock réel compté
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustmentMode('delta')}
                  className={`studio-btn flex-1 rounded-lg py-2 text-xs font-medium ${
                    adjustmentMode === 'delta'
                      ? 'bg-[#121314] text-white'
                      : 'border border-[#DFDFDA] bg-white text-[#5C6066]'
                  }`}
                >
                  Saisir un écart (+/-)
                </button>
              </div>
              {adjustmentMode === 'target' ? (
                <div>
                  <label htmlFor="movement-target" className="mb-1 block text-xs font-medium text-[#121314]">
                    Nouveau stock compté en réserve
                  </label>
                  <input
                    id="movement-target"
                    type="number"
                    min={0}
                    required
                    value={targetStock}
                    onChange={(e) => setTargetStock(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 font-mono text-sm font-semibold text-[#121314]"
                  />
                </div>
              ) : (
                <div>
                  <label htmlFor="movement-delta" className="mb-1 block text-xs font-medium text-[#121314]">
                    Variation (ex : +3 ou -2)
                  </label>
                  <input
                    id="movement-delta"
                    type="number"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 font-mono text-sm font-semibold text-[#121314]"
                  />
                </div>
              )}
            </div>
          ) : (
            <div>
              <label htmlFor="movement-qty" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Quantité <span aria-hidden="true" className="text-[#9F1D2C]">*</span>
              </label>
              <input
                id="movement-qty"
                name="quantity"
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3 font-mono text-sm font-semibold text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>
          )}

          {/* Live Stock Projection */}
          {selected && projectedStock !== null && (
            <div
              className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
                projectedStock < 0
                  ? 'border-[#EEC4C9] bg-[#FDF2F3] text-[#9F1D2C]'
                  : projectedStock <= selected.variant.min_stock_threshold
                    ? 'border-[#E8CFA2] bg-[#FDF8EE] text-[#8C5311]'
                    : 'border-[#C8DDD3] bg-[#EEF4F1] text-[#164635]'
              }`}
            >
              <div>
                <p className="font-semibold">Projection après validation</p>
                <p className="mt-0.5 text-[11px] opacity-85">
                  Seuil critique : {selected.variant.min_stock_threshold} u.
                  {projectedStock < 0 && ' — Stock insuffisant.'}
                  {projectedStock >= 0 &&
                    projectedStock <= selected.variant.min_stock_threshold &&
                    ' — Déclenchera une alerte critique.'}
                </p>
              </div>
              <div className="font-mono text-base font-semibold tabular-nums">
                {selected.variant.stock_quantity} → {projectedStock}
              </div>
            </div>
          )}

          {/* Reference & Note */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="movement-ref" className="mb-1 block text-xs font-semibold text-[#121314]">
                Référence (optionnel)
              </label>
              <input
                id="movement-ref"
                name="reference"
                type="text"
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                placeholder={
                  movementType === 'sale'
                    ? 'CMD-2026-1205'
                    : movementType === 'restock'
                      ? 'FOURN-2026-08'
                      : 'INV-2026'
                }
                autoCorrect="off"
                spellCheck={false}
                className="h-9 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3 text-xs text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>
            <div>
              <label htmlFor="movement-note" className="mb-1 block text-xs font-semibold text-[#121314]">
                Note / Motif (optionnel)
              </label>
              <input
                id="movement-note"
                name="note"
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Réception colis, échange taille…"
                className="h-9 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3 text-xs text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-[#ECECE8] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="studio-btn h-10 rounded-lg border border-[#DFDFDA] bg-white px-4 text-xs font-medium text-[#5C6066] hover:border-[#121314] hover:text-[#121314]"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting || (projectedStock !== null && projectedStock < 0)}
              className="studio-btn h-10 rounded-lg bg-[#121314] px-5 text-xs font-medium text-white hover:bg-[#164635] disabled:opacity-45"
            >
              {submitting ? 'Enregistrement…' : 'Valider le mouvement'}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
