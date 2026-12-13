import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  MessageCircle,
  Search,
  Store,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { api } from '../services/api';
import {
  DEFAULT_STORE_SETTINGS,
  type Order,
  type OrderStatus,
  type PaymentStatus,
  type StoreSettings,
} from '../types/inventory';
import { downloadClientReceiptPdf } from '../utils/clientReceiptPdf';
import {
  formatDateTime,
  formatFCFA,
  orderStatusMeta,
  paymentMethodMeta,
  paymentStatusMeta,
} from '../utils/format';
import { buildAdminToCustomerWhatsAppUrl } from '../utils/whatsapp';

interface OrdersAdminViewProps {
  orders: Order[];
  settings?: StoreSettings;
  onOpenReceipt: (order: Order) => void;
  onOrdersUpdated: (message: string) => void;
  onOpenStorefront: () => void;
}

const ORDER_STATUS_OPTIONS: Array<{ value: OrderStatus; label: string }> = [
  { value: 'confirmed', label: 'Confirmée' },
  { value: 'preparing', label: 'En préparation' },
  { value: 'shipped', label: 'En livraison' },
  { value: 'delivered', label: 'Livrée' },
  { value: 'cancelled', label: 'Annulée (réintègre le stock)' },
];

export function OrdersAdminView({
  orders,
  settings = DEFAULT_STORE_SETTINGS,
  onOpenReceipt,
  onOrdersUpdated,
  onOpenStorefront,
}: OrdersAdminViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'' | OrderStatus>('');
  const [payFilter, setPayFilter] = useState<'' | PaymentStatus>('');
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null);
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter && o.order_status !== statusFilter) return false;
      if (payFilter && o.payment_status !== payFilter) return false;
      if (q) {
        return (
          o.order_number.toLowerCase().includes(q) ||
          o.customer_name.toLowerCase().includes(q) ||
          o.customer_phone.toLowerCase().includes(q) ||
          o.payment_reference.toLowerCase().includes(q) ||
          (o.shipping_city ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [orders, search, statusFilter, payFilter]);

  const stats = useMemo(() => {
    const activeOrders = orders.filter((o) => o.order_status !== 'cancelled');
    const paidTotal = activeOrders
      .filter((o) => o.payment_status === 'paid')
      .reduce((s, o) => s + o.total_amount, 0);
    const pendingCodOrders = activeOrders.filter((o) => o.payment_status === 'pending_cod');
    const pendingCodTotal = pendingCodOrders.reduce((s, o) => s + o.total_amount, 0);
    const inProgress = activeOrders.filter(
      (o) =>
        o.order_status === 'confirmed' ||
        o.order_status === 'preparing' ||
        o.order_status === 'shipped',
    ).length;

    return {
      totalCount: orders.length,
      paidTotal,
      pendingCodCount: pendingCodOrders.length,
      pendingCodTotal,
      inProgress,
    };
  }, [orders]);

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    if (nextStatus === order.order_status) return;
    setBusyOrderId(order.id);
    try {
      await api.updateOrderStatus(order.id, { order_status: nextStatus });
      onOrdersUpdated(
        nextStatus === 'cancelled'
          ? `Commande ${order.order_number} annulée et stock réintégré automatiquement.`
          : `Statut de ${order.order_number} mis à jour : ${orderStatusMeta(nextStatus).label}.`,
      );
    } catch (err) {
      onOrdersUpdated(
        err instanceof Error ? err.message : 'Impossible de modifier le statut.',
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleMarkPaid = async (order: Order) => {
    setBusyOrderId(order.id);
    try {
      await api.updateOrderStatus(order.id, {
        payment_status: 'paid',
        order_status: order.order_status === 'confirmed' ? 'delivered' : order.order_status,
      });
      onOrdersUpdated(`Paiement encaissé pour la commande ${order.order_number}.`);
    } catch (err) {
      onOrdersUpdated(
        err instanceof Error ? err.message : "Impossible de valider l'encaissement.",
      );
    } finally {
      setBusyOrderId(null);
    }
  };

  const handleQuickDownloadPdf = async (order: Order) => {
    setDownloadingId(order.id);
    try {
      await api.downloadReceiptPdf(order);
    } catch {
      await downloadClientReceiptPdf(order);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-[#121314]">
            Commandes &amp; Reçus
          </h1>
          <p className="mt-1 text-sm text-[#5C6066]">
            Suivez les achats en ligne EstouKids, encaissez les paiements à la livraison et téléchargez les reçus PDF.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenStorefront}
          className="studio-btn inline-flex items-center gap-2 rounded-lg bg-[#25687D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1C5162]"
        >
          <Store className="h-4 w-4" aria-hidden="true" />
          Ouvrir la boutique client
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-[#DFDFDA] bg-[#DFDFDA] sm:grid-cols-2 xl:grid-cols-4">
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-[#5C6066]">Commandes enregistrées</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#121314] tabular-nums">
            {stats.totalCount}
          </p>
          <p className="mt-1 text-xs text-[#5C6066]">{stats.inProgress} en cours de traitement</p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-[#5C6066]">Ventes encaissées</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#164635] tabular-nums">
            {formatFCFA(stats.paidTotal)}
          </p>
          <p className="mt-1 text-xs text-[#5C6066]">Wave, Orange Money, MoMo, CB &amp; réglées</p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-[#5C6066]">À encaisser (Livraison)</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#8C5311] tabular-nums">
            {formatFCFA(stats.pendingCodTotal)}
          </p>
          <p className="mt-1 text-xs text-[#5C6066]">
            {stats.pendingCodCount} commande{stats.pendingCodCount > 1 ? 's' : ''} en attente
          </p>
        </div>
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-[#5C6066]">Déduction de stock</p>
          <p className="mt-2 text-lg font-semibold text-[#25687D]">Automatique</p>
          <p className="mt-1 text-xs text-[#5C6066]">
            Réintégration auto en cas d&apos;annulation
          </p>
        </div>
      </div>

      {/* Filters */}
      <search className="flex flex-col gap-3 rounded-xl border border-[#DFDFDA] bg-white p-3.5 md:flex-row md:items-center md:justify-between">
        <div className="relative flex-1 md:max-w-sm">
          <label htmlFor="orders-search" className="visually-hidden">
            Rechercher une commande
          </label>
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#787D84]"
            aria-hidden="true"
          />
          <input
            id="orders-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="N° commande, nom, téléphone, réf. Wave/OM…"
            autoCorrect="off"
            spellCheck={false}
            className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] py-2 pr-8 pl-9 text-xs text-[#121314] focus:border-[#25687D] focus:bg-white"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Effacer"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-[#5C6066]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filtrer par statut de commande"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as '' | OrderStatus)}
            className="rounded-lg border border-[#DFDFDA] bg-white px-2.5 py-2 text-xs font-medium text-[#121314]"
          >
            <option value="">Tous les statuts livraison</option>
            <option value="confirmed">Confirmées</option>
            <option value="preparing">En préparation</option>
            <option value="shipped">En livraison</option>
            <option value="delivered">Livrées</option>
            <option value="cancelled">Annulées</option>
          </select>

          <select
            aria-label="Filtrer par statut de paiement"
            value={payFilter}
            onChange={(e) => setPayFilter(e.target.value as '' | PaymentStatus)}
            className="rounded-lg border border-[#DFDFDA] bg-white px-2.5 py-2 text-xs font-medium text-[#121314]"
          >
            <option value="">Tous les paiements</option>
            <option value="paid">Payées</option>
            <option value="pending_cod">À payer à la livraison</option>
            <option value="refunded">Remboursées</option>
          </select>
        </div>
      </search>

      {/* Orders Table */}
      <div className="overflow-hidden rounded-xl border border-[#DFDFDA] bg-white">
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Liste des commandes clients">
          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#DFDFDA] bg-[#F7F7F5] text-[11px] font-semibold text-[#5C6066]">
                <th className="py-3 pr-3 pl-4">Commande &amp; Date</th>
                <th className="px-3 py-3">Client &amp; Réception</th>
                <th className="px-3 py-3">Articles</th>
                <th className="px-3 py-3">Paiement</th>
                <th className="px-3 py-3 text-right">Total TTC</th>
                <th className="px-3 py-3">Avancement</th>
                <th className="py-3 pr-4 pl-3 text-right">Reçu &amp; Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECECE8]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-sm text-[#5C6066]">
                    Aucune commande ne correspond à ces filtres.
                  </td>
                </tr>
              ) : (
                filtered.map((order) => {
                  const payMeta = paymentMethodMeta(order.payment_method);
                  const paySt = paymentStatusMeta(order.payment_status);
                  const isCancelled = order.order_status === 'cancelled';

                  return (
                    <tr key={order.id} className="hover:bg-[#FAFAF8]">
                      <td className="py-3 pr-3 pl-4 whitespace-nowrap">
                        <p className="font-mono text-xs font-bold text-[#121314]">
                          {order.order_number}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#5C6066]">
                          {formatDateTime(order.created_at)}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        <p className="font-semibold text-[#121314]">{order.customer_name}</p>
                        <p className="text-[11px] text-[#5C6066]">{order.customer_phone}</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[#5C6066]">
                          {order.delivery_method === 'pickup' ? (
                            <>
                              <Store className="h-3 w-3 text-[#25687D]" aria-hidden="true" />
                              Retrait boutique
                            </>
                          ) : (
                            <>
                              <Truck className="h-3 w-3 text-[#25687D]" aria-hidden="true" />
                              {order.shipping_city || 'Livraison'}
                            </>
                          )}
                        </p>
                      </td>

                      <td className="px-3 py-3 max-w-52">
                        <p className="font-medium text-[#121314] tabular-nums">
                          {order.items_count} article{order.items_count > 1 ? 's' : ''}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-[#5C6066]">
                          {order.items.map((i) => `${i.product_name} (${i.size})`).join(', ')}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold ${payMeta.accentBg} ${payMeta.accentText}`}
                        >
                          {payMeta.shortLabel}
                        </span>
                        <div className="mt-1">
                          <span
                            className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${paySt.badgeClass}`}
                          >
                            {paySt.label}
                          </span>
                        </div>
                        <p className="mt-0.5 font-mono text-[10px] text-[#787D84]">
                          {order.payment_reference}
                        </p>
                      </td>

                      <td className="px-3 py-3 text-right whitespace-nowrap">
                        <p className="font-mono text-sm font-bold text-[#121314] tabular-nums">
                          {formatFCFA(order.total_amount)}
                        </p>
                        <p className="text-[10px] text-[#5C6066]">
                          {order.shipping_fee === 0 ? 'Retrait boutique' : `+${formatFCFA(order.shipping_fee)} livr.`}
                        </p>
                      </td>

                      <td className="px-3 py-3">
                        {isCancelled ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#EEC4C9] bg-[#FDF2F3] px-2.5 py-1 text-[11px] font-semibold text-[#9F1D2C]">
                            <XCircle className="h-3 w-3" aria-hidden="true" />
                            Annulée
                          </span>
                        ) : (
                          <select
                            aria-label={`Statut de la commande ${order.order_number}`}
                            disabled={busyOrderId === order.id}
                            value={order.order_status}
                            onChange={(e) =>
                              handleStatusChange(order, e.target.value as OrderStatus)
                            }
                            className="rounded-lg border border-[#DFDFDA] bg-white px-2 py-1.5 text-xs font-medium text-[#121314]"
                          >
                            {ORDER_STATUS_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        )}
                      </td>

                      <td className="py-3 pr-4 pl-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {order.payment_status === 'pending_cod' && !isCancelled && (
                            <button
                              type="button"
                              disabled={busyOrderId === order.id}
                              onClick={() => handleMarkPaid(order)}
                              className="studio-btn inline-flex items-center gap-1 rounded-lg border border-[#C8DDD3] bg-[#EEF4F1] px-2.5 py-1.5 text-[11px] font-semibold text-[#164635] hover:border-[#164635]"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Encaisser
                            </button>
                          )}
                          <a
                            href={buildAdminToCustomerWhatsAppUrl(order, settings)}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Notifier le client sur WhatsApp"
                            aria-label={`Notifier ${order.customer_name} sur WhatsApp`}
                            className="studio-btn inline-flex items-center justify-center rounded-lg bg-[#1E8E4E] p-1.5 text-white hover:bg-[#17723E]"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                          <button
                            type="button"
                            onClick={() => onOpenReceipt(order)}
                            className="studio-btn inline-flex items-center gap-1 rounded-lg border border-[#DFDFDA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#121314] hover:border-[#25687D] hover:text-[#25687D]"
                          >
                            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                            Reçu
                          </button>
                          <button
                            type="button"
                            disabled={downloadingId === order.id}
                            onClick={() => handleQuickDownloadPdf(order)}
                            title="Télécharger le reçu PDF"
                            aria-label={`Télécharger le PDF ${order.order_number}`}
                            className="studio-btn inline-flex items-center justify-center rounded-lg bg-[#121314] p-1.5 text-white hover:bg-[#25687D] disabled:opacity-50"
                          >
                            <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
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
