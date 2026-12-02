import type { MovementType, ProductType, SizeSystem, StockStatus } from '../types/inventory';

const intFormatter = new Intl.NumberFormat('fr-FR');

export function formatFCFA(value: number): string {
  return `${intFormatter.format(Math.round(value))}\u00A0FCFA`;
}

export function formatAxisFCFA(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const millions = value / 1_000_000;
    const formatted = millions % 1 === 0 ? millions.toFixed(0) : millions.toFixed(1).replace('.', ',');
    return `${formatted} M`;
  }
  if (abs >= 1_000) {
    return `${Math.round(value / 1_000)} k`;
  }
  return `${Math.round(value)}`;
}

export function formatInt(value: number): string {
  return intFormatter.format(value);
}

export function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDay(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(date);
}

export function productTypeLabel(type: ProductType): string {
  return type === 'clothing' ? 'Vêtement' : 'Chaussure';
}

export function sizeSystemLabel(system: SizeSystem): string {
  return system === 'age' ? 'Âge' : 'Européen';
}

export function formatSizeLabel(size: string, productType: ProductType): string {
  if (productType === 'shoes' && /^\d+$/.test(size)) {
    return `EU ${size}`;
  }
  return size;
}

export function movementTypeMeta(type: MovementType): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  deltaPrefix: string;
} {
  switch (type) {
    case 'restock':
      return {
        label: 'Réapprovisionnement',
        shortLabel: 'Entrée',
        badgeClass: 'bg-[#EEF4F1] text-[#164635] border-[#C8DDD3]',
        dotClass: 'bg-[#164635]',
        deltaPrefix: '+',
      };
    case 'sale':
      return {
        label: 'Vente boutique',
        shortLabel: 'Vente',
        badgeClass: 'bg-[#F1F5FA] text-[#24486E] border-[#C9D8E8]',
        dotClass: 'bg-[#24486E]',
        deltaPrefix: '',
      };
    case 'return':
      return {
        label: 'Retour client',
        shortLabel: 'Retour',
        badgeClass: 'bg-[#F7F3EE] text-[#6B4A2F] border-[#E0D2C3]',
        dotClass: 'bg-[#6B4A2F]',
        deltaPrefix: '+',
      };
    case 'adjustment':
      return {
        label: 'Ajustement inventaire',
        shortLabel: 'Ajustement',
        badgeClass: 'bg-[#FDF8EE] text-[#8C5311] border-[#E8CFA2]',
        dotClass: 'bg-[#8C5311]',
        deltaPrefix: '',
      };
  }
}

export function stockStatusMeta(status: StockStatus): {
  label: string;
  badgeClass: string;
  pillClass: string;
  cellClass: string;
  dotClass: string;
} {
  switch (status) {
    case 'out_of_stock':
      return {
        label: 'Rupture',
        badgeClass: 'bg-[#FDF2F3] text-[#9F1D2C] border-[#EEC4C9]',
        pillClass: 'bg-[#FDF2F3] text-[#9F1D2C] border-[#EEC4C9] hover:border-[#9F1D2C]',
        cellClass: 'bg-[#FDF2F3] text-[#9F1D2C] border-[#EEC4C9] hover:border-[#9F1D2C]',
        dotClass: 'bg-[#9F1D2C]',
      };
    case 'low_stock':
      return {
        label: 'Stock critique',
        badgeClass: 'bg-[#FDF8EE] text-[#8C5311] border-[#E8CFA2]',
        pillClass: 'bg-[#FDF8EE] text-[#8C5311] border-[#E8CFA2] hover:border-[#8C5311]',
        cellClass: 'bg-[#FDF8EE] text-[#8C5311] border-[#E8CFA2] hover:border-[#8C5311]',
        dotClass: 'bg-[#B9701A]',
      };
    default:
      return {
        label: 'En stock',
        badgeClass: 'bg-[#EEF4F1] text-[#164635] border-[#C8DDD3]',
        pillClass: 'bg-[#FAFAF8] text-[#121314] border-[#E2E2DC] hover:border-[#121314] hover:bg-white',
        cellClass: 'bg-[#FAFAF8] text-[#121314] border-[#E2E2DC] hover:border-[#121314] hover:bg-white',
        dotClass: 'bg-[#164635]',
      };
  }
}

export function skuPreview(
  productType: ProductType,
  brand: string,
  category: string,
  color: string,
  size: string,
): string {
  const slug = (val: string) => {
    const clean = val
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase();
    return (clean || 'XXX').slice(0, 3).padEnd(3, 'X');
  };
  const prefix = productType === 'clothing' ? 'VET' : 'CHA';
  return `${prefix}-${slug(brand)}-${slug(category)}-${slug(color)}-${size.toUpperCase()}-001`;
}
