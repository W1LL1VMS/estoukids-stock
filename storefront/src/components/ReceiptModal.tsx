import { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  MapPin,
  MessageCircle,
  Printer,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import type { Order, StoreSettings } from '../types/store';
import {
  formatDateTime,
  formatFCFA,
  formatSizeLabel,
  orderStatusMeta,
  paymentMethodMeta,
  paymentStatusMeta,
} from '../utils/format';
import { buildOrderConfirmationWhatsAppUrl } from '../utils/whatsapp';

interface ReceiptModalProps {
  order: Order | null;
  settings: StoreSettings;
  onClose: () => void;
  onNotify?: (msg: string, kind?: 'success' | 'error') => void;
}

export function ReceiptModal({ order, settings, onClose, onNotify }: ReceiptModalProps) {
  const dialogRef = useModalDialog(Boolean(order), onClose);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!order) {
      setQrUrl(null);
      return;
    }
    let active = true;
    import('../utils/receiptPdf')
      .then(({ buildReceiptQrDataUrl }) => buildReceiptQrDataUrl(order))
      .then((url) => {
        if (active) setQrUrl(url);
      })
      .catch(() => {
        if (active) setQrUrl(null);
      });
    return () => {
      active = false;
    };
  }, [order]);

  const handleDownloadPdf = async () => {
    if (!order) return;
    setDownloading(true);
    try {
      const { downloadReceiptPdf } = await import('../utils/receiptPdf');
      await downloadReceiptPdf(order, settings);
      onNotify?.(`Reçu PDF ${order.order_number} téléchargé.`);
    } catch {
      onNotify?.('Impossible de générer le reçu PDF.', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyOrderNumber = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const payMethod = order ? paymentMethodMeta(order.payment_method) : null;
  const payStatus = order ? paymentStatusMeta(order.payment_status, order.payment_method) : null;
  const ordStatus = order ? orderStatusMeta(order.order_status) : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="receipt-dialog-title"
      closedby="any"
      className="maison-dialog max-w-2xl"
    >
      {order && payMethod && payStatus && ordStatus && (
        <div className="receipt-print-sheet flex max-h-[92dvh] flex-col overflow-hidden rounded-3xl border border-[#E5DDD2] bg-white shadow-2xl">
          {/* Top Action Bar */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DDD2] bg-[#EEF6F2] px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#1D5A44]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Commande enregistrée et transmise à la boutique</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildOrderConfirmationWhatsAppUrl(order, settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="maison-btn inline-flex items-center gap-1.5 rounded-full bg-[#1D5A44] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#154533]"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Confirmer sur WhatsApp
              </a>
              <button
                type="button"
                onClick={() => window.print()}
                className="maison-btn inline-flex items-center gap-1.5 rounded-full border border-[#D8CEC0] bg-white px-3 py-1.5 text-xs font-semibold text-[#231915] hover:border-[#231915]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Imprimer
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPdf}
                className="maison-btn inline-flex items-center gap-1.5 rounded-full bg-[#1F6478] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#164C5C] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {downloading ? 'PDF…' : 'Télécharger PDF'}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le reçu"
                className="rounded-full p-1.5 text-[#62564F] hover:bg-black/5 hover:text-[#231915]"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Printable Body */}
          <div className="overflow-y-auto px-4 py-5 min-[360px]:px-6 min-[360px]:py-6 sm:px-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[#E5DDD2] pb-5 sm:flex-row sm:items-start">
              <div className="flex items-center gap-3.5">
                <img
                  src="/logo-estoukids.jpg"
                  alt={settings.store_name}
                  className="h-13 w-13 rounded-full border border-[#E5DDD2] object-cover"
                />
                <div>
                  <h1
                    id="receipt-dialog-title"
                    className="font-editorial text-2xl leading-none font-medium text-[#231915]"
                  >
                    {settings.store_name}
                  </h1>
                  <p className="mt-1 text-xs text-[#62564F]">{settings.tagline}</p>
                  <p className="text-[11px] text-[#857870]">
                    {settings.whatsapp_phone} · {settings.contact_email}
                  </p>
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-semibold text-[#1F6478]">Bon de commande &amp; reçu</p>
                <button
                  type="button"
                  onClick={handleCopyOrderNumber}
                  className="no-print mt-0.5 inline-flex items-center gap-1.5 font-mono text-base font-bold text-[#231915] hover:text-[#1F6478]"
                >
                  {order.order_number}
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#1D5A44]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#857870]" aria-hidden="true" />
                  )}
                </button>
                <p className="hidden font-mono text-base font-bold text-[#231915] print:block">
                  {order.order_number}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 sm:justify-end">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${payStatus.badgeClass}`}
                  >
                    {payStatus.label}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${ordStatus.badgeClass}`}
                  >
                    {ordStatus.label}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-2xl bg-[#FBF9F5] p-4">
                <p className="text-xs font-semibold text-[#1F6478]">Cliente &amp; Réception</p>
                <p className="mt-1.5 text-sm font-semibold text-[#231915]">{order.customer_name}</p>
                <p className="mt-0.5 text-xs text-[#62564F]">{order.customer_phone}</p>
                {order.customer_email && (
                  <p className="text-xs text-[#62564F]">{order.customer_email}</p>
                )}
                <p className="mt-2 flex items-start gap-1.5 text-xs text-[#231915]">
                  {order.delivery_method === 'pickup' ? (
                    <>
                      <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F6478]" aria-hidden="true" />
                      <span>Retrait boutique ({settings.store_address})</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F6478]" aria-hidden="true" />
                      <span>
                        {[order.shipping_address, order.shipping_city].filter(Boolean).join(', ') ||
                          'Livraison express'}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="rounded-2xl bg-[#FBF9F5] p-4">
                <p className="text-xs font-semibold text-[#1F6478]">Règlement</p>
                <p className="mt-1.5 text-sm font-semibold text-[#231915]">{payMethod.label}</p>
                <p className="mt-0.5 font-mono text-xs text-[#62564F]">
                  Réf : <strong className="text-[#231915]">{order.payment_reference}</strong>
                </p>
                <p className="mt-0.5 text-xs text-[#62564F]">
                  Date : {formatDateTime(order.created_at)}
                </p>
                {order.payment_account_masked && (
                  <p className="mt-0.5 font-mono text-xs text-[#62564F]">
                    Compte : {order.payment_account_masked}
                  </p>
                )}
              </div>
            </div>

            {/* Line Items — keyboard-scrollable table wrapper for narrow cover screens */}
            <div
              tabIndex={0}
              role="region"
              aria-label="Articles commandés"
              className="table-scroll mt-5 rounded-2xl border border-[#E5DDD2]"
            >
              <table className="w-full min-w-[290px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#231915] text-white">
                    <th className="py-2.5 pr-2 pl-3.5 font-medium">Article</th>
                    <th className="px-2 py-2.5 text-center font-medium">Qté</th>
                    <th className="px-2 py-2.5 text-right font-medium">Prix</th>
                    <th className="py-2.5 pr-3.5 pl-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFE9DF]">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-2 pl-3.5">
                        <p className="font-semibold text-[#231915]">{item.product_name}</p>
                        <p className="mt-0.5 text-[11px] text-[#62564F]">
                          {item.brand} · {item.color} ·{' '}
                          <strong className="text-[#231915]">
                            {formatSizeLabel(item.size, item.product_type)}
                          </strong>
                        </p>
                      </td>
                      <td className="px-2 py-3 text-center font-mono font-semibold text-[#231915] tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#62564F] tabular-nums">
                        {formatFCFA(item.unit_price)}
                      </td>
                      <td className="py-3 pr-3.5 pl-2 text-right font-mono font-semibold text-[#231915] tabular-nums">
                        {formatFCFA(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* QR + Totals */}
            <div className="mt-5 flex flex-col justify-between gap-5 sm:flex-row sm:items-stretch">
              <div className="flex items-center gap-3.5 rounded-2xl border border-[#E5DDD2] bg-white p-3.5">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-[#EFE9DF] bg-white p-1">
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt={`QR code ${order.order_number}`}
                      className="h-full w-full"
                    />
                  ) : (
                    <div className="h-20 w-20 animate-pulse rounded bg-[#F2ECE3]" />
                  )}
                </div>
                <div className="space-y-1 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-[#231915]">
                    <ShieldCheck className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                    Reçu vérifiable
                  </p>
                  <p className="font-mono text-[11px] text-[#62564F]">{order.receipt_code}</p>
                  <p className="text-[11px] leading-relaxed text-[#62564F]">
                    Conservez ce numéro pour suivre votre commande et profiter de l&apos;échange sous 7 jours.
                  </p>
                </div>
              </div>

              <div className="flex w-full flex-col justify-between rounded-2xl bg-[#F2ECE3]/75 p-4 sm:w-auto sm:min-w-60">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#62564F]">
                    <span>Sous-total ({order.items_count} art.)</span>
                    <span className="font-mono font-medium text-[#231915] tabular-nums">
                      {formatFCFA(order.subtotal)}
                    </span>
                  </div>
                  {order.discount_amount > 0 && (
                    <div className="flex items-center justify-between font-semibold text-[#1D5A44]">
                      <span>Remise ({order.promo_code ?? 'PROMO'})</span>
                      <span className="font-mono tabular-nums">
                        -{formatFCFA(order.discount_amount)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#62564F]">
                    <span>Livraison</span>
                    <span className="font-mono font-semibold text-[#231915] tabular-nums">
                      {order.shipping_fee === 0 ? 'Offerte' : formatFCFA(order.shipping_fee)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-[#DFD5C7] pt-3">
                  <span className="text-xs font-bold text-[#1F6478]">Total TTC</span>
                  <span className="font-mono text-lg font-bold text-[#231915] tabular-nums">
                    {formatFCFA(order.total_amount)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
