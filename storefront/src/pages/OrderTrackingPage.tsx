import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Loader2,
  MessageCircle,
  Package,
  Search,
  Store,
  Truck,
} from 'lucide-react';
import { lookupOrderTracking, readLocalOrders } from '../services/storefrontApi';
import type { Order, OrderTrackingRecord, StoreSettings } from '../types/store';
import {
  formatDateTime,
  formatFCFA,
  orderStatusMeta,
  paymentMethodMeta,
  paymentStatusMeta,
} from '../utils/format';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

interface OrderTrackingPageProps {
  settings: StoreSettings;
  onOpenReceipt: (order: Order) => void;
}

const TIMELINE_STEPS = [
  { key: 'confirmed', label: 'Enregistrée' },
  { key: 'preparing', label: 'En préparation' },
  { key: 'shipped', label: 'En livraison' },
  { key: 'delivered', label: 'Livrée' },
];

export function OrderTrackingPage({ settings, onOpenReceipt }: OrderTrackingPageProps) {
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tracking, setTracking] = useState<OrderTrackingRecord | null>(null);
  const localOrders = readLocalOrders();

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setError(null);
    setSearching(true);
    try {
      const record = await lookupOrderTracking(query);
      setTracking(record);
    } catch (err) {
      setTracking(null);
      setError(err instanceof Error ? err.message : 'Impossible de retrouver cette commande.');
    } finally {
      setSearching(false);
    }
  };

  const inspectOrderNumber = async (orderNumber: string) => {
    setQuery(orderNumber);
    setError(null);
    setSearching(true);
    try {
      const record = await lookupOrderTracking(orderNumber);
      setTracking(record);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de retrouver cette commande.');
    } finally {
      setSearching(false);
    }
  };

  const statusMeta = tracking ? orderStatusMeta(tracking.order_status) : null;
  const payMeta = tracking ? paymentMethodMeta(tracking.payment_method) : null;
  const payStatus = tracking ? paymentStatusMeta(tracking.payment_status, tracking.payment_method) : null;
  const matchingLocalOrder = tracking
    ? localOrders.find((o) => o.order_number === tracking.order_number) ?? null
    : null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <h1 className="font-editorial section-display font-medium text-[#231915]">
          Suivre ma commande
        </h1>
        <p className="mt-2.5 text-[15px] text-[#62564F]">
          Saisissez votre numéro de commande (ex : <span className="font-mono text-[#231915]">EST-2026-8K4M2P</span>) pour connaître son avancement en direct depuis notre boutique.
        </p>
      </div>

      {/* Lookup Form */}
      <form
        onSubmit={handleLookup}
        className="mt-8 rounded-3xl border border-[#E5DDD2] bg-white p-6 shadow-xs"
      >
        <label htmlFor="tracking-order-input" className="block text-xs font-semibold text-[#231915]">
          Numéro de commande ou code reçu
        </label>
        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#857870]"
              aria-hidden="true"
            />
            <input
              id="tracking-order-input"
              type="text"
              required
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="EST-2026-XXXXXX"
              className="w-full rounded-full border border-[#E5DDD2] bg-[#FBF9F5] py-3 pr-4 pl-11 font-mono text-sm uppercase text-[#231915] focus:border-[#1F6478] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="maison-btn inline-flex items-center justify-center gap-2 rounded-full bg-[#1F6478] px-7 py-3 text-sm font-semibold text-white hover:bg-[#164C5C] disabled:opacity-55"
          >
            {searching ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Recherche…
              </>
            ) : (
              'Vérifier le statut'
            )}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#F0C6CE] bg-[#FDF2F4] px-4 py-3 text-xs font-medium text-[#A0253A]"
          >
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}
      </form>

      {/* Live Tracking Result */}
      {tracking && statusMeta && payMeta && payStatus && (
        <section
          aria-labelledby="tracking-result-title"
          className="mt-8 rounded-3xl border border-[#E5DDD2] bg-white p-6 sm:p-8"
        >
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5DDD2] pb-6 sm:flex-row sm:items-start">
            <div>
              <p className="text-xs font-medium text-[#1F6478]">Suivi en direct</p>
              <h2
                id="tracking-result-title"
                className="mt-1 font-mono text-2xl font-bold text-[#231915]"
              >
                {tracking.order_number}
              </h2>
              <p className="mt-1 text-xs text-[#62564F]">
                Passée le {formatDateTime(tracking.created_at)} · Mise à jour le{' '}
                {formatDateTime(tracking.updated_at)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
              <span
                className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${payStatus.badgeClass}`}
              >
                {payStatus.label}
              </span>
            </div>
          </div>

          <p className="mt-5 text-sm text-[#231915]">{statusMeta.description}</p>

          {/* Progress Steps */}
          {tracking.order_status !== 'cancelled' && (
            <ol className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {TIMELINE_STEPS.map((step, idx) => {
                const done = statusMeta.stepIndex >= idx;
                return (
                  <li
                    key={step.key}
                    className={`rounded-2xl border p-3.5 text-xs ${
                      done
                        ? 'border-[#1F6478] bg-[#EAF4F7]/70 font-semibold text-[#164C5C]'
                        : 'border-[#E5DDD2] bg-[#FBF9F5] text-[#857870]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2
                        className={`h-4 w-4 ${done ? 'text-[#1F6478]' : 'text-[#D0C6B8]'}`}
                        aria-hidden="true"
                      />
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {/* Items & Totals Summary */}
          <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-12">
            <div className="md:col-span-7">
              <h3 className="text-xs font-semibold text-[#231915]">
                Articles ({tracking.items_count})
              </h3>
              <ul className="mt-3 divide-y divide-[#EFE9DF] rounded-2xl border border-[#E5DDD2] bg-[#FBF9F5] px-4">
                {tracking.items_summary.map((item, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#231915]">{item.product_name}</p>
                      <p className="text-[#62564F]">
                        {item.color} · {item.size} · ×{item.quantity}
                      </p>
                    </div>
                    <span className="font-mono font-semibold text-[#231915] tabular-nums">
                      {formatFCFA(item.line_total)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col justify-between rounded-2xl bg-[#F2ECE3]/75 p-5 text-xs md:col-span-5">
              <div className="space-y-2.5">
                <p className="flex items-center gap-2 font-semibold text-[#231915]">
                  {tracking.delivery_method === 'pickup' ? (
                    <>
                      <Store className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                      Retrait en boutique
                    </>
                  ) : (
                    <>
                      <Truck className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                      Livraison ({tracking.shipping_city || 'Abidjan'})
                    </>
                  )}
                </p>
                <p className="text-[#62564F]">Mode de paiement : {payMeta.label}</p>
                <div className="space-y-1.5 border-t border-[#DFD5C7] pt-3">
                  <div className="flex justify-between text-[#62564F]">
                    <span>Sous-total</span>
                    <span className="font-mono text-[#231915]">{formatFCFA(tracking.subtotal)}</span>
                  </div>
                  {tracking.discount_amount > 0 && (
                    <div className="flex justify-between font-semibold text-[#1D5A44]">
                      <span>Remise</span>
                      <span className="font-mono">-{formatFCFA(tracking.discount_amount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-[#62564F]">
                    <span>Livraison</span>
                    <span className="font-mono text-[#231915]">
                      {tracking.shipping_fee === 0 ? 'Offerte' : formatFCFA(tracking.shipping_fee)}
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between border-t border-[#DFD5C7] pt-2.5">
                    <span className="text-sm font-bold text-[#231915]">Total</span>
                    <span className="font-mono text-lg font-bold text-[#1F6478]">
                      {formatFCFA(tracking.total_amount)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2">
                {matchingLocalOrder && (
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(matchingLocalOrder)}
                    className="maison-btn inline-flex items-center justify-center gap-2 rounded-full bg-[#231915] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F6478]"
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    Ouvrir mon reçu PDF
                  </button>
                )}
                <a
                  href={buildGeneralWhatsAppUrl(
                    settings,
                    `Bonjour ${settings.store_name}, j'aimerais un point sur ma commande ${tracking.order_number}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="maison-btn inline-flex items-center justify-center gap-2 rounded-full border border-[#1D5A44] bg-white px-4 py-2.5 text-xs font-semibold text-[#1D5A44] hover:bg-[#EEF6F2]"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  Contacter la boutique
                </a>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Recent Orders on this Device */}
      {localOrders.length > 0 && (
        <section aria-labelledby="recent-orders-heading" className="mt-12">
          <h2 id="recent-orders-heading" className="font-editorial text-2xl font-medium text-[#231915]">
            Vos commandes récentes sur cet appareil
          </h2>
          <div className="mt-4 space-y-3">
            {localOrders.slice(0, 6).map((ord) => (
              <div
                key={ord.order_number}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-[#E5DDD2] bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EAF4F7] text-[#1F6478]">
                    <Package className="h-4.5 w-4.5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-mono text-sm font-bold text-[#231915]">{ord.order_number}</p>
                    <p className="text-xs text-[#62564F]">
                      {formatDateTime(ord.created_at)} · {ord.items_count} article
                      {ord.items_count > 1 ? 's' : ''} · {formatFCFA(ord.total_amount)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void inspectOrderNumber(ord.order_number)}
                    className="rounded-full border border-[#E5DDD2] bg-[#FBF9F5] px-4 py-2 text-xs font-semibold text-[#231915] hover:border-[#1F6478]"
                  >
                    Statut en direct
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReceipt(ord)}
                    className="rounded-full bg-[#231915] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1F6478]"
                  >
                    Reçu PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
