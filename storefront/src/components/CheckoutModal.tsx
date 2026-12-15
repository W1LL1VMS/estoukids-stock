import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Banknote,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Lock,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { submitBoutiqueOrder } from '../services/storefrontApi';
import {
  DELIVERY_ZONES,
  type CartItem,
  type Order,
  type PaymentMethod,
  type StoreProduct,
  type StoreSettings,
} from '../types/store';
import { formatFCFA, formatSizeLabel } from '../utils/format';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  liveProducts: StoreProduct[];
  settings: StoreSettings;
  onClose: () => void;
  onOrderCompleted: (order: Order) => void;
}

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  name: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
}> = [
  {
    id: 'cash_on_delivery',
    name: 'Paiement à la livraison',
    subtitle: 'Espèces ou Mobile Money à la réception',
    badge: 'Livraison',
    badgeColor: 'bg-[#F2ECE3] text-[#231915]',
  },
  {
    id: 'wave',
    name: 'Transfert Wave',
    subtitle: 'Transfert direct vers la boutique',
    badge: 'Wave',
    badgeColor: 'bg-[#1DC4FF] text-[#05354A]',
  },
  {
    id: 'orange_money',
    name: 'Transfert Orange Money',
    subtitle: 'Transfert direct Orange Money CI',
    badge: 'OM',
    badgeColor: 'bg-[#FF6600] text-white',
  },
  {
    id: 'mtn_momo',
    name: 'Transfert MTN MoMo',
    subtitle: 'Transfert direct MTN Mobile Money',
    badge: 'MoMo',
    badgeColor: 'bg-[#FFCC00] text-[#1A1A1A]',
  },
];

export function CheckoutModal({
  open,
  items,
  liveProducts,
  settings,
  onClose,
  onOrderCompleted,
}: CheckoutModalProps) {
  const dialogRef = useModalDialog(open, onClose);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+225 ');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryZone, setDeliveryZone] = useState('abidjan_centre');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('Abidjan');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [transferRef, setTransferRef] = useState('');

  const [copiedPhone, setCopiedPhone] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(false);
  }, [open]);

  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const activeZone = DELIVERY_ZONES.find((z) => z.code === deliveryZone) ?? DELIVERY_ZONES[0];
  const shippingFee = activeZone.fee;
  const total = subtotal + shippingFee;

  const isMobileTransfer =
    paymentMethod === 'wave' ||
    paymentMethod === 'orange_money' ||
    paymentMethod === 'mtn_momo';

  const handleCopyBoutiquePhone = async () => {
    try {
      await navigator.clipboard.writeText(settings.whatsapp_phone);
      setCopiedPhone(true);
      window.setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('Votre panier est vide.');
      return;
    }

    if (customerName.trim().length < 2) {
      setError('Veuillez saisir votre nom complet.');
      return;
    }

    if (customerPhone.replace(/\D/g, '').length < 8) {
      setError('Veuillez saisir un numéro de téléphone joignable (au moins 8 chiffres).');
      return;
    }

    if (!shippingAddress.trim()) {
      setError('Veuillez préciser votre quartier et un repère de livraison.');
      return;
    }

    if (customerEmail.trim() && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(customerEmail.trim())) {
      setError('Adresse email invalide (ou laissez ce champ vide).');
      return;
    }

    const activeMobilePhone = (paymentPhone || customerPhone).trim();
    if (isMobileTransfer && activeMobilePhone.replace(/\D/g, '').length < 8) {
      setError('Veuillez indiquer le numéro Mobile Money utilisé pour le transfert.');
      return;
    }

    setSubmitting(true);
    try {
      const order = await submitBoutiqueOrder({
        customer_name: customerName,
        customer_phone: customerPhone,
        customer_email: customerEmail,
        delivery_zone: deliveryZone,
        shipping_address: shippingAddress,
        shipping_city: shippingCity,
        notes,
        payment_method: paymentMethod,
        payment_phone: isMobileTransfer ? activeMobilePhone : undefined,
        transfer_reference: isMobileTransfer ? transferRef : undefined,
        items,
        liveProducts,
      });
      onOrderCompleted(order);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre commande pour le moment. Réessayez ou écrivez-nous sur WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="checkout-dialog-title"
      closedby="any"
      className="maison-dialog fold-checkout-dialog"
    >
      <div className="flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#E5DDD2] bg-white shadow-2xl min-[360px]:rounded-3xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#E5DDD2] bg-[#FBF9F5] px-4 py-3.5 min-[360px]:px-6 min-[360px]:py-4">
          <div className="flex min-w-0 items-center gap-2.5 min-[360px]:gap-3">
            <img
              src="/logo-estoukids.jpg"
              alt={settings.store_name}
              className="h-8 w-8 shrink-0 rounded-full border border-[#E5DDD2] object-cover min-[360px]:h-9 min-[360px]:w-9"
            />
            <div className="min-w-0">
              <h1 id="checkout-dialog-title" className="font-editorial truncate text-xl font-medium text-[#231915] min-[360px]:text-2xl">
                Finaliser ma commande
              </h1>
              <p className="flex items-center gap-1.5 text-[11px] text-[#62564F] min-[360px]:text-xs">
                <Lock className="h-3 w-3 shrink-0 text-[#1D5A44]" aria-hidden="true" />
                <span className="truncate">Commande transmise en direct à {settings.store_name}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le formulaire de commande"
            className="touch-control flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#62564F] hover:bg-[#F2ECE3] hover:text-[#231915]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form Content — adapts into dual pane on unfolded Galaxy Fold & iPhone Duo */}
        <form
          onSubmit={handleSubmit}
          className="fold-checkout-grid grid flex-1 grid-cols-1 overflow-y-auto md:grid-cols-12"
        >
          {/* Left Column */}
          <div className="space-y-6 p-4 min-[360px]:p-6 md:col-span-7 md:border-r md:border-[#EFE9DF]">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl border border-[#F0C6CE] bg-[#FDF2F4] px-4 py-3 text-xs font-medium text-[#A0253A]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 1: Contact */}
            <section aria-labelledby="chk-step-contact" className="space-y-3.5">
              <h2 id="chk-step-contact" className="text-sm font-bold text-[#231915]">
                1. Vos coordonnées
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="chk-name" className="mb-1 block text-xs font-medium text-[#231915]">
                    Nom complet <span className="text-[#A0253A]">*</span>
                  </label>
                  <input
                    id="chk-name"
                    name="customer_name"
                    type="text"
                    required
                    minLength={2}
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex : Aminata Koné"
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#231915] focus:border-[#1F6478] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="chk-phone" className="mb-1 block text-xs font-medium text-[#231915]">
                    Téléphone / WhatsApp <span className="text-[#A0253A]">*</span>
                  </label>
                  <input
                    id="chk-phone"
                    name="customer_phone"
                    type="tel"
                    inputMode="tel"
                    required
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+225 07 XX XX XX XX"
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#231915] focus:border-[#1F6478] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="chk-email" className="mb-1 block text-xs font-medium text-[#231915]">
                    Email (optionnel)
                  </label>
                  <input
                    id="chk-email"
                    name="customer_email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="nom@exemple.com"
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#231915] focus:border-[#1F6478] focus:bg-white"
                  />
                </div>
              </div>
            </section>

            {/* Step 2: Online Store Delivery Address */}
            <fieldset className="space-y-3">
              <legend className="flex items-center gap-2 text-sm font-bold text-[#231915]">
                <Truck className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                2. Adresse de livraison (boutique 100&nbsp;% en ligne)
              </legend>

              <div className="space-y-3 pt-1">
                <div>
                  <label htmlFor="chk-zone" className="mb-1 block text-xs font-medium text-[#231915]">
                    Commune / Zone de livraison
                  </label>
                  <select
                    id="chk-zone"
                    value={deliveryZone}
                    onChange={(e) => setDeliveryZone(e.target.value)}
                    className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2.5 text-xs font-medium text-[#231915] focus:border-[#1F6478] focus:bg-white"
                  >
                    {DELIVERY_ZONES.map((z) => (
                      <option key={z.code} value={z.code}>
                        {z.label} ({z.communes}) — {formatFCFA(z.fee)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="chk-address" className="mb-1 block text-xs font-medium text-[#231915]">
                      Quartier &amp; repère <span className="text-[#A0253A]">*</span>
                    </label>
                    <input
                      id="chk-address"
                      name="shipping_address"
                      type="text"
                      required
                      autoComplete="street-address"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Ex : Quartier, immeuble ou point de repère"
                      className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#231915] focus:border-[#1F6478] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-city" className="mb-1 block text-xs font-medium text-[#231915]">
                      Ville
                    </label>
                    <input
                      id="chk-city"
                      name="shipping_city"
                      type="text"
                      autoComplete="address-level2"
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="Abidjan"
                      className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2.5 text-sm text-[#231915] focus:border-[#1F6478] focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Step 3: Payment Method */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-bold text-[#231915]">3. Moyen de règlement</legend>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {PAYMENT_OPTIONS.map((opt) => {
                  const active = paymentMethod === opt.id;
                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 transition ${
                        active
                          ? 'border-[#1F6478] bg-[#EAF4F7]/65'
                          : 'border-[#E5DDD2] bg-white hover:border-[#C5B9A9]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={opt.id}
                        checked={active}
                        onChange={() => {
                          setPaymentMethod(opt.id);
                          setError(null);
                        }}
                        className="visually-hidden"
                      />
                      <span
                        className={`inline-flex h-8 w-14 shrink-0 items-center justify-center rounded-lg text-[10.5px] font-extrabold ${opt.badgeColor}`}
                      >
                        {opt.badge}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#231915]">{opt.name}</p>
                        <p className="truncate text-[11px] text-[#62564F]">{opt.subtitle}</p>
                      </div>
                      {active && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#1F6478]" aria-hidden="true" />
                      )}
                    </label>
                  );
                })}
              </div>

              {/* Payment Instructions Box */}
              <div className="rounded-2xl border border-[#E5DDD2] bg-[#FBF9F5] p-4">
                {paymentMethod === 'cash_on_delivery' ? (
                  <div className="flex items-start gap-2.5 text-xs leading-relaxed text-[#62564F]">
                    <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-[#1D5A44]" aria-hidden="true" />
                    <p>
                      Vous réglerez <strong className="text-[#231915]">{formatFCFA(total)}</strong> en espèces ou par Mobile Money à la remise du colis. Votre commande est enregistrée et réservée immédiatement.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#231915]">
                        <Smartphone className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                        Transfert {PAYMENT_OPTIONS.find((p) => p.id === paymentMethod)?.name}
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyBoutiquePhone}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD2] bg-white px-3 py-1 font-mono text-xs font-semibold text-[#1F6478] hover:border-[#1F6478]"
                      >
                        {settings.whatsapp_phone}
                        {copiedPhone ? (
                          <Check className="h-3.5 w-3.5 text-[#1D5A44]" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    <p className="text-xs leading-relaxed text-[#62564F]">
                      Effectuez le transfert de <strong className="font-mono text-[#231915]">{formatFCFA(total)}</strong> vers le numéro boutique ci-dessus. Notre conseillère vérifiera la réception dès validation de votre commande.
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="chk-pay-phone" className="mb-1 block text-[11px] font-medium text-[#62564F]">
                          Votre numéro émetteur (si différent)
                        </label>
                        <input
                          id="chk-pay-phone"
                          type="tel"
                          value={paymentPhone}
                          onChange={(e) => setPaymentPhone(e.target.value)}
                          placeholder={customerPhone || '+225 07 XX XX XX XX'}
                          className="w-full rounded-xl border border-[#E5DDD2] bg-white px-3 py-2 font-mono text-xs text-[#231915]"
                        />
                      </div>
                      <div>
                        <label htmlFor="chk-transfer-ref" className="mb-1 block text-[11px] font-medium text-[#62564F]">
                          ID / Réf. de transfert (optionnel)
                        </label>
                        <input
                          id="chk-transfer-ref"
                          type="text"
                          value={transferRef}
                          onChange={(e) => setTransferRef(e.target.value)}
                          placeholder="Ex : WV-849201"
                          className="w-full rounded-xl border border-[#E5DDD2] bg-white px-3 py-2 font-mono text-xs uppercase text-[#231915]"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="chk-notes" className="mb-1 block text-xs font-medium text-[#62564F]">
                  Instruction de livraison ou emballage cadeau (optionnel)
                </label>
                <input
                  id="chk-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex : Appeler avant d'arriver, paquet cadeau anniversaire…"
                  className="w-full rounded-xl border border-[#E5DDD2] bg-[#FBF9F5] px-3.5 py-2 text-xs text-[#231915] focus:border-[#1F6478] focus:bg-white"
                />
              </div>
            </fieldset>
          </div>

          {/* Right Column: Summary */}
          <div className="flex flex-col justify-between bg-[#F2ECE3]/65 p-4 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] min-[360px]:p-6 md:col-span-5">
            <div>
              <h2 className="text-sm font-bold text-[#231915]">
                Récapitulatif ({items.reduce((s, i) => s + i.quantity, 0)} article
                {items.reduce((s, i) => s + i.quantity, 0) > 1 ? 's' : ''})
              </h2>

              <ul className="mt-4 max-h-60 space-y-2.5 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li
                    key={item.variant_id}
                    className="flex items-center gap-3 rounded-2xl border border-[#E5DDD2] bg-white p-2.5"
                  >
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#F2ECE3]">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#231915]">
                        {item.product_name}
                      </p>
                      <p className="text-[11px] text-[#62564F]">
                        {item.color} · {formatSizeLabel(item.size, item.product_type)} · ×{item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#231915] tabular-nums">
                      {formatFCFA(item.unit_price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-2 border-t border-[#DFD5C7] pt-4 text-xs">
                <div className="flex justify-between text-[#62564F]">
                  <span>Sous-total</span>
                  <span className="font-mono font-medium text-[#231915] tabular-nums">
                    {formatFCFA(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#62564F]">
                  <span>Livraison ({activeZone.label})</span>
                  <span className="font-mono font-semibold text-[#231915] tabular-nums">
                    {formatFCFA(shippingFee)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-[#DFD5C7] pt-3">
                  <span className="text-sm font-bold text-[#231915]">Total à régler</span>
                  <span className="font-mono text-xl font-bold text-[#1F6478] tabular-nums">
                    {formatFCFA(total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="submit"
                disabled={submitting || items.length === 0}
                className="maison-btn flex w-full items-center justify-center gap-2 rounded-full bg-[#1F6478] py-3.5 text-sm font-semibold text-white hover:bg-[#164C5C] disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Enregistrement en cours…
                  </>
                ) : (
                  `Confirmer ma commande · ${formatFCFA(total)}`
                )}
              </button>
              <p className="text-center text-[11px] leading-relaxed text-[#62564F]">
                Vos articles sont immédiatement réservés dans notre stock et votre reçu PDF avec QR code s&apos;affiche à l&apos;étape suivante.
              </p>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}
