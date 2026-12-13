import * as XLSX from 'xlsx';
import type { AlertItem, DashboardData, Product, StockMovement } from '../types/inventory';

const STATUS_LABELS: Record<string, string> = {
  in_stock: 'En stock',
  low_stock: 'Stock critique',
  out_of_stock: 'Rupture',
};

const MOVEMENT_LABELS: Record<string, string> = {
  restock: 'Réapprovisionnement',
  sale: 'Vente boutique',
  return: 'Retour client',
  adjustment: 'Ajustement inventaire',
};

function fileStamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}`;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function buildInventoryRows(products: Product[]) {
  const rows: Array<Record<string, string | number>> = [];
  for (const p of products) {
    for (const v of p.variants) {
      rows.push({
        SKU: v.sku,
        Article: p.name,
        Type: p.product_type === 'clothing' ? 'Vêtement' : 'Chaussure',
        Marque: p.brand,
        Catégorie: p.category,
        Couleur: v.color,
        'Taille / Pointure': v.size,
        Stock: v.stock_quantity,
        'Seuil critique': v.min_stock_threshold,
        Statut: STATUS_LABELS[v.stock_status] ?? v.stock_status,
        "Prix d'achat (FCFA)": Math.round(v.purchase_price),
        'Prix de vente (FCFA)': Math.round(v.selling_price),
        'Valeur achat (FCFA)': Math.round(v.stock_purchase_value),
        'Valeur vente (FCFA)': Math.round(v.stock_selling_value),
        'Marge potentielle (FCFA)': Math.round(v.potential_margin),
      });
    }
  }
  return rows;
}

export function exportClientCSV(products: Product[]): void {
  const rows = buildInventoryRows(products);
  const headers = [
    'SKU',
    'Article',
    'Type',
    'Marque',
    'Catégorie',
    'Couleur',
    'Taille / Pointure',
    'Stock',
    'Seuil critique',
    'Statut',
    "Prix d'achat (FCFA)",
    'Prix de vente (FCFA)',
    'Valeur achat (FCFA)',
    'Valeur vente (FCFA)',
    'Marge potentielle (FCFA)',
  ];

  const escapeCell = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(';') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const lines = [
    headers.join(';'),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h] ?? '')).join(';')),
  ];
  const csv = '\ufeff' + lines.join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `inventaire_estoukids_${fileStamp()}.csv`);
}

export function exportClientExcel(
  dashboard: DashboardData,
  products: Product[],
  alerts: AlertItem[],
  movements: StockMovement[],
): void {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Synthèse
  const kpiData = [
    ['ESTOUKIDS — Rapport d’inventaire'],
    [`Généré le ${new Date().toLocaleString('fr-FR')}`],
    [],
    ['Indicateur', 'Valeur'],
    ['Articles actifs', dashboard.total_products],
    ['Variantes (SKU)', dashboard.total_variants],
    ['Unités totales en stock', dashboard.total_units_in_stock],
    ["Valeur du stock (coût d'achat FCFA)", Math.round(dashboard.total_purchase_value)],
    ['Valeur du stock (prix de vente FCFA)', Math.round(dashboard.total_selling_value)],
    ['Marge potentielle totale (FCFA)', Math.round(dashboard.potential_margin)],
    ['Taux de marge moyen (%)', dashboard.potential_margin_rate],
    ['Variantes en stock critique', dashboard.low_stock_count],
    ['Variantes en rupture de stock', dashboard.out_of_stock_count],
    ['Unités vendues (historique)', dashboard.total_units_sold],
    ["Chiffre d'affaires réalisé (FCFA)", Math.round(dashboard.total_revenue)],
  ];
  const wsKpi = XLSX.utils.aoa_to_sheet(kpiData);
  wsKpi['!cols'] = [{ wch: 38 }, { wch: 20 }];
  XLSX.utils.book_append_sheet(wb, wsKpi, 'Synthèse');

  // Sheet 2: Inventaire SKU
  const invRows = buildInventoryRows(products);
  const wsInv = XLSX.utils.json_to_sheet(invRows.length > 0 ? invRows : [{ SKU: '', Article: '' }]);
  XLSX.utils.book_append_sheet(wb, wsInv, 'Inventaire SKU');

  // Sheet 3: Alertes Stock
  const alertRows = alerts.map((a) => ({
    Statut: STATUS_LABELS[a.stock_status] ?? a.stock_status,
    SKU: a.sku,
    Article: a.product_name,
    Marque: a.brand,
    Type: a.product_type === 'clothing' ? 'Vêtement' : 'Chaussure',
    Couleur: a.color,
    'Taille / Pointure': a.size,
    'Stock actuel': a.stock_quantity,
    'Seuil critique': a.min_stock_threshold,
    'Réappro conseillé': a.suggested_restock_qty,
    'Coût réappro estimé (FCFA)': Math.round(a.estimated_restock_cost),
  }));
  const wsAlerts = XLSX.utils.json_to_sheet(
    alertRows.length > 0 ? alertRows : [{ Statut: 'Aucune alerte' }],
  );
  XLSX.utils.book_append_sheet(wb, wsAlerts, 'Alertes Stock');

  // Sheet 4: Mouvements
  const movRows = movements.slice(0, 500).map((m) => ({
    Date: new Date(m.created_at).toLocaleString('fr-FR'),
    Type: MOVEMENT_LABELS[m.movement_type] ?? m.movement_type,
    SKU: m.sku,
    Article: m.product_name,
    'Taille / Pointure': m.size,
    Couleur: m.color,
    Variation: m.quantity_delta,
    'Stock avant': m.previous_stock,
    'Stock après': m.new_stock,
    'Prix unitaire (FCFA)': m.unit_price != null ? Math.round(m.unit_price) : '',
    Référence: m.reference ?? '',
    Note: m.note ?? '',
  }));
  const wsMov = XLSX.utils.json_to_sheet(
    movRows.length > 0 ? movRows : [{ Date: 'Aucun mouvement' }],
  );
  XLSX.utils.book_append_sheet(wb, wsMov, 'Mouvements');

  const arrayBuf = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([arrayBuf], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerDownload(blob, `inventaire_estoukids_${fileStamp()}.xlsx`);
}
