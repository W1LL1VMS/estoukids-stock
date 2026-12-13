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
import { api } from '../services/api';
import {
  DEFAULT_STORE_SETTINGS,
  type Order,
  type StoreSettings,
} from '../types/inventory';
import { buildReceiptQrDataUrl, downloadClientReceiptPdf } from '../utils/clientReceiptPdf';
import {
  formatDateTime,
  formatFCFA,
  formatSizeLabel,
  orderStatusMeta,
  paymentMethodMeta,
  paymentStatusMeta,
} from '../utils/format';
import { buildOrderToBoutiqueWhatsAppUrl } from '../utils/whatsapp';

interface ReceiptModalProps {
  order: Order | null;
  settings?: StoreSettings;
  onClose: () => void;
  onNotify?: (msg: string, kind?: 'success' | 'error') => void;
}

export function ReceiptModal({
  order,
  settings = DEFAULT_STORE_SETTINGS,
  onClose,
  onNotify,
}: ReceiptModalProps) {
  const open = Boolean(order);
  const dialogRef = useModalDialog(open, onClose);
  const [qrUrl, setQrUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!order) {
      setQrUrl(null);
      return;
    }
    let active = true;
    buildReceiptQrDataUrl(order)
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
      await api.downloadReceiptPdf(order);
      onNotify?.(`Reçu PDF ${order.order_number} téléchargé.`);
    } catch {
      try {
        await downloadClientReceiptPdf(order);
        onNotify?.(`Reçu PDF ${order.order_number} téléchargé.`);
      } catch (err) {
        onNotify?.(
          err instanceof Error ? err.message : 'Impossible de générer le reçu PDF.',
          'error',
        );
      }
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyOrderNumber = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.order_number);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const payMethod = order ? paymentMethodMeta(order.payment_method) : null;
  const payStatus = order ? paymentStatusMeta(order.payment_status) : null;
  const ordStatus = order ? orderStatusMeta(order.order_status) : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="receipt-modal-title"
      closedby="any"
      className="atelier-dialog max-w-2xl"
    >
      {order && payMethod && payStatus && ordStatus && (
        <div className="receipt-print-sheet flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#DFDFDA] bg-white shadow-2xl">
          {/* Top Action Bar (hidden when printing) */}
          <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-[#DFDFDA] bg-[#F5F5F3] px-5 py-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#164635]">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Reçu officiel généré</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={buildOrderToBoutiqueWhatsAppUrl(order, settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#1E8E4E] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#17723E]"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                WhatsApp
              </a>
              <button
                type="button"
                onClick={handlePrint}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#D4D4CD] bg-white px-3 py-1.5 text-xs font-semibold text-[#121314] hover:border-[#121314]"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Imprimer
              </button>
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadPdf}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#25687D] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1C5162] disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {downloading ? 'Génération PDF…' : 'Télécharger le PDF'}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer le reçu"
                className="rounded-lg p-1.5 text-[#5C6066] hover:bg-black/5 hover:text-[#121314]"
              >
                <X className="h-4.5 w-4.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Printable Receipt Body */}
          <div className="overflow-y-auto px-6 py-6 sm:px-8">
            {/* Brand Header */}
            <div className="flex flex-col justify-between gap-4 border-b border-[#DFDFDA] pb-5 sm:flex-row sm:items-start">
              <div className="flex items-center gap-3.5">
                <img
                  src="/logo-estoukids.jpg"
                  alt="Logo EstouKids"
                  className="h-13 w-13 rounded-full border border-[#DFDFDA] object-cover"
                />
                <div>
                  <h1
                    id="receipt-modal-title"
                    className="font-editorial text-2xl leading-none font-medium text-[#121314]"
                  >
                    {settings.store_name}
                  </h1>
                  <p className="mt-1 text-xs text-[#5C6066]">{settings.tagline}</p>
                  <p className="text-[11px] text-[#787D84]">
                    {settings.whatsapp_phone} · {settings.contact_email}
                  </p>
                </div>
              </div>

              <div className="sm:text-right">
                <p className="text-xs font-semibold text-[#25687D]">Reçu de paiement</p>
                <button
                  type="button"
                  onClick={handleCopyOrderNumber}
                  className="no-print mt-0.5 inline-flex items-center gap-1.5 font-mono text-base font-semibold text-[#121314] hover:text-[#25687D]"
                  title="Copier le numéro de commande"
                >
                  {order.order_number}
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#164635]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#787D84]" aria-hidden="true" />
                  )}
                </button>
                <p className="hidden font-mono text-base font-semibold text-[#121314] print:block">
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

            {/* Client & Payment Details */}
            <div className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="rounded-xl bg-[#F5F5F3] p-4">
                <p className="text-xs font-semibold text-[#25687D]">Client &amp; Livraison</p>
                <p className="mt-1.5 text-sm font-semibold text-[#121314]">{order.customer_name}</p>
                <p className="mt-0.5 text-xs text-[#5C6066]">{order.customer_phone}</p>
                {order.customer_email && (
                  <p className="text-xs text-[#5C6066]">{order.customer_email}</p>
                )}
                <p className="mt-2 flex items-start gap-1.5 text-xs text-[#121314]">
                  {order.delivery_method === 'pickup' ? (
                    <>
                      <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#25687D]" aria-hidden="true" />
                      <span>Retrait en boutique EstouKids (Gratuit)</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#25687D]" aria-hidden="true" />
                      <span>
                        {[order.shipping_address, order.shipping_city].filter(Boolean).join(', ') ||
                          'Livraison express'}
                      </span>
                    </>
                  )}
                </p>
              </div>

              <div className="rounded-xl bg-[#F5F5F3] p-4">
                <p className="text-xs font-semibold text-[#25687D]">Paiement &amp; Transaction</p>
                <p className="mt-1.5 text-sm font-semibold text-[#121314]">{payMethod.label}</p>
                <p className="mt-0.5 font-mono text-xs text-[#5C6066]">
                  Réf : <strong className="text-[#121314]">{order.payment_reference}</strong>
                </p>
                <p className="mt-0.5 text-xs text-[#5C6066]">
                  Date : {formatDateTime(order.created_at)}
                </p>
                {order.payment_account_masked && (
                  <p className="mt-0.5 font-mono text-xs text-[#5C6066]">
                    Compte : {order.payment_account_masked}
                  </p>
                )}
              </div>
            </div>

            {/* Line Items Table */}
            <div className="mt-5 overflow-hidden rounded-xl border border-[#DFDFDA]">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[#121314] text-white">
                    <th className="py-2.5 pr-2 pl-3.5 font-medium">Article</th>
                    <th className="px-2 py-2.5 text-center font-medium">Qté</th>
                    <th className="px-2 py-2.5 text-right font-medium">Prix unit.</th>
                    <th className="py-2.5 pr-3.5 pl-2 text-right font-medium">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECE8]">
                  {order.items.map((item) => (
                    <tr key={item.id}>
                      <td className="py-3 pr-2 pl-3.5">
                        <p className="font-semibold text-[#121314]">{item.product_name}</p>
                        <p className="mt-0.5 text-[11px] text-[#5C6066]">
                          {item.brand} · {item.color} · Taille{' '}
                          <strong className="text-[#121314]">
                            {formatSizeLabel(item.size, item.product_type)}
                          </strong>
                        </p>
                        <p className="font-mono text-[10px] text-[#787D84]">{item.sku}</p>
                      </td>
                      <td className="px-2 py-3 text-center font-mono font-semibold text-[#121314] tabular-nums">
                        {item.quantity}
                      </td>
                      <td className="px-2 py-3 text-right font-mono text-[#5C6066] tabular-nums">
                        {formatFCFA(item.unit_price)}
                      </td>
                      <td className="py-3 pr-3.5 pl-2 text-right font-mono font-semibold text-[#121314] tabular-nums">
                        {formatFCFA(item.line_total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bottom QR Code + Totals */}
            <div className="mt-5 flex flex-col justify-between gap-5 sm:flex-row sm:items-stretch">
              <div className="flex items-center gap-3.5 rounded-xl border border-[#DFDFDA] bg-white p-3.5">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-lg border border-[#ECECE8] bg-white p-1">
                  {qrUrl ? (
                    <img
                      src={qrUrl}
                      alt={`QR code de vérification ${order.order_number}`}
                      className="h-full w-full"
                    />
                  ) : (
                    <div className="h-20 w-20 animate-pulse rounded bg-[#ECECE8]" />
                  )}
                </div>
                <div className="space-y-1 text-xs">
                  <p className="flex items-center gap-1.5 font-semibold text-[#121314]">
                    <ShieldCheck className="h-4 w-4 text-[#25687D]" aria-hidden="true" />
                    Reçu vérifiable
                  </p>
                  <p className="font-mono text-[11px] text-[#5C6066]">{order.receipt_code}</p>
                  <p className="text-[11px] leading-relaxed text-[#5C6066]">
                    Conservez ce numéro pour le suivi de livraison ou un échange de taille sous 7 jours via WhatsApp.
                  </p>
                </div>
              </div>

              <div className="flex min-w-60 flex-col justify-between rounded-xl bg-[#F5F5F3] p-4">
                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#5C6066]">
                    <span>Sous-total ({order.items_count} art.)</span>
                    <span className="font-mono font-medium text-[#121314] tabular-nums">
                      {formatFCFA(order.subtotal)}
                    </span>
                  </div>
                  {(order.discount_amount ?? 0) > 0 && (
                    <div className="flex items-center justify-between font-semibold text-[#164635]">
                      <span>Remise ({order.promo_code ?? 'PROMO'})</span>
                      <span className="font-mono tabular-nums">
                        -{formatFCFA(order.discount_amount ?? 0)}
                      </span>
                    </div>
                  )}
                  <div className="flex items-center justify-between text-[#5C6066]">
                    <span>Livraison</span>
                    <span
                      className={`font-mono font-semibold tabular-nums ${
                        order.shipping_fee === 0 ? 'text-[#164635]' : 'text-[#121314]'
                      }`}
                    >
                      {order.shipping_fee === 0 ? 'Offerte' : formatFCFA(order.shipping_fee)}
                    </span>
                  </div>
                </div>
                <div className="mt-3 flex items-baseline justify-between border-t border-[#DFDFDA] pt-3">
                  <span className="text-xs font-bold text-[#25687D]">Total TTC</span>
                  <span className="font-mono text-lg font-bold text-[#121314] tabular-nums">
                    {formatFCFA(order.total_amount)}
                  </span>
                </div>
              </div>
            </div>

            {order.notes && (
              <p className="mt-4 rounded-lg border border-[#ECECE8] bg-[#FAFAF8] px-3.5 py-2 text-xs text-[#5C6066]">
                <strong className="text-[#121314]">Note client :</strong> {order.notes}
              </p>
            )}
          </div>
        </div>
      )}
    </dialog>
  );
}
