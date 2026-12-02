import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Copy,
  Footprints,
  Pencil,
  Plus,
  Shirt,
  Trash2,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { api } from '../services/api';
import {
  AGE_CLOTHING_SIZES,
  AGE_SHOE_SIZES,
  CLOTHING_SIZES,
  SHOE_SIZES,
  type Product,
  type SizeSystem,
  type StockMovement,
  type Variant,
} from '../types/inventory';
import {
  formatDateTime,
  formatFCFA,
  formatSizeLabel,
  movementTypeMeta,
  productTypeLabel,
  sizeSystemLabel,
  stockStatusMeta,
} from '../utils/format';

interface ProductDetailDrawerProps {
  product: Product | null;
  onClose: () => void;
  onEditProduct: (product: Product) => void;
  onQuickMovement: (product: Product, variant: Variant, mode?: 'restock' | 'sale') => void;
  onDataChanged: (message: string) => void;
  onDeleted: (message: string) => void;
}

export function ProductDetailDrawer({
  product,
  onClose,
  onEditProduct,
  onQuickMovement,
  onDataChanged,
  onDeleted,
}: ProductDetailDrawerProps) {
  const open = Boolean(product);
  const dialogRef = useModalDialog(open, onClose);

  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [copiedSku, setCopiedSku] = useState<string | null>(null);
  const [showAddVariant, setShowAddVariant] = useState(false);
  const [addSizeSystem, setAddSizeSystem] = useState<SizeSystem>('european');
  const [newSize, setNewSize] = useState('');
  const [newColor, setNewColor] = useState('');
  const [newColorHex, setNewColorHex] = useState('#18181B');
  const [newStock, setNewStock] = useState('5');
  const [newThreshold, setNewThreshold] = useState('4');
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!product) return;
    setShowAddVariant(false);
    setConfirmDelete(false);
    setError(null);
    const sys: SizeSystem = product.size_system ?? 'european';
    setAddSizeSystem(sys);
    const defaultGrid =
      product.product_type === 'clothing'
        ? sys === 'age'
          ? AGE_CLOTHING_SIZES
          : CLOTHING_SIZES
        : sys === 'age'
          ? AGE_SHOE_SIZES
          : SHOE_SIZES;
    setNewSize(defaultGrid[0]);
    setNewColor(product.colors[0] ?? 'Noir');
    setNewColorHex(product.variants[0]?.color_hex ?? '#18181B');

    api
      .listMovements({ product_id: product.id, limit: 15 })
      .then(setMovements)
      .catch(() => setMovements([]));
  }, [product]);

  const copySku = async (sku: string) => {
    try {
      await navigator.clipboard.writeText(sku);
      setCopiedSku(sku);
      setTimeout(() => setCopiedSku(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleAddVariant = async (e: FormEvent) => {
    e.preventDefault();
    if (!product) return;
    setBusy(true);
    setError(null);
    try {
      const created = await api.addVariant(product.id, {
        size: newSize,
        color: newColor.trim(),
        color_hex: newColorHex,
        stock_quantity: Math.max(0, Number.parseInt(newStock, 10) || 0),
        min_stock_threshold: Math.max(0, Number.parseInt(newThreshold, 10) || 0),
      });
      setShowAddVariant(false);
      onDataChanged(`Variante ajoutée (${created.sku}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'ajouter la variante.");
    } finally {
      setBusy(false);
    }
  };

  const handleThresholdUpdate = async (variant: Variant, nextThreshold: number) => {
    if (
      Number.isNaN(nextThreshold) ||
      nextThreshold < 0 ||
      nextThreshold === variant.min_stock_threshold
    ) {
      return;
    }
    try {
      await api.updateVariant(variant.id, { min_stock_threshold: nextThreshold });
      onDataChanged(`Seuil critique de ${variant.sku} mis à jour (${nextThreshold}).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Échec de la mise à jour du seuil.');
    }
  };

  const handleSizeUpdate = async (variant: Variant, nextSize: string) => {
    if (!nextSize || nextSize === variant.size) return;
    setError(null);
    try {
      await api.updateVariant(variant.id, { size: nextSize });
      onDataChanged(`Taille de ${variant.sku} modifiée en ${nextSize}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de modifier cette taille.');
    }
  };

  const handleDeleteVariant = async (variant: Variant) => {
    setBusy(true);
    setError(null);
    try {
      await api.deleteVariant(variant.id);
      onDataChanged(`Variante ${variant.sku} supprimée.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer cette variante.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!product) return;
    setBusy(true);
    try {
      await api.deleteProduct(product.id);
      onDeleted(`Article « ${product.name} » supprimé du catalogue.`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de supprimer cet article.');
    } finally {
      setBusy(false);
    }
  };

  const euSizeOptions = product?.product_type === 'shoes' ? SHOE_SIZES : CLOTHING_SIZES;
  const ageSizeOptions = product?.product_type === 'shoes' ? AGE_SHOE_SIZES : AGE_CLOTHING_SIZES;
  const sizeOptions = addSizeSystem === 'age' ? ageSizeOptions : euSizeOptions;

  const switchAddSizeSystem = (next: SizeSystem) => {
    setAddSizeSystem(next);
    const nextGrid = next === 'age' ? ageSizeOptions : euSizeOptions;
    setNewSize(nextGrid[0]);
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="drawer-product-title"
      closedby="any"
      className="atelier-drawer"
    >
      {product && (
        <div className="flex h-full flex-col border-l border-[#DFDFDA] bg-white shadow-2xl">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#DFDFDA] px-6 py-5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C6066]">
                <span className="inline-flex items-center gap-1 font-medium text-[#121314]">
                  {product.product_type === 'clothing' ? (
                    <Shirt className="h-3.5 w-3.5 text-[#5C6066]" aria-hidden="true" />
                  ) : (
                    <Footprints className="h-3.5 w-3.5 text-[#164635]" aria-hidden="true" />
                  )}
                  {productTypeLabel(product.product_type)}
                </span>
                <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
                <span className="font-semibold text-[#121314]">{product.brand}</span>
                <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
                <span>{product.category}</span>
                <span className="rounded-full border border-[#DFDFDA] bg-[#F7F7F5] px-2 py-0.5 text-[10.5px] font-medium text-[#5C6066]">
                  Modèle {sizeSystemLabel(product.size_system ?? 'european')}
                </span>
              </div>
              <h1
                id="drawer-product-title"
                className="font-editorial mt-1.5 text-[1.55rem] leading-tight font-medium tracking-[-0.015em] text-[#121314]"
              >
                {product.name}
              </h1>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => onEditProduct(product)}
                className="studio-btn inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs font-medium text-[#121314] hover:border-[#121314]"
              >
                <Pencil className="h-3.5 w-3.5 text-[#5C6066]" aria-hidden="true" />
                Modifier
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer la fiche article"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6066] hover:bg-[#F5F5F3] hover:text-[#121314]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-[#EEC4C9] bg-[#FDF2F3] px-3.5 py-2.5 text-xs font-medium text-[#9F1D2C]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Editorial Overview */}
            <div className="flex flex-col gap-5 sm:flex-row">
              <div className="aspect-[5/4] w-full shrink-0 overflow-hidden rounded-xl border border-[#DFDFDA] bg-[#F3F2EE] sm:w-44">
                {product.image_url ? (
                  <img
                    src={product.image_url}
                    alt={product.name}
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <div className="flex-1 space-y-3.5">
                {product.description && (
                  <p className="text-[13px] leading-relaxed text-[#5C6066]">
                    {product.description}
                  </p>
                )}
                <div className="grid grid-cols-3 divide-x divide-[#DFDFDA] overflow-hidden rounded-lg border border-[#DFDFDA] bg-[#FAFAF8]">
                  <div className="p-2.5">
                    <p className="text-[10.5px] font-medium text-[#5C6066]">Achat</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#121314] tabular-nums sm:text-sm">
                      {formatFCFA(product.purchase_price)}
                    </p>
                  </div>
                  <div className="p-2.5">
                    <p className="text-[10.5px] font-medium text-[#5C6066]">Public</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#121314] tabular-nums sm:text-sm">
                      {formatFCFA(product.selling_price)}
                    </p>
                  </div>
                  <div className="bg-[#EEF4F1]/60 p-2.5">
                    <p className="text-[10.5px] font-medium text-[#164635]">Marge</p>
                    <p className="mt-0.5 font-mono text-xs font-semibold text-[#164635] tabular-nums sm:text-sm">
                      +{product.margin_rate}%
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#5C6066] tabular-nums">
                  <span>
                    Stock : <strong className="font-semibold text-[#121314]">{product.total_stock} u.</strong>
                  </span>
                  <span className="text-[#C9C9C1]">/</span>
                  <span>
                    Coût : <strong className="font-semibold text-[#121314]">{formatFCFA(product.total_purchase_value)}</strong>
                  </span>
                  <span className="text-[#C9C9C1]">/</span>
                  <span>
                    Public : <strong className="font-semibold text-[#121314]">{formatFCFA(product.total_selling_value)}</strong>
                  </span>
                </div>
              </div>
            </div>

            {/* Variants & SKU Matrix */}
            <section aria-labelledby="variants-heading">
              <div className="mb-3.5 flex items-center justify-between gap-2">
                <div>
                  <h2 id="variants-heading" className="font-editorial text-lg font-medium text-[#121314]">
                    Variantes &amp; Codes SKU ({product.variants.length})
                  </h2>
                  <p className="text-xs text-[#5C6066]">
                    Ajustez le seuil critique ou enregistrez une entrée ou sortie directe.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddVariant((v) => !v)}
                  className="studio-btn inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-[#121314] px-3 text-xs font-medium text-white hover:bg-[#164635]"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Ajouter taille
                </button>
              </div>

              {/* Inline Add Variant Form */}
              {showAddVariant && (
                <form
                  onSubmit={handleAddVariant}
                  className="mb-4 space-y-3 rounded-xl border border-[#DFDFDA] bg-[#F7F7F5] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ECECE8] pb-2.5">
                    <span className="text-[11px] font-semibold text-[#121314]">
                      Modèle de taille à ajouter
                    </span>
                    <div className="inline-flex rounded-lg border border-[#DFDFDA] bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => switchAddSizeSystem('age')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          addSizeSystem === 'age'
                            ? 'bg-[#25687D] text-white'
                            : 'text-[#5C6066] hover:text-[#121314]'
                        }`}
                      >
                        Âge
                      </button>
                      <button
                        type="button"
                        onClick={() => switchAddSizeSystem('european')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                          addSizeSystem === 'european'
                            ? 'bg-[#121314] text-white'
                            : 'text-[#5C6066] hover:text-[#121314]'
                        }`}
                      >
                        Européen
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-6">
                  <div className="col-span-1">
                    <label
                      htmlFor="add-var-size"
                      className="mb-1 block text-[11px] font-medium text-[#5C6066]"
                    >
                      {addSizeSystem === 'age'
                        ? 'Âge'
                        : product.product_type === 'shoes'
                          ? 'Pointure'
                          : 'Taille'}
                    </label>
                    <select
                      id="add-var-size"
                      value={newSize}
                      onChange={(e) => setNewSize(e.target.value)}
                      className="h-8 w-full rounded-md border border-[#DFDFDA] bg-white px-2 font-mono text-xs font-semibold"
                    >
                      {sizeOptions.map((s) => (
                        <option key={s} value={s}>
                          {formatSizeLabel(s, product.product_type)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-2">
                    <label
                      htmlFor="add-var-color"
                      className="mb-1 block text-[11px] font-medium text-[#5C6066]"
                    >
                      Couleur
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="color"
                        value={newColorHex}
                        onChange={(e) => setNewColorHex(e.target.value)}
                        aria-label="Teinte"
                        className="h-8 w-8 shrink-0 rounded-md border border-[#DFDFDA] bg-white p-0.5"
                      />
                      <input
                        id="add-var-color"
                        type="text"
                        required
                        value={newColor}
                        onChange={(e) => setNewColor(e.target.value)}
                        className="h-8 w-full rounded-md border border-[#DFDFDA] bg-white px-2 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label
                      htmlFor="add-var-stock"
                      className="mb-1 block text-[11px] font-medium text-[#5C6066]"
                    >
                      Stock
                    </label>
                    <input
                      id="add-var-stock"
                      type="number"
                      min={0}
                      value={newStock}
                      onChange={(e) => setNewStock(e.target.value)}
                      className="h-8 w-full rounded-md border border-[#DFDFDA] bg-white px-2 font-mono text-xs font-semibold"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="add-var-thresh"
                      className="mb-1 block text-[11px] font-medium text-[#5C6066]"
                    >
                      Seuil
                    </label>
                    <input
                      id="add-var-thresh"
                      type="number"
                      min={0}
                      value={newThreshold}
                      onChange={(e) => setNewThreshold(e.target.value)}
                      className="h-8 w-full rounded-md border border-[#DFDFDA] bg-white px-2 font-mono text-xs"
                    />
                  </div>
                  <div className="col-span-2 flex items-end sm:col-span-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="studio-btn h-8 w-full rounded-md bg-[#25687D] text-xs font-medium text-white hover:bg-[#1C5162] disabled:opacity-50"
                    >
                      Créer
                    </button>
                  </div>
                  </div>
                </form>
              )}

              <div className="divide-y divide-[#ECECE8] overflow-hidden rounded-xl border border-[#DFDFDA] bg-white">
                {product.variants.map((v) => {
                  const st = stockStatusMeta(v.stock_status);
                  const isOut = v.stock_status === 'out_of_stock';
                  const isLow = v.stock_status === 'low_stock';
                  return (
                    <div
                      key={v.id}
                      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${
                        isOut
                          ? 'bg-[#FDF2F3]/50'
                          : isLow
                            ? 'bg-[#FDF8EE]/50'
                            : 'bg-white'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <select
                          aria-label={`Modifier la taille de ${v.sku}`}
                          value={v.size}
                          onChange={(e) => handleSizeUpdate(v, e.target.value)}
                          title="Changer la taille (modèle Âge ou Européen)"
                          className="h-9 min-w-16 cursor-pointer rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-1.5 text-center font-mono text-xs font-semibold text-[#121314] hover:border-[#121314] focus:border-[#25687D]"
                        >
                          <optgroup label="Par âge">
                            {ageSizeOptions.map((s) => (
                              <option key={`age-${s}`} value={s}>
                                {s}
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Européen">
                            {euSizeOptions.map((s) => (
                              <option key={`eu-${s}`} value={s}>
                                {formatSizeLabel(s, product.product_type)}
                              </option>
                            ))}
                          </optgroup>
                        </select>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            {v.color_hex && (
                              <span
                                className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                                style={{ backgroundColor: v.color_hex }}
                                aria-hidden="true"
                              />
                            )}
                            <span className="text-xs font-semibold text-[#121314]">{v.color}</span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${st.badgeClass}`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${st.dotClass}`}
                                aria-hidden="true"
                              />
                              {st.label}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => copySku(v.sku)}
                            className="mt-0.5 inline-flex items-center gap-1 font-mono text-[11px] text-[#5C6066] hover:text-[#121314]"
                            title="Copier le code SKU"
                          >
                            {v.sku}
                            {copiedSku === v.sku ? (
                              <Check className="h-3 w-3 text-[#164635]" />
                            ) : (
                              <Copy className="h-3 w-3 opacity-60" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="block font-mono text-base font-semibold text-[#121314] tabular-nums">
                            {v.stock_quantity}
                          </span>
                          <label className="flex items-center gap-1 text-[10.5px] text-[#5C6066]">
                            Seuil
                            <input
                              type="number"
                              min={0}
                              defaultValue={v.min_stock_threshold}
                              onBlur={(e) =>
                                handleThresholdUpdate(v, Number.parseInt(e.target.value, 10))
                              }
                              className="w-11 rounded border border-[#DFDFDA] bg-white px-1 py-0.5 text-center font-mono text-[11px] font-semibold text-[#121314]"
                            />
                          </label>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onQuickMovement(product, v, 'restock')}
                            title="Réapprovisionnement (+)"
                            className="studio-btn rounded-md border border-[#C8DDD3] bg-[#EEF4F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#164635] hover:border-[#164635]"
                          >
                            + Entrée
                          </button>
                          <button
                            type="button"
                            disabled={v.stock_quantity === 0}
                            onClick={() => onQuickMovement(product, v, 'sale')}
                            title="Vente boutique (-)"
                            className="studio-btn rounded-md border border-[#C9D8E8] bg-[#F1F5FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#24486E] hover:border-[#24486E] disabled:opacity-40"
                          >
                            - Vente
                          </button>
                          <button
                            type="button"
                            onClick={() => onQuickMovement(product, v)}
                            title="Autre mouvement"
                            aria-label={`Mouvement sur ${v.sku}`}
                            className="studio-btn rounded-md border border-[#DFDFDA] bg-white p-1.5 text-[#5C6066] hover:border-[#121314] hover:text-[#121314]"
                          >
                            <ArrowLeftRight className="h-3.5 w-3.5" />
                          </button>
                          {product.variants.length > 1 && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteVariant(v)}
                              title="Supprimer cette variante"
                              aria-label={`Supprimer ${v.sku}`}
                              className="rounded-md p-1.5 text-[#787D84] hover:bg-[#FDF2F3] hover:text-[#9F1D2C]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Product-specific Movements */}
            <section aria-labelledby="prod-history-heading">
              <h2
                id="prod-history-heading"
                className="font-editorial mb-3 text-lg font-medium text-[#121314]"
              >
                Derniers mouvements
              </h2>
              {movements.length === 0 ? (
                <p className="rounded-xl border border-[#DFDFDA] bg-[#F7F7F5] p-4 text-xs text-[#5C6066]">
                  Aucun mouvement enregistré pour cet article.
                </p>
              ) : (
                <div className="divide-y divide-[#ECECE8] rounded-xl border border-[#DFDFDA] bg-white">
                  {movements.slice(0, 8).map((m) => {
                    const meta = movementTypeMeta(m.movement_type);
                    const isPos = m.quantity_delta > 0;
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium ${meta.badgeClass}`}
                          >
                            {isPos ? (
                              <ArrowDownLeft className="h-2.5 w-2.5" />
                            ) : (
                              <ArrowUpRight className="h-2.5 w-2.5" />
                            )}
                            {meta.shortLabel}
                          </span>
                          <span className="truncate text-[#121314]">
                            <strong className="font-mono font-semibold">
                              {formatSizeLabel(m.size, product.product_type)}
                            </strong>{' '}
                            / {m.color}
                            {m.reference && (
                              <span className="ml-1.5 font-mono text-[10.5px] text-[#5C6066]">
                                ({m.reference})
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              isPos ? 'text-[#164635]' : 'text-[#9F1D2C]'
                            }`}
                          >
                            {isPos ? `+${m.quantity_delta}` : m.quantity_delta}
                          </span>
                          <span className="text-[11px] text-[#5C6066]">
                            {formatDateTime(m.created_at)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-[#DFDFDA] bg-[#F7F7F5] px-6 py-4">
            {!confirmDelete ? (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9F1D2C] hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Supprimer l&apos;article
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-[#9F1D2C]">
                  Supprimer définitivement ?
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleDeleteProduct}
                  className="studio-btn rounded-md bg-[#9F1D2C] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#7F1522]"
                >
                  Oui, supprimer
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-md border border-[#DFDFDA] bg-white px-2.5 py-1.5 text-xs font-medium text-[#5C6066]"
                >
                  Annuler
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="studio-btn rounded-lg bg-[#121314] px-4 py-2 text-xs font-medium text-white hover:bg-[#164635]"
            >
              Fermer
            </button>
          </div>
        </div>
      )}
    </dialog>
  );
}
