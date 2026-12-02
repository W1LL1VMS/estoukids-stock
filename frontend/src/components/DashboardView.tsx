import {
  ArrowDownLeft,
  ArrowUpRight,
  Footprints,
  RefreshCw,
  Shirt,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AlertItem, DashboardData, ProductType } from '../types/inventory';
import {
  formatAxisFCFA,
  formatDateTime,
  formatFCFA,
  formatInt,
  formatShortDay,
  formatSizeLabel,
  movementTypeMeta,
  productTypeLabel,
} from '../utils/format';

interface DashboardViewProps {
  data: DashboardData;
  onQuickRestock: (alert: AlertItem) => void;
  onOpenProduct: (productId: number) => void;
  onNavigateAlerts: () => void;
  onNavigateMovements: () => void;
  onNavigateCatalog: (type: ProductType) => void;
}

const TONAL_CHART_PALETTE = [
  '#164635',
  '#235A46',
  '#356F5A',
  '#4B856F',
  '#679C88',
  '#88B3A3',
  '#ABCAC0',
];

export function DashboardView({
  data,
  onQuickRestock,
  onOpenProduct,
  onNavigateAlerts,
  onNavigateMovements,
  onNavigateCatalog,
}: DashboardViewProps) {
  const maxSold = Math.max(...data.top_sellers.map((t) => t.net_units_sold), 1);

  return (
    <div className="space-y-8">
      {/* Editorial Header */}
      <header className="flex flex-col gap-3 border-b border-[#DFDFDA] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-[2rem] leading-[1.08] font-medium tracking-[-0.02em] text-[#121314] sm:text-[2.4rem]">
            Tableau de bord
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-[#5C6066]">
            Valorisation de la collection, dynamique des sorties et suivi des tailles critiques.
          </p>
        </div>

        {/* Quiet status readout */}
        <div className="flex items-center gap-3 text-xs text-[#5C6066] tabular-nums">
          <span className="inline-flex items-center gap-2 rounded-full border border-[#DFDFDA] bg-white px-3 py-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#164635]" aria-hidden="true" />
            <strong className="font-mono font-medium text-[#121314]">
              {formatInt(data.total_units_in_stock)}
            </strong>{' '}
            unités en stock
          </span>
        </div>
      </header>

      {/* Restrained Architectural Alert Strip */}
      {data.total_alerts_count > 0 && (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#EEC4C9] bg-white px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5 sm:items-center">
            <span
              className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#9F1D2C] sm:mt-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-semibold text-[#121314] tabular-nums">
                  {data.total_alerts_count} variante{data.total_alerts_count > 1 ? 's' : ''} sous le seuil critique
                </p>
                {data.out_of_stock_count > 0 && (
                  <span className="inline-flex items-center rounded-full border border-[#EEC4C9] bg-[#FDF2F3] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#9F1D2C] tabular-nums">
                    {data.out_of_stock_count} rupture{data.out_of_stock_count > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#5C6066]">
                Réapprovisionnez les tailles et pointures en tension avant la prochaine rupture.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onNavigateAlerts}
            className="studio-btn inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#121314] px-4 text-xs font-medium text-white hover:bg-[#164635] sm:w-auto"
          >
            Traiter les alertes
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Unified Architectural KPI Band (replaces generic boxed SaaS cards) */}
      <section
        aria-label="Indicateurs financiers et stock"
        className="grid grid-cols-1 divide-y divide-[#DFDFDA] overflow-hidden rounded-xl border border-[#DFDFDA] bg-white sm:grid-cols-2 sm:divide-y-0 xl:grid-cols-4 xl:divide-x"
      >
        <div className="p-5 sm:border-r sm:border-b sm:border-[#DFDFDA] xl:border-r-0 xl:border-b-0">
          <p className="text-[12px] font-medium text-[#5C6066]">Valeur au coût d&apos;achat</p>
          <p className="mt-2.5 font-mono text-[1.4rem] leading-tight font-semibold tracking-[-0.02em] text-[#121314] tabular-nums">
            {formatFCFA(data.total_purchase_value)}
          </p>
          <p className="mt-2 text-xs text-[#5C6066] tabular-nums">
            {formatInt(data.total_units_in_stock)} unités sur {formatInt(data.total_variants)} SKU
          </p>
        </div>

        <div className="p-5 sm:border-b sm:border-[#DFDFDA] xl:border-b-0">
          <p className="text-[12px] font-medium text-[#5C6066]">Valeur au prix public</p>
          <p className="mt-2.5 font-mono text-[1.4rem] leading-tight font-semibold tracking-[-0.02em] text-[#121314] tabular-nums">
            {formatFCFA(data.total_selling_value)}
          </p>
          <p className="mt-2 text-xs text-[#5C6066] tabular-nums">
            {data.total_products} références actives en collection
          </p>
        </div>

        <div className="p-5 sm:border-r sm:border-[#DFDFDA] xl:border-r-0">
          <p className="text-[12px] font-medium text-[#5C6066]">Marge potentielle</p>
          <p className="mt-2.5 font-mono text-[1.4rem] leading-tight font-semibold tracking-[-0.02em] text-[#164635] tabular-nums">
            +{formatFCFA(data.potential_margin)}
          </p>
          <p className="mt-2 text-xs text-[#5C6066] tabular-nums">
            Taux moyen : <strong className="font-semibold text-[#121314]">{data.potential_margin_rate}%</strong>
          </p>
        </div>

        <div className="p-5">
          <p className="text-[12px] font-medium text-[#5C6066]">Chiffre d&apos;affaires cumulé</p>
          <p className="mt-2.5 font-mono text-[1.4rem] leading-tight font-semibold tracking-[-0.02em] text-[#121314] tabular-nums">
            {formatFCFA(data.total_revenue)}
          </p>
          <p className="mt-2 text-xs text-[#5C6066] tabular-nums">
            {formatInt(data.total_units_sold)} ventes nettes / {data.total_returns} retours
          </p>
        </div>
      </section>

      {/* Vêtements vs Chaussures Editorial Split */}
      <section
        aria-label="Répartition Vêtements et Chaussures"
        className="grid grid-cols-1 gap-5 sm:grid-cols-2"
      >
        {data.type_breakdown.map((bucket) => {
          const isClothing = bucket.product_type === 'clothing';
          return (
            <button
              key={bucket.product_type}
              type="button"
              onClick={() => onNavigateCatalog(bucket.product_type)}
              className="editorial-card group flex flex-col justify-between gap-4 rounded-xl border border-[#DFDFDA] bg-white p-5 text-left sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-4">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border ${
                    isClothing
                      ? 'border-[#DFDFDA] bg-[#F5F5F3] text-[#121314]'
                      : 'border-[#C8DDD3] bg-[#EEF4F1] text-[#164635]'
                  }`}
                >
                  {isClothing ? (
                    <Shirt className="h-5 w-5 stroke-[1.7]" aria-hidden="true" />
                  ) : (
                    <Footprints className="h-5 w-5 stroke-[1.7]" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-editorial text-[1.25rem] leading-none font-medium text-[#121314] transition-colors group-hover:text-[#164635]">
                      {bucket.label}
                    </h2>
                    <span className="whitespace-nowrap rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-2 py-0.5 font-mono text-[10.5px] font-medium text-[#5C6066]">
                      {isClothing ? 'Âge / XS–XXL' : 'Âge / EU 18–46'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#5C6066] tabular-nums">
                    {bucket.product_count} références / {bucket.variant_count} SKU /{' '}
                    <strong className="font-semibold text-[#121314]">
                      {formatInt(bucket.total_units)} u.
                    </strong>
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-6 border-t border-[#ECECE8] pt-3 sm:border-t-0 sm:pt-0 sm:text-right">
                <div>
                  <p className="text-[11px] font-medium text-[#787D84]">Valorisation</p>
                  <p className="mt-0.5 font-mono text-sm font-semibold text-[#121314] tabular-nums">
                    {formatFCFA(bucket.selling_value)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium text-[#787D84]">Alertes</p>
                  <p
                    className={`mt-0.5 font-mono text-sm font-semibold tabular-nums ${
                      bucket.alert_count > 0 ? 'text-[#8C5311]' : 'text-[#164635]'
                    }`}
                  >
                    {bucket.alert_count}
                  </p>
                </div>
                <ArrowUpRight
                  className="hidden h-4 w-4 text-[#787D84] transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#164635] sm:block"
                  aria-hidden="true"
                />
              </div>
            </button>
          );
        })}
      </section>

      {/* Charts Row: Sales Trend + Category Value */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="rounded-xl border border-[#DFDFDA] bg-white p-6 xl:col-span-7">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[1.3rem] leading-tight font-medium text-[#121314]">
                Dynamique des ventes sur 14 jours
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6066]">
                Unités sorties par jour sur la boutique
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-[#164635] tabular-nums">
              {formatInt(data.total_units_sold)} unités vendues
            </span>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.sales_trend} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="2 4" stroke="#ECECE8" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={formatShortDay}
                  tick={{ fontSize: 11, fill: '#5C6066' }}
                  axisLine={{ stroke: '#DFDFDA' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#5C6066' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F5F5F3' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFDFDA',
                    fontSize: '12px',
                    boxShadow: '0 10px 24px -10px rgba(18,19,20,0.14)',
                    backgroundColor: '#FFFFFF',
                  }}
                  labelFormatter={(label) => formatShortDay(String(label))}
                  formatter={(value: number, name: string) => [
                    name === 'units_sold' ? `${value} unités` : formatFCFA(value),
                    name === 'units_sold' ? 'Ventes' : "Chiffre d'affaires",
                  ]}
                />
                <Bar dataKey="units_sold" fill="#164635" radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-[#DFDFDA] bg-white p-6 xl:col-span-5">
          <div className="mb-5">
            <h2 className="font-editorial text-[1.3rem] leading-tight font-medium text-[#121314]">
              Valorisation par catégorie
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6066]">
              Stock valorisé au prix de vente public (FCFA)
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data.category_breakdown.slice(0, 7)}
                layout="vertical"
                margin={{ top: 4, right: 14, left: 6, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="2 4" stroke="#ECECE8" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(v) => formatAxisFCFA(Number(v))}
                  tick={{ fontSize: 11, fill: '#5C6066' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  width={126}
                  tick={{ fontSize: 11.5, fill: '#121314' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: '#F5F5F3' }}
                  contentStyle={{
                    borderRadius: '10px',
                    border: '1px solid #DFDFDA',
                    fontSize: '12px',
                    boxShadow: '0 10px 24px -10px rgba(18,19,20,0.14)',
                    backgroundColor: '#FFFFFF',
                  }}
                  formatter={(value: number) => [formatFCFA(value), 'Valeur publique']}
                />
                <Bar dataKey="selling_value" radius={[0, 4, 4, 0]} maxBarSize={18}>
                  {data.category_breakdown.slice(0, 7).map((entry, idx) => (
                    <Cell
                      key={entry.category}
                      fill={TONAL_CHART_PALETTE[idx % TONAL_CHART_PALETTE.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Bottom Row: Top Sellers + Priority Alerts */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Sellers */}
        <div className="rounded-xl border border-[#DFDFDA] bg-white p-6 xl:col-span-7">
          <div className="mb-4 flex items-baseline justify-between">
            <div>
              <h2 className="font-editorial text-[1.3rem] leading-tight font-medium text-[#121314]">
                Meilleures ventes
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6066]">
                Classement par volumes nets et chiffre d&apos;affaires généré
              </p>
            </div>
          </div>

          <div className="divide-y divide-[#ECECE8]">
            {data.top_sellers.map((item, index) => {
              const pct = Math.round((item.net_units_sold / maxSold) * 100);
              return (
                <button
                  key={item.product_id}
                  type="button"
                  onClick={() => onOpenProduct(item.product_id)}
                  className="group flex w-full items-center gap-2.5 py-3 text-left transition-colors hover:bg-[#FAFAF8] min-[360px]:gap-3.5 sm:rounded-lg sm:px-2"
                >
                  <span className="hidden w-6 shrink-0 font-mono text-xs font-medium text-[#787D84] tabular-nums min-[340px]:block">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#ECECE8] bg-[#F3F2EE] min-[360px]:h-12 min-[360px]:w-14">
                    {item.image_url ? (
                      <img
                        src={item.image_url}
                        alt={item.product_name}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[13.5px] font-semibold text-[#121314] transition-colors group-hover:text-[#164635]">
                        {item.product_name}
                      </p>
                      <span className="shrink-0 font-mono text-xs font-semibold text-[#121314] tabular-nums">
                        {formatFCFA(item.revenue)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-3 text-[11.5px] text-[#5C6066]">
                      <span className="truncate">
                        {item.brand}
                        <span className="hidden sm:inline"> / {productTypeLabel(item.product_type)}</span>
                      </span>
                      <span className="shrink-0 tabular-nums">
                        <strong className="font-semibold text-[#121314]">
                          {item.net_units_sold}
                        </strong>{' '}
                        vendus
                        <span className="hidden sm:inline"> / {item.current_stock} en stock</span>
                      </span>
                    </div>
                    <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[#ECECE8]">
                      <div
                        className="h-full rounded-full bg-[#164635] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Urgent Alerts (clean hairline rows instead of nested colored boxes) */}
        <div className="rounded-xl border border-[#DFDFDA] bg-white p-6 xl:col-span-5">
          <div className="mb-4 flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-editorial text-[1.3rem] leading-tight font-medium text-[#121314]">
                Alertes prioritaires
              </h2>
              <p className="mt-0.5 text-xs text-[#5C6066]">
                Tailles et pointures à réapprovisionner
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateAlerts}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#164635] hover:underline"
            >
              Tout voir ({data.total_alerts_count})
            </button>
          </div>

          {data.urgent_alerts.length === 0 ? (
            <div className="rounded-lg border border-[#C8DDD3] bg-[#EEF4F1] p-6 text-center">
              <p className="text-sm font-semibold text-[#164635]">Aucune alerte critique</p>
              <p className="mt-1 text-xs text-[#2E5E4B]">
                Toutes les tailles et pointures disposent d&apos;un niveau de stock suffisant.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#ECECE8]">
              {data.urgent_alerts.slice(0, 6).map((alert) => {
                const isOut = alert.stock_status === 'out_of_stock';
                return (
                  <div
                    key={alert.variant_id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${
                            isOut ? 'bg-[#9F1D2C]' : 'bg-[#B9701A]'
                          }`}
                          aria-hidden="true"
                        />
                        <button
                          type="button"
                          onClick={() => onOpenProduct(alert.product_id)}
                          className="truncate text-left text-[13px] font-semibold text-[#121314] hover:text-[#164635]"
                        >
                          {alert.product_name}
                        </button>
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 pl-4 text-[11.5px] text-[#5C6066]">
                        <span className="rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#121314]">
                          {formatSizeLabel(alert.size, alert.product_type)}
                        </span>
                        <span>{alert.color}</span>
                        <span
                          className={`font-mono font-semibold tabular-nums ${
                            isOut ? 'text-[#9F1D2C]' : 'text-[#8C5311]'
                          }`}
                        >
                          {alert.stock_quantity} / seuil {alert.min_stock_threshold}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onQuickRestock(alert)}
                      className="studio-btn inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] px-2.5 font-mono text-[11.5px] font-semibold text-[#121314] hover:border-[#121314] hover:bg-[#121314] hover:text-white"
                    >
                      <RefreshCw className="h-3 w-3" aria-hidden="true" />+{alert.suggested_restock_qty}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Recent Movements Ledger */}
      <div className="overflow-hidden rounded-xl border border-[#DFDFDA] bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#ECECE8] px-6 py-5">
          <div>
            <h2 className="font-editorial text-[1.3rem] leading-tight font-medium text-[#121314]">
              Activité récente du stock
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6066]">
              Dernières entrées fournisseurs, ventes, retours et ajustements
            </p>
          </div>
          <button
            type="button"
            onClick={onNavigateMovements}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#164635] hover:underline"
          >
            Journal complet
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-label="Derniers mouvements de stock"
        >
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFDFDA] bg-[#F7F7F5] text-[11px] font-semibold text-[#5C6066]">
                <th className="py-3 pr-3 pl-6">Flux</th>
                <th className="px-3 py-3">Article &amp; Variante</th>
                <th className="px-3 py-3">Code SKU</th>
                <th className="px-3 py-3 text-right">Variation</th>
                <th className="px-3 py-3 text-right">Stock final</th>
                <th className="py-3 pr-6 pl-3 text-right">Horodatage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECECE8]">
              {data.recent_movements.slice(0, 7).map((m) => {
                const meta = movementTypeMeta(m.movement_type);
                const isPositive = m.quantity_delta > 0;
                return (
                  <tr key={m.id} className="transition-colors hover:bg-[#FAFAF8]">
                    <td className="py-3 pr-3 pl-6">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                      >
                        {isPositive ? (
                          <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                        )}
                        {meta.shortLabel}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => onOpenProduct(m.product_id)}
                        className="text-left font-semibold text-[#121314] hover:text-[#164635]"
                      >
                        {m.product_name}
                      </button>
                      <p className="text-[11px] text-[#5C6066]">
                        {m.brand} / {m.color} / {formatSizeLabel(m.size, m.product_type)}
                      </p>
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-[#5C6066]">{m.sku}</td>
                    <td
                      className={`px-3 py-3 text-right font-mono font-semibold tabular-nums ${
                        isPositive ? 'text-[#164635]' : 'text-[#9F1D2C]'
                      }`}
                    >
                      {isPositive ? `+${m.quantity_delta}` : m.quantity_delta}
                    </td>
                    <td className="px-3 py-3 text-right font-mono font-semibold text-[#121314] tabular-nums">
                      {m.new_stock}
                    </td>
                    <td className="py-3 pr-6 pl-3 text-right text-[#5C6066] tabular-nums">
                      {formatDateTime(m.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
