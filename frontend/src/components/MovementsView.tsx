import { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { MovementType, StockMovement } from '../types/inventory';
import { formatDateTime, formatFCFA, formatSizeLabel, movementTypeMeta } from '../utils/format';

interface MovementsViewProps {
  movements: StockMovement[];
  typeFilter: MovementType | '';
  search: string;
  onChangeTypeFilter: (t: MovementType | '') => void;
  onChangeSearch: (q: string) => void;
  onOpenNewMovement: () => void;
  onOpenProduct: (productId: number) => void;
}

export function MovementsView({
  movements,
  typeFilter,
  search,
  onChangeTypeFilter,
  onChangeSearch,
  onOpenNewMovement,
  onOpenProduct,
}: MovementsViewProps) {
  const [expandedNoteId, setExpandedNoteId] = useState<number | null>(null);

  const summary = movements.reduce(
    (acc, m) => {
      if (m.movement_type === 'restock') acc.restock += m.quantity_delta;
      else if (m.movement_type === 'sale') acc.sale += Math.abs(m.quantity_delta);
      else if (m.movement_type === 'return') acc.ret += m.quantity_delta;
      else acc.adj += 1;
      return acc;
    },
    { restock: 0, sale: 0, ret: 0, adj: 0 },
  );

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 border-b border-[#DFDFDA] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-[2rem] leading-[1.08] font-medium tracking-[-0.02em] text-[#121314] sm:text-[2.4rem]">
            Journal des flux
          </h1>
          <p className="mt-2 max-w-2xl text-[13.5px] text-[#5C6066]">
            Historique complet des entrées fournisseurs, ventes boutique, retours clients et ajustements.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewMovement}
          className="studio-btn inline-flex h-10 items-center gap-2 self-start rounded-lg bg-[#121314] px-4 text-xs font-medium text-white hover:bg-[#164635] sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Nouveau mouvement
        </button>
      </header>

      {/* Unified Counters Band */}
      <section
        aria-label="Synthèse des flux"
        className="grid grid-cols-2 divide-x divide-y divide-[#DFDFDA] overflow-hidden rounded-xl border border-[#DFDFDA] bg-white sm:grid-cols-4 sm:divide-y-0"
      >
        <div className="p-4">
          <p className="text-[11.5px] font-medium text-[#5C6066]">Entrées réappro</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#164635] tabular-nums">
            +{summary.restock}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11.5px] font-medium text-[#5C6066]">Sorties ventes</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#24486E] tabular-nums">
            -{summary.sale}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11.5px] font-medium text-[#5C6066]">Retours clients</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#6B4A2F] tabular-nums">
            +{summary.ret}
          </p>
        </div>
        <div className="p-4">
          <p className="text-[11.5px] font-medium text-[#5C6066]">Ajustements</p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#8C5311] tabular-nums">
            {summary.adj}
          </p>
        </div>
      </section>

      {/* Filter Bar */}
      <search className="flex flex-col gap-3 rounded-xl border border-[#DFDFDA] bg-white p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: '', label: 'Tous les flux' },
            { id: 'restock', label: 'Réapprovisionnements' },
            { id: 'sale', label: 'Ventes' },
            { id: 'return', label: 'Retours' },
            { id: 'adjustment', label: 'Ajustements' },
          ].map((opt) => (
            <button
              key={opt.id || 'all'}
              type="button"
              onClick={() => onChangeTypeFilter(opt.id as MovementType | '')}
              className={`studio-btn h-9 rounded-lg px-3.5 text-xs font-medium ${
                typeFilter === opt.id
                  ? 'bg-[#121314] text-white'
                  : 'bg-[#F5F5F3] text-[#5C6066] hover:text-[#121314]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-72">
          <label htmlFor="movements-search" className="visually-hidden">
            Rechercher un mouvement par SKU, article ou référence
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#787D84]"
            aria-hidden="true"
          />
          <input
            id="movements-search"
            type="search"
            value={search}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="SKU, article, n° commande…"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            className="h-9 w-full rounded-lg border border-[#DFDFDA] bg-[#F7F7F5] pr-8 pl-8.5 text-xs text-[#121314] placeholder:text-[#787D84] transition focus:border-[#121314] focus:bg-white"
          />
          {search && (
            <button
              type="button"
              onClick={() => onChangeSearch('')}
              aria-label="Effacer le filtre"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5C6066] hover:text-[#121314]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </search>

      {/* Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-[#DFDFDA] bg-white">
        <div
          className="table-wrapper"
          tabIndex={0}
          role="region"
          aria-label="Journal des mouvements de stock"
        >
          <table className="w-full min-w-[840px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFDFDA] bg-[#F7F7F5] text-[11px] font-semibold text-[#5C6066]">
                <th className="py-3.5 pr-3 pl-5">Horodatage</th>
                <th className="px-3 py-3.5">Flux</th>
                <th className="px-3 py-3.5">Article &amp; Taille</th>
                <th className="px-3 py-3.5">Code SKU</th>
                <th className="px-3 py-3.5 text-right">Variation</th>
                <th className="px-3 py-3.5 text-right">Avant / Après</th>
                <th className="px-3 py-3.5 text-right">Prix unitaire</th>
                <th className="py-3.5 pr-5 pl-3">Référence &amp; Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECECE8]">
              {movements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-[#5C6066]">
                    Aucun mouvement enregistré pour ces critères.
                  </td>
                </tr>
              ) : (
                movements.map((m) => {
                  const meta = movementTypeMeta(m.movement_type);
                  const isPos = m.quantity_delta > 0;
                  return (
                    <tr key={m.id} className="transition-colors hover:bg-[#FAFAF8]">
                      <td className="py-3.5 pr-3 pl-5 whitespace-nowrap text-[#5C6066] tabular-nums">
                        {formatDateTime(m.created_at)}
                      </td>
                      <td className="px-3 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                        >
                          {isPos ? (
                            <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
                          ) : (
                            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          )}
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-3.5">
                        <button
                          type="button"
                          onClick={() => onOpenProduct(m.product_id)}
                          className="text-left font-semibold text-[#121314] transition-colors hover:text-[#164635]"
                        >
                          {m.product_name}
                        </button>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#5C6066]">
                          <span>{m.brand}</span>
                          <span className="text-[#C9C9C1]" aria-hidden="true">/</span>
                          {m.color_hex && (
                            <span
                              className="h-2.5 w-2.5 rounded-full ring-1 ring-black/15"
                              style={{ backgroundColor: m.color_hex }}
                              aria-hidden="true"
                            />
                          )}
                          <span>{m.color}</span>
                          <span className="rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#121314]">
                            {formatSizeLabel(m.size, m.product_type)}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-[11px] text-[#5C6066]">{m.sku}</td>
                      <td
                        className={`px-3 py-3.5 text-right font-mono text-sm font-semibold tabular-nums ${
                          isPos ? 'text-[#164635]' : 'text-[#9F1D2C]'
                        }`}
                      >
                        {isPos ? `+${m.quantity_delta}` : m.quantity_delta}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-[#5C6066] tabular-nums">
                        {m.previous_stock} →{' '}
                        <strong className="font-semibold text-[#121314]">{m.new_stock}</strong>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-[#121314] tabular-nums">
                        {m.unit_price != null ? formatFCFA(m.unit_price) : '—'}
                      </td>
                      <td className="max-w-56 py-3.5 pr-5 pl-3">
                        {m.reference && (
                          <span className="inline-block rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#121314]">
                            {m.reference}
                          </span>
                        )}
                        {m.note && (
                          <p
                            onClick={() => setExpandedNoteId(expandedNoteId === m.id ? null : m.id)}
                            className={`mt-1 cursor-pointer text-[11px] text-[#5C6066] ${
                              expandedNoteId === m.id ? '' : 'truncate'
                            }`}
                            title={m.note}
                          >
                            {m.note}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
