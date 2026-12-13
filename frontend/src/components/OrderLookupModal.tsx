import { useState, type FormEvent } from 'react';
import { AlertTriangle, FileText, Loader2, Phone, Search, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { api } from '../services/api';
import type { Order } from '../types/inventory';
import { formatDateTime, formatFCFA, orderStatusMeta } from '../utils/format';

interface OrderLookupModalProps {
  open: boolean;
  recentOrders?: Order[];
  onClose: () => void;
  onFoundOrder: (order: Order) => void;
}

export function OrderLookupModal({
  open,
  recentOrders = [],
  onClose,
  onFoundOrder,
}: OrderLookupModalProps) {
  const dialogRef = useModalDialog(open, onClose);
  const [mode, setMode] = useState<'order' | 'phone'>('order');
  const [query, setQuery] = useState('');
  const [phoneQuery, setPhoneQuery] = useState('+225 ');
  const [phoneResults, setPhoneResults] = useState<Order[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setPhoneResults(null);
    setLoading(true);
    try {
      if (mode === 'order') {
        if (!query.trim()) return;
        const found = await api.lookupOrder(query.trim());
        onClose();
        onFoundOrder(found);
      } else {
        const list = await api.listOrdersByPhone(phoneQuery.trim());
        setPhoneResults(list);
        if (list.length === 0) {
          setError('Aucune commande associée à ce numéro de téléphone.');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Aucune commande trouvée avec ces informations.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="lookup-modal-title"
      closedby="any"
      className="atelier-dialog max-w-lg"
    >
      <div className="overflow-hidden rounded-2xl border border-[#DFDFDA] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#ECECE8] px-5 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-[#25687D]" aria-hidden="true" />
            <h1 id="lookup-modal-title" className="font-editorial text-xl font-medium text-[#121314]">
              Mes commandes &amp; reçus
            </h1>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-lg p-1.5 text-[#5C6066] hover:bg-[#F5F5F3]"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="border-b border-[#ECECE8] bg-[#F5F5F3] px-5 py-2.5">
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#ECECE8] p-1">
            <button
              type="button"
              onClick={() => {
                setMode('order');
                setError(null);
                setPhoneResults(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                mode === 'order' ? 'bg-white text-[#121314] shadow-2xs' : 'text-[#5C6066]'
              }`}
            >
              Par n° de commande
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('phone');
                setError(null);
              }}
              className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                mode === 'phone' ? 'bg-white text-[#121314] shadow-2xs' : 'text-[#5C6066]'
              }`}
            >
              Mon historique (téléphone)
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-[#EEC4C9] bg-[#FDF2F3] px-3.5 py-2.5 text-xs text-[#9F1D2C]"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'order' ? (
            <div>
              <label htmlFor="lookup-order-num" className="mb-1 block text-xs font-semibold text-[#121314]">
                N° de commande ou référence paiement
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#787D84]"
                  aria-hidden="true"
                />
                <input
                  id="lookup-order-num"
                  type="text"
                  required
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="EST-2026-0001"
                  autoCorrect="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] py-2.5 pr-3 pl-9 font-mono text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                />
              </div>
            </div>
          ) : (
            <div>
              <label htmlFor="lookup-phone" className="mb-1 block text-xs font-semibold text-[#121314]">
                Votre numéro de téléphone
              </label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#787D84]"
                  aria-hidden="true"
                />
                <input
                  id="lookup-phone"
                  type="tel"
                  required
                  value={phoneQuery}
                  onChange={(e) => setPhoneQuery(e.target.value)}
                  placeholder="+225 07 48 12 90 11"
                  className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] py-2.5 pr-3 pl-9 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="studio-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#25687D] py-2.5 text-xs font-semibold text-white hover:bg-[#1C5162] disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Recherche…
              </>
            ) : mode === 'order' ? (
              'Afficher mon reçu'
            ) : (
              'Retrouver toutes mes commandes'
            )}
          </button>

          {phoneResults && phoneResults.length > 0 && (
            <div className="max-h-56 space-y-2 overflow-y-auto border-t border-[#ECECE8] pt-3">
              {phoneResults.map((ord) => {
                const st = orderStatusMeta(ord.order_status);
                return (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onFoundOrder(ord);
                    }}
                    className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] p-3 text-left transition hover:border-[#25687D] hover:bg-white"
                  >
                    <div>
                      <p className="font-mono text-xs font-bold text-[#121314]">
                        {ord.order_number}
                      </p>
                      <p className="text-[11px] text-[#5C6066]">
                        {formatDateTime(ord.created_at)} · {ord.items_count} art.
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-mono text-xs font-bold text-[#121314] tabular-nums">
                        {formatFCFA(ord.total_amount)}
                      </p>
                      <span
                        className={`mt-0.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.badgeClass}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {mode === 'order' && recentOrders.length > 0 && (
            <div className="border-t border-[#ECECE8] pt-3">
              <p className="mb-2 text-[11px] font-medium text-[#5C6066]">
                Commandes récentes :
              </p>
              <div className="flex flex-wrap gap-1.5">
                {recentOrders.slice(0, 4).map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onFoundOrder(o);
                    }}
                    className="rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-2.5 py-1 font-mono text-[11px] font-medium text-[#121314] hover:border-[#25687D] hover:text-[#25687D]"
                  >
                    {o.order_number}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </div>
    </dialog>
  );
}
