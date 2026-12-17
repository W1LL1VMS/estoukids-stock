import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  Camera,
  Footprints,
  ImagePlus,
  Plus,
  Shirt,
  Upload,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { api } from '../services/api';
import {
  AGE_CLOTHING_SIZES,
  AGE_SHOE_SIZES,
  CLOTHING_CATEGORIES,
  CLOTHING_SIZES,
  COLOR_PRESETS,
  SHOE_CATEGORIES,
  SHOE_SIZES,
  type Product,
  type ProductType,
  type SizeSystem,
  type VariantCreatePayload,
} from '../types/inventory';
import { formatFCFA, skuPreview } from '../utils/format';

interface ProductModalProps {
  open: boolean;
  editingProduct?: Product | null;
  onClose: () => void;
  onSuccess: (message: string, createdOrUpdated: Product) => void;
}

interface ColorEntry {
  name: string;
  hex: string;
}

interface MatrixRow {
  key: string;
  color: string;
  color_hex: string;
  size: string;
  stock_quantity: number;
  min_stock_threshold: number;
}

export function ProductModal({
  open,
  editingProduct,
  onClose,
  onSuccess,
}: ProductModalProps) {
  const isEdit = Boolean(editingProduct);
  const dialogRef = useModalDialog(open, onClose);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState('');
  const [productType, setProductType] = useState<ProductType>('clothing');
  const [sizeSystem, setSizeSystem] = useState<SizeSystem>('age');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState<string>(CLOTHING_CATEGORIES[0]);
  const [description, setDescription] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('15000');
  const [sellingPrice, setSellingPrice] = useState('35000');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);

  const [colors, setColors] = useState<ColorEntry[]>([{ name: 'Noir', hex: '#18181B' }]);
  const [newColorName, setNewColorName] = useState('');
  const [newColorHex, setNewColorHex] = useState('#1E293B');
  const [selectedSizes, setSelectedSizes] = useState<string[]>(['2A', '4A', '6A', '8A']);
  const [defaultStock, setDefaultStock] = useState('8');
  const [defaultThreshold, setDefaultThreshold] = useState('4');
  const [matrixOverrides, setMatrixOverrides] = useState<
    Record<string, { stock_quantity: number; min_stock_threshold: number }>
  >({});

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingProduct) {
      setName(editingProduct.name);
      setProductType(editingProduct.product_type);
      setSizeSystem(editingProduct.size_system ?? 'european');
      setBrand(editingProduct.brand);
      setCategory(editingProduct.category);
      setDescription(editingProduct.description ?? '');
      setPurchasePrice(String(editingProduct.purchase_price));
      setSellingPrice(String(editingProduct.selling_price));
      setImageUrl(editingProduct.image_url ?? '');
    } else {
      setName('');
      setProductType('clothing');
      setSizeSystem('age');
      setBrand('');
      setCategory(CLOTHING_CATEGORIES[0]);
      setDescription('');
      setPurchasePrice('15000');
      setSellingPrice('35000');
      setImageUrl('');
      setColors([{ name: 'Noir', hex: '#18181B' }]);
      setSelectedSizes(['2A', '4A', '6A', '8A']);
      setDefaultStock('8');
      setDefaultThreshold('4');
      setMatrixOverrides({});
    }
  }, [open, editingProduct]);

  const sizeGrid: readonly string[] =
    productType === 'clothing'
      ? sizeSystem === 'age'
        ? AGE_CLOTHING_SIZES
        : CLOTHING_SIZES
      : sizeSystem === 'age'
        ? AGE_SHOE_SIZES
        : SHOE_SIZES;
  const categoryOptions = productType === 'clothing' ? CLOTHING_CATEGORIES : SHOE_CATEGORIES;

  const defaultSizesFor = (type: ProductType, system: SizeSystem): string[] => {
    if (system === 'age') return ['2A', '4A', '6A', '8A'];
    return type === 'clothing' ? ['S', 'M', 'L', 'XL'] : ['24', '25', '26', '27', '28'];
  };

  const handleTypeChange = (nextType: ProductType) => {
    setProductType(nextType);
    setCategory(nextType === 'clothing' ? CLOTHING_CATEGORIES[0] : SHOE_CATEGORIES[0]);
    setSelectedSizes(defaultSizesFor(nextType, sizeSystem));
    setMatrixOverrides({});
  };

  const handleSizeSystemChange = (nextSystem: SizeSystem) => {
    setSizeSystem(nextSystem);
    if (!isEdit) {
      setSelectedSizes(defaultSizesFor(productType, nextSystem));
      setMatrixOverrides({});
    }
  };

  const toggleSize = (sz: string) => {
    setSelectedSizes((prev) =>
      prev.includes(sz) ? prev.filter((item) => item !== sz) : [...prev, sz],
    );
  };

  const addColor = (colorToAdd?: ColorEntry) => {
    const target = colorToAdd ?? { name: newColorName.trim(), hex: newColorHex };
    if (!target.name) return;
    if (colors.some((c) => c.name.toLowerCase() === target.name.toLowerCase())) return;
    setColors((prev) => [...prev, target]);
    if (!colorToAdd) setNewColorName('');
  };

  const removeColor = (colorName: string) => {
    if (colors.length <= 1) return;
    setColors((prev) => prev.filter((c) => c.name !== colorName));
  };

  const matrixRows = useMemo<MatrixRow[]>(() => {
    if (isEdit) return [];
    const orderedSizes = sizeGrid.filter((s) => selectedSizes.includes(s));
    const stockDef = Math.max(0, Number.parseInt(defaultStock, 10) || 0);
    const threshDef = Math.max(0, Number.parseInt(defaultThreshold, 10) || 0);
    const rows: MatrixRow[] = [];
    for (const c of colors) {
      for (const sz of orderedSizes) {
        const key = `${c.name}__${sz}`;
        const ov = matrixOverrides[key];
        rows.push({
          key,
          color: c.name,
          color_hex: c.hex,
          size: sz,
          stock_quantity: ov ? ov.stock_quantity : stockDef,
          min_stock_threshold: ov ? ov.min_stock_threshold : threshDef,
        });
      }
    }
    return rows;
  }, [isEdit, sizeGrid, selectedSizes, colors, defaultStock, defaultThreshold, matrixOverrides]);

  const marginStats = useMemo(() => {
    const buy = Number.parseFloat(purchasePrice) || 0;
    const sell = Number.parseFloat(sellingPrice) || 0;
    const diff = sell - buy;
    const rate = sell > 0 ? Math.round((diff / sell) * 1000) / 10 : 0;
    return { diff, rate };
  }, [purchasePrice, sellingPrice]);

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    setError(null);
    try {
      const uploaded = await api.uploadImage(file);
      setImageUrl(uploaded.image_url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi de la photo.");
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      if (cameraInputRef.current) cameraInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const buy = Number.parseFloat(purchasePrice);
    const sell = Number.parseFloat(sellingPrice);
    if (Number.isNaN(buy) || buy < 0 || Number.isNaN(sell) || sell < 0) {
      setError("Les prix d'achat et de vente doivent être des nombres positifs.");
      return;
    }

    if (!isEdit && matrixRows.length === 0) {
      setError('Sélectionnez au moins une taille/pointure et une couleur pour générer les SKU.');
      return;
    }

    setSubmitting(true);
    try {
      if (isEdit && editingProduct) {
        const updated = await api.updateProduct(editingProduct.id, {
          name: name.trim(),
          size_system: sizeSystem,
          brand: brand.trim(),
          category: category.trim(),
          description: description.trim() || null,
          purchase_price: buy,
          selling_price: sell,
          image_url: imageUrl.trim() || null,
        });
        onSuccess(`Article « ${updated.name} » mis à jour.`, updated);
      } else {
        const variants: VariantCreatePayload[] = matrixRows.map((row) => ({
          size: row.size,
          color: row.color,
          color_hex: row.color_hex,
          stock_quantity: row.stock_quantity,
          min_stock_threshold: row.min_stock_threshold,
        }));
        const created = await api.createProduct({
          name: name.trim(),
          product_type: productType,
          size_system: sizeSystem,
          brand: brand.trim(),
          category: category.trim(),
          description: description.trim() || null,
          purchase_price: buy,
          selling_price: sell,
          image_url: imageUrl.trim() || null,
          variants,
        });
        onSuccess(
          `Article « ${created.name} » créé avec ${created.variants.length} SKU générés.`,
          created,
        );
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer l'article.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="product-modal-title"
      closedby="any"
      className="atelier-dialog"
    >
      <div className="flex max-h-[92dvh] flex-col overflow-hidden rounded-xl border border-[#DFDFDA] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[#DFDFDA] px-6 py-5">
          <div>
            <h1
              id="product-modal-title"
              className="font-editorial text-2xl leading-tight font-medium text-[#121314]"
            >
              {isEdit ? "Modifier l'article" : 'Nouvelle référence catalogue'}
            </h1>
            <p className="mt-1 text-xs text-[#5C6066]">
              {isEdit
                ? 'Mettez à jour la fiche produit, les tarifs ou le visuel.'
                : 'Sélectionnez l’univers produit pour activer la grille de tailles correspondante.'}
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

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="space-y-6 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-[#EEC4C9] bg-[#FDF2F3] px-3.5 py-2.5 text-xs font-medium text-[#9F1D2C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Product Type Selector */}
          {!isEdit && (
            <fieldset>
              <legend className="mb-2 text-xs font-semibold text-[#121314]">
                Univers &amp; grille de tailles
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition ${
                    productType === 'clothing'
                      ? 'border-[#121314] bg-[#121314] text-white'
                      : 'border-[#DFDFDA] bg-[#F7F7F5] text-[#121314] hover:border-[#B8B8B0]'
                  }`}
                >
                  <input
                    type="radio"
                    name="product_type"
                    value="clothing"
                    checked={productType === 'clothing'}
                    onChange={() => handleTypeChange('clothing')}
                    className="visually-hidden"
                  />
                  <Shirt className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold">Vêtements</div>
                    <div className="text-[11px] opacity-75">Âges (0-3M à 16A) ou XS–XXL</div>
                  </div>
                </label>

                <label
                  className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 transition ${
                    productType === 'shoes'
                      ? 'border-[#25687D] bg-[#25687D] text-white'
                      : 'border-[#DFDFDA] bg-[#F7F7F5] text-[#121314] hover:border-[#B8B8B0]'
                  }`}
                >
                  <input
                    type="radio"
                    name="product_type"
                    value="shoes"
                    checked={productType === 'shoes'}
                    onChange={() => handleTypeChange('shoes')}
                    className="visually-hidden"
                  />
                  <Footprints className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <div>
                    <div className="text-sm font-semibold">Chaussures</div>
                    <div className="text-[11px] opacity-75">Âges ou pointures EU 18 à 46</div>
                  </div>
                </label>
              </div>
            </fieldset>
          )}

          {/* Size System Selector (available on BOTH create and edit) */}
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-[#121314]">
              Modèle de taille
            </legend>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                  sizeSystem === 'age'
                    ? 'border-[#25687D] bg-[#ECF5F8] text-[#121314]'
                    : 'border-[#DFDFDA] bg-[#F7F7F5] text-[#5C6066] hover:border-[#B8B8B0]'
                }`}
              >
                <input
                  type="radio"
                  name="size_system"
                  value="age"
                  checked={sizeSystem === 'age'}
                  onChange={() => handleSizeSystemChange('age')}
                  className="visually-hidden"
                />
                <div>
                  <div className="text-xs font-semibold text-[#121314]">Par âge (Bébé &amp; Enfant)</div>
                  <div className="mt-0.5 text-[11px] text-[#5C6066]">
                    {productType === 'clothing'
                      ? '0-3M, 6-9M, 12-18M, 2A à 16A'
                      : '0-3M, 6-12M, 2A à 14A'}
                  </div>
                </div>
                <span
                  className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                    sizeSystem === 'age'
                      ? 'border-[#25687D] bg-[#25687D] shadow-[inset_0_0_0_2.5px_white]'
                      : 'border-[#C4C4BC] bg-white'
                  }`}
                  aria-hidden="true"
                />
              </label>

              <label
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 transition ${
                  sizeSystem === 'european'
                    ? 'border-[#121314] bg-white text-[#121314]'
                    : 'border-[#DFDFDA] bg-[#F7F7F5] text-[#5C6066] hover:border-[#B8B8B0]'
                }`}
              >
                <input
                  type="radio"
                  name="size_system"
                  value="european"
                  checked={sizeSystem === 'european'}
                  onChange={() => handleSizeSystemChange('european')}
                  className="visually-hidden"
                />
                <div>
                  <div className="text-xs font-semibold text-[#121314]">Européen (Standard)</div>
                  <div className="mt-0.5 text-[11px] text-[#5C6066]">
                    {productType === 'clothing'
                      ? 'Tailles XS, S, M, L, XL, XXL'
                      : 'Pointures EU 18 à 46'}
                  </div>
                </div>
                <span
                  className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                    sizeSystem === 'european'
                      ? 'border-[#121314] bg-[#121314] shadow-[inset_0_0_0_2.5px_white]'
                      : 'border-[#C4C4BC] bg-white'
                  }`}
                  aria-hidden="true"
                />
              </label>
            </div>
            {isEdit && (
              <p className="mt-1.5 text-[11px] text-[#5C6066]">
                Ce modèle définit la grille proposée par défaut dans la fiche article lors de l&apos;ajout ou modification des tailles.
              </p>
            )}
          </fieldset>

          {/* Core Info */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Nom de l&apos;article <span className="text-[#9F1D2C]">*</span>
              </label>
              <input
                id="prod-name"
                name="name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={
                  productType === 'clothing'
                    ? 'Ex : Surchemise Laine Vierge Oversize'
                    : 'Ex : Sneakers Cuir Suédé Runner'
                }
                className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3.5 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="prod-brand" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Maison / Marque <span className="text-[#9F1D2C]">*</span>
              </label>
              <input
                id="prod-brand"
                name="brand"
                type="text"
                required
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ex : EstouKids, Petit Soleil, KidoRun…"
                className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3.5 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="prod-category" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Catégorie <span className="text-[#9F1D2C]">*</span>
              </label>
              <select
                id="prod-category"
                name="category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3.5 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
              >
                {categoryOptions.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                {!categoryOptions.includes(category as never) && category && (
                  <option value={category}>{category}</option>
                )}
              </select>
            </div>

            <div>
              <label htmlFor="prod-buy" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Prix d&apos;achat unitaire (FCFA) <span className="text-[#9F1D2C]">*</span>
              </label>
              <input
                id="prod-buy"
                name="purchase_price"
                type="number"
                step="1"
                min="0"
                required
                value={purchasePrice}
                onChange={(e) => setPurchasePrice(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3.5 font-mono text-sm font-semibold text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>

            <div>
              <label htmlFor="prod-sell" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Prix de vente public (FCFA) <span className="text-[#9F1D2C]">*</span>
              </label>
              <div className="relative">
                <input
                  id="prod-sell"
                  name="selling_price"
                  type="number"
                  step="1"
                  min="0"
                  required
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] pr-40 pl-3.5 font-mono text-sm font-semibold text-[#121314] focus:border-[#121314] focus:bg-white"
                />
                <span
                  className={`pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    marginStats.diff >= 0
                      ? 'bg-[#EEF4F1] text-[#164635]'
                      : 'bg-[#FDF2F3] text-[#9F1D2C]'
                  }`}
                >
                  {marginStats.diff >= 0 ? '+' : ''}
                  {formatFCFA(marginStats.diff)} ({marginStats.rate}%)
                </span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-desc" className="mb-1.5 block text-xs font-semibold text-[#121314]">
                Matière &amp; coupe (optionnel)
              </label>
              <textarea
                id="prod-desc"
                name="description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Composition, coupe, finitions…"
                className="w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-3.5 py-2 text-sm text-[#121314] focus:border-[#121314] focus:bg-white"
              />
            </div>
          </div>

          {/* Product Photo Upload or URL */}
          <div className="rounded-xl border border-[#DFDFDA] bg-[#F7F7F5] p-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <div className="flex h-20 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[#DFDFDA] bg-white">
                {imageUrl ? (
                  <img src={imageUrl} alt="Aperçu produit" className="h-full w-full object-cover" />
                ) : (
                  <ImagePlus className="h-6 w-6 text-[#787D84]" aria-hidden="true" />
                )}
              </div>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleImageFileChange}
                    className="visually-hidden"
                    id="prod-photo-camera"
                  />
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleImageFileChange}
                    className="visually-hidden"
                    id="prod-photo-file"
                  />
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => cameraInputRef.current?.click()}
                    className="studio-btn inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#25687D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1C5162] disabled:opacity-50"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingImage ? 'Compression…' : 'Prendre une photo'}
                  </button>
                  <button
                    type="button"
                    disabled={uploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="studio-btn inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#121314] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#164635] disabled:opacity-50"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingImage ? 'Importation…' : 'Galerie téléphone'}
                  </button>
                  <span className="text-[11px] text-[#5C6066]">Compression automatique pour mobile</span>
                </div>
                <input
                  type="text"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://… ou /static/uploads/…"
                  aria-label="URL de la photo du produit"
                  className="h-9 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs text-[#121314]"
                />
              </div>
            </div>
          </div>

          {/* Matrix Builder */}
          {!isEdit && (
            <div className="space-y-4 rounded-xl border border-[#DFDFDA] bg-[#F7F7F5] p-4">
              <div>
                <h2 className="font-editorial text-lg font-medium text-[#121314]">
                  Matrice des variantes (Teintes × {productType === 'clothing' ? 'Tailles' : 'Pointures EU'})
                </h2>
                <p className="text-xs text-[#5C6066]">
                  Un code SKU unique est attribué à chaque combinaison.
                </p>
              </div>

              {/* Colors */}
              <div>
                <p className="mb-1.5 text-xs font-semibold text-[#121314]">Teintes</p>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {colors.map((c) => (
                    <span
                      key={c.name}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#DFDFDA] bg-white px-2.5 py-1 text-xs font-medium text-[#121314]"
                    >
                      <span
                        className="h-3 w-3 rounded-full ring-1 ring-black/15"
                        style={{ backgroundColor: c.hex }}
                        aria-hidden="true"
                      />
                      {c.name}
                      {colors.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeColor(c.name)}
                          aria-label={`Retirer la couleur ${c.name}`}
                          className="ml-0.5 text-[#787D84] hover:text-[#9F1D2C]"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>

                <div className="mb-2.5 flex flex-wrap gap-1.5">
                  {COLOR_PRESETS.filter(
                    (preset) => !colors.some((c) => c.name.toLowerCase() === preset.name.toLowerCase()),
                  )
                    .slice(0, 8)
                    .map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => addColor(preset)}
                        className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9C9C1] bg-white/80 px-2.5 py-0.5 text-[11px] text-[#5C6066] hover:border-[#121314] hover:text-[#121314]"
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                          style={{ backgroundColor: preset.hex }}
                          aria-hidden="true"
                        />
                        +{preset.name}
                      </button>
                    ))}
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={newColorHex}
                    onChange={(e) => setNewColorHex(e.target.value)}
                    aria-label="Teinte de la nouvelle couleur"
                    className="h-9 w-10 cursor-pointer rounded-lg border border-[#DFDFDA] bg-white p-0.5"
                  />
                  <input
                    type="text"
                    value={newColorName}
                    onChange={(e) => setNewColorName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addColor();
                      }
                    }}
                    placeholder="Ajouter une autre teinte (ex : Sauge)…"
                    className="h-9 flex-1 rounded-lg border border-[#DFDFDA] bg-white px-3 text-xs text-[#121314]"
                  />
                  <button
                    type="button"
                    onClick={() => addColor()}
                    className="studio-btn inline-flex h-9 items-center gap-1 rounded-lg bg-[#121314] px-3 text-xs font-medium text-white hover:bg-[#164635]"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Ajouter
                  </button>
                </div>
              </div>

              {/* Sizes */}
              <div>
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#121314]">
                    {sizeSystem === 'age'
                      ? 'Tailles par âge (Bébé & Enfant)'
                      : productType === 'clothing'
                        ? 'Tailles européennes (XS à XXL)'
                        : 'Pointures européennes (EU 18 à 46)'}
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    {productType === 'shoes' && sizeSystem === 'european' && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSizes(
                              SHOE_SIZES.filter((s) => Number(s) >= 18 && Number(s) <= 35),
                            )
                          }
                          className="text-[11px] font-medium text-[#5C6066] hover:text-[#121314] hover:underline"
                        >
                          Enfant (18–35)
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setSelectedSizes(
                              SHOE_SIZES.filter((s) => Number(s) >= 36 && Number(s) <= 46),
                            )
                          }
                          className="text-[11px] font-medium text-[#5C6066] hover:text-[#121314] hover:underline"
                        >
                          Ado / Adulte (36–46)
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedSizes(
                          selectedSizes.length === sizeGrid.length ? [] : [...sizeGrid],
                        )
                      }
                      className="text-[11px] font-semibold text-[#25687D] hover:underline"
                    >
                      {selectedSizes.length === sizeGrid.length ? 'Tout décocher' : 'Tout sélectionner'}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {sizeGrid.map((sz) => {
                    const active = selectedSizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => toggleSize(sz)}
                        aria-pressed={active}
                        className={`studio-btn min-w-11 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold ${
                          active
                            ? 'border-[#121314] bg-[#121314] text-white'
                            : 'border-[#DFDFDA] bg-white text-[#5C6066] hover:border-[#121314]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Default stock / threshold */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="def-stock" className="mb-1 block text-[11px] font-medium text-[#5C6066]">
                    Stock initial par défaut
                  </label>
                  <input
                    id="def-stock"
                    type="number"
                    min={0}
                    value={defaultStock}
                    onChange={(e) => setDefaultStock(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 font-mono text-xs font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="def-thresh" className="mb-1 block text-[11px] font-medium text-[#5C6066]">
                    Seuil critique par défaut
                  </label>
                  <input
                    id="def-thresh"
                    type="number"
                    min={0}
                    value={defaultThreshold}
                    onChange={(e) => setDefaultThreshold(e.target.value)}
                    className="h-9 w-full rounded-lg border border-[#DFDFDA] bg-white px-3 font-mono text-xs font-semibold"
                  />
                </div>
              </div>

              {/* Preview Table */}
              {matrixRows.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-semibold text-[#121314]">
                    Aperçu des {matrixRows.length} variantes &amp; SKU
                  </p>
                  <div className="max-h-52 overflow-auto rounded-lg border border-[#DFDFDA] bg-white">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 bg-[#F7F7F5] text-[10.5px] font-semibold text-[#5C6066]">
                        <tr className="border-b border-[#DFDFDA]">
                          <th className="py-2 pr-2 pl-3">Teinte / Taille</th>
                          <th className="px-2 py-2">Aperçu SKU</th>
                          <th className="w-24 px-2 py-2">Stock</th>
                          <th className="w-24 py-2 pr-3 pl-2">Seuil</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#ECECE8]">
                        {matrixRows.map((row) => (
                          <tr key={row.key}>
                            <td className="py-1.5 pr-2 pl-3 font-medium text-[#121314]">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                                  style={{ backgroundColor: row.color_hex }}
                                />
                                {row.color} / <strong className="font-mono">{row.size}</strong>
                              </span>
                            </td>
                            <td className="px-2 py-1.5 font-mono text-[10.5px] text-[#5C6066]">
                              {skuPreview(productType, brand || 'MRQ', category, row.color, row.size)}
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                type="number"
                                min={0}
                                aria-label={`Stock ${row.color} ${row.size}`}
                                value={row.stock_quantity}
                                onChange={(e) => {
                                  const val = Math.max(0, Number.parseInt(e.target.value, 10) || 0);
                                  setMatrixOverrides((prev) => ({
                                    ...prev,
                                    [row.key]: {
                                      stock_quantity: val,
                                      min_stock_threshold: row.min_stock_threshold,
                                    },
                                  }));
                                }}
                                className="w-20 rounded-md border border-[#DFDFDA] px-2 py-1 font-mono text-xs font-semibold"
                              />
                            </td>
                            <td className="py-1.5 pr-3 pl-2">
                              <input
                                type="number"
                                min={0}
                                aria-label={`Seuil ${row.color} ${row.size}`}
                                value={row.min_stock_threshold}
                                onChange={(e) => {
                                  const val = Math.max(0, Number.parseInt(e.target.value, 10) || 0);
                                  setMatrixOverrides((prev) => ({
                                    ...prev,
                                    [row.key]: {
                                      stock_quantity: row.stock_quantity,
                                      min_stock_threshold: val,
                                    },
                                  }));
                                }}
                                className="w-20 rounded-md border border-[#DFDFDA] px-2 py-1 font-mono text-xs"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer Buttons */}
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
              disabled={submitting}
              className="studio-btn inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#121314] px-5 text-xs font-medium text-white hover:bg-[#164635] disabled:opacity-50"
            >
              {submitting
                ? 'Enregistrement…'
                : isEdit
                  ? 'Enregistrer les modifications'
                  : `Créer l'article (${matrixRows.length} SKU)`}
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
