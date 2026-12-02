import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Footprints,
  RefreshCw,
  Shirt,
} from 'lucide-react';
import type { AlertItem, ProductType } from '../types/inventory';
import { formatFCFA, formatInt, formatSizeLabel } from '../utils/format';

interface AlertsViewProps {
  alerts: AlertItem[];
  onQuickRestock: (alert: AlertItem) => void;
  onOpenProduct: (productId: number) => void;
}

export function AlertsView({ alerts, onQuickRestock, onOpenProduct }: AlertsViewProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | 'out_of_stock' | 'low_stock'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductType>('all');

  const filtered = useMemo(() => {
    return alerts.filter((a) => {
      if (severityFilter !== 'all' && a.stock_status !== severityFilter) return false;
      if (typeFilter !== 'all' && a.product_type !== typeFilter) return false;
      return true;
    });
  }, [alerts, severityFilter, typeFilter]);

  const outCount = alerts.filter((a) => a.stock_status === 'out_of_stock').length;
  const lowCount = alerts.filter((a) => a.stock_status === 'low_stock').length;
  const totalRestockCost = filtered.reduce((acc, a) => acc + a.estimated_restock_cost, 0);
  const totalSuggestedUnits = filtered.reduce((acc, a) => acc + a.suggested_restock_qty, 0);

  return (
    <div className="space-y-7">
      <header className="border-b border-[#DFDFDA] pb-6">
        <h1 className="font-editorial text-[2rem] leading-[1.08] font-medium tracking-[-0.02em] text-[#121314] sm:text-[2.4rem]">
          Alertes de réapprovisionnement
        </h1>
        <p className="mt-2 max-w-2xl text-[13.5px] text-[#5C6066]">
          Variantes dont le niveau de stock atteint ou passe sous le seuil critique configuré.
        </p>
      </header>

      {/* Unified Architectural Summary Strip */}
      <section
        aria-label="Synthèse des alertes"
        className="grid grid-cols-1 divide-y divide-[#DFDFDA] overflow-hidden rounded-xl border border-[#DFDFDA] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0"
      >
        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#5C6066]">
            <span className="h-2 w-2 rounded-full bg-[#9F1D2C]" aria-hidden="true" />
            Ruptures totales (stock à 0)
          </div>
          <p className="mt-2 font-mono text-[1.85rem] leading-tight font-semibold text-[#9F1D2C] tabular-nums">
            {outCount}
          </p>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#5C6066]">
            <span className="h-2 w-2 rounded-full bg-[#B9701A]" aria-hidden="true" />
            Sous seuil critique
          </div>
          <p className="mt-2 font-mono text-[1.85rem] leading-tight font-semibold text-[#8C5311] tabular-nums">
            {lowCount}
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-[#5C6066]">Budget réappro conseillé</p>
          <p className="mt-2 font-mono text-[1.6rem] leading-tight font-semibold text-[#121314] tabular-nums">
            {formatFCFA(totalRestockCost)}
          </p>
          <p className="mt-1 text-xs text-[#5C6066] tabular-nums">
            pour {formatInt(totalSuggestedUnits)} unités recommandées
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFDFDA] bg-white p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: `Toutes (${alerts.length})` },
            { id: 'out_of_stock', label: `Ruptures (${outCount})` },
            { id: 'low_stock', label: `Critiques (${lowCount})` },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSeverityFilter(opt.id as typeof severityFilter)}
              className={`studio-btn h-9 rounded-lg px-3.5 text-xs font-medium ${
                severityFilter === opt.id
                  ? 'bg-[#121314] text-white'
                  : 'bg-[#F5F5F3] text-[#5C6066] hover:text-[#121314]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all', label: 'Tous univers' },
            { id: 'clothing', label: 'Vêtements' },
            { id: 'shoes', label: 'Chaussures' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setTypeFilter(opt.id as typeof typeFilter)}
              className={`studio-btn h-9 rounded-lg px-3.5 text-xs font-medium ${
                typeFilter === opt.id
                  ? 'bg-[#164635] text-white'
                  : 'bg-[#F5F5F3] text-[#5C6066] hover:text-[#121314]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Alerts List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#C8DDD3] bg-white px-6 py-14 text-center">
          <CheckCircle2 className="mx-auto h-9 w-9 text-[#164635]" aria-hidden="true" />
          <h2 className="font-editorial mt-3 text-2xl font-medium text-[#121314]">
            Stock équilibré
          </h2>
          <p className="mt-1.5 text-sm text-[#5C6066]">
            Aucune taille ou pointure ne correspond à ce filtre d&apos;alerte.
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#DFDFDA] bg-white">
          <div
            className="table-wrapper"
            tabIndex={0}
            role="region"
            aria-label="Liste des alertes de stock"
          >
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#DFDFDA] bg-[#F7F7F5] text-[11px] font-semibold text-[#5C6066]">
                  <th className="py-3.5 pr-3 pl-5">Statut</th>
                  <th className="px-3 py-3.5">Article</th>
                  <th className="px-3 py-3.5">Code SKU</th>
                  <th className="px-3 py-3.5">Variante</th>
                  <th className="px-3 py-3.5 text-right">Stock / Seuil</th>
                  <th className="px-3 py-3.5 text-right">Coût réappro</th>
                  <th className="py-3.5 pr-5 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ECECE8]">
                {filtered.map((alert) => {
                  const isOut = alert.stock_status === 'out_of_stock';
                  return (
                    <tr key={alert.variant_id} className="transition-colors hover:bg-[#FAFAF8]">
                      <td className="py-3.5 pr-3 pl-5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                            isOut
                              ? 'border-[#EEC4C9] bg-[#FDF2F3] text-[#9F1D2C]'
                              : 'border-[#E8CFA2] bg-[#FDF8EE] text-[#8C5311]'
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              isOut ? 'bg-[#9F1D2C]' : 'bg-[#B9701A]'
                            }`}
                            aria-hidden="true"
                          />
                          {isOut ? 'Rupture' : 'Critique'}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(alert.product_id)}
                          className="group flex items-center gap-3 text-left"
                        >
                          <div className="h-10 w-12 shrink-0 overflow-hidden rounded-lg border border-[#ECECE8] bg-[#F3F2EE]">
                            {alert.image_url ? (
                              <img
                                src={alert.image_url}
                                alt={alert.product_name}
                                className="h-full w-full object-cover"
                              />
                            ) : null}
                          </div>
                          <div>
                            <p className="font-semibold text-[#121314] transition-colors group-hover:text-[#164635]">
                              {alert.product_name}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5C6066]">
                              {alert.product_type === 'clothing' ? (
                                <Shirt className="h-3 w-3 text-[#787D84]" aria-hidden="true" />
                              ) : (
                                <Footprints className="h-3 w-3 text-[#787D84]" aria-hidden="true" />
                              )}
                              {alert.brand} / {alert.category}
                            </p>
                          </div>
                        </button>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[11px] text-[#5C6066]">
                        {alert.sku}
                      </td>
                      <td className="px-3 py-3.5">
                        <div className="flex items-center gap-2">
                          {alert.color_hex && (
                            <span
                              className="h-3 w-3 rounded-full ring-1 ring-black/15"
                              style={{ backgroundColor: alert.color_hex }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="font-medium text-[#121314]">{alert.color}</span>
                          <span className="shrink-0 whitespace-nowrap rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#121314]">
                            {formatSizeLabel(alert.size, alert.product_type)}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono tabular-nums">
                        <span
                          className={`font-semibold ${
                            isOut ? 'text-[#9F1D2C]' : 'text-[#8C5311]'
                          }`}
                        >
                          {alert.stock_quantity}
                        </span>
                        <span className="text-[#787D84]"> / {alert.min_stock_threshold}</span>
                      </td>
                      <td className="px-3 py-3.5 text-right tabular-nums">
                        <span className="font-mono font-semibold text-[#121314]">
                          {formatFCFA(alert.estimated_restock_cost)}
                        </span>
                        <span className="block text-[11px] text-[#5C6066]">
                          +{alert.suggested_restock_qty} u. à {formatFCFA(alert.purchase_price)}
                        </span>
                      </td>
                      <td className="py-3.5 pr-5 pl-3 text-right">
                        <button
                          type="button"
                          onClick={() => onQuickRestock(alert)}
                          className="studio-btn inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#121314] px-3 text-xs font-medium text-white hover:bg-[#164635]"
                        >
                          <RefreshCw className="h-3 w-3" aria-hidden="true" />
                          Réapprovisionner
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
