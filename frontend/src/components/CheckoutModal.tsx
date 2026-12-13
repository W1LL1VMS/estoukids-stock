import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  Loader2,
  Lock,
  Smartphone,
  Truck,
  X,
} from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { api } from '../services/api';
import {
  DELIVERY_ZONES,
  type CartItem,
  type Order,
  type PaymentMethod,
  type StoreSettings,
} from '../types/inventory';
import { formatFCFA, formatSizeLabel } from '../utils/format';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  settings?: StoreSettings;
  onClose: () => void;
  onOrderCompleted: (order: Order) => void;
}

const PAYMENT_PROVIDERS: Array<{
  id: PaymentMethod;
  name: string;
  subtitle: string;
  badge: string;
  badgeColor: string;
}> = [
  {
    id: 'cash_on_delivery',
    name: 'Paiement à la livraison',
    subtitle: 'Espèces ou Mobile Money à réception',
    badge: 'Cash',
    badgeColor: 'bg-[#ECECE8] text-[#121314]',
  },
  {
    id: 'wave',
    name: 'Wave',
    subtitle: 'Transfert direct vers la boutique',
    badge: 'Wave',
    badgeColor: 'bg-[#1DC4FF] text-[#05354A]',
  },
  {
    id: 'orange_money',
    name: 'Orange Money',
    subtitle: 'Mobile Money Côte d’Ivoire / UEMOA',
    badge: 'OM',
    badgeColor: 'bg-[#FF6600] text-white',
  },
  {
    id: 'mtn_momo',
    name: 'MTN MoMo',
    subtitle: 'Validation mobile directe',
    badge: 'MoMo',
    badgeColor: 'bg-[#FFCC00] text-[#1A1A1A]',
  },
];

export function CheckoutModal({
  open,
  items,
  onClose,
  onOrderCompleted,
}: CheckoutModalProps) {
  const dialogRef = useModalDialog(open, onClose);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('+225 ');
  const [customerEmail, setCustomerEmail] = useState('');
  const [deliveryZone, setDeliveryZone] = useState<string>('abidjan_centre');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('Abidjan');
  const [notes, setNotes] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash_on_delivery');
  const [paymentPhone, setPaymentPhone] = useState('');
  const [omOtp, setOmOtp] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSubmitting(false);
    setProcessingLabel('');
  }, [open]);

  const subtotal = items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0);
  const activeZone = DELIVERY_ZONES.find((z) => z.code === deliveryZone) ?? DELIVERY_ZONES[0];
  const shippingFee = activeZone.fee;
  const total = subtotal + shippingFee;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (items.length === 0) {
      setError('Votre panier est vide.');
      return;
    }

    if (!shippingAddress.trim()) {
      setError('Veuillez indiquer votre quartier / adresse de livraison.');
      return;
    }

    const activeMobilePhone = (paymentPhone || customerPhone).trim();
    if (
      (paymentMethod === 'wave' ||
        paymentMethod === 'orange_money' ||
        paymentMethod === 'mtn_momo') &&
      activeMobilePhone.replace(/\D/g, '').length < 8
    ) {
      setError('Veuillez saisir un numéro Mobile Money valide (au moins 8 chiffres).');
      return;
    }

    if (paymentMethod === 'orange_money' && omOtp.replace(/\D/g, '').length < 4) {
      setError('Saisissez votre code de validation Orange Money à 4 chiffres (ex : 1234 en mode démo).');
      return;
    }

    setSubmitting(true);
    setProcessingLabel(
      paymentMethod === 'cash_on_delivery'
        ? 'Validation de votre commande…'
        : 'Confirmation du paiement Mobile Money…',
    );

    try {
      // Brief tactile payment confirmation pause so feedback feels trustworthy
      await new Promise((resolve) => window.setTimeout(resolve, 650));

      const order = await api.createOrder({
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        customer_email: customerEmail.trim() || null,
        delivery_method: 'delivery',
        delivery_zone: deliveryZone,
        shipping_address: shippingAddress.trim(),
        shipping_city: shippingCity.trim() || 'Abidjan',
        notes: notes.trim() || null,
        payment_method: paymentMethod,
        payment_phone:
          paymentMethod === 'wave' ||
          paymentMethod === 'orange_money' ||
          paymentMethod === 'mtn_momo'
            ? activeMobilePhone
            : null,
        items: items.map((i) => ({
          variant_id: i.variant_id,
          quantity: i.quantity,
        })),
      });

      onOrderCompleted(order);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Une erreur est survenue lors du paiement.',
      );
    } finally {
      setSubmitting(false);
      setProcessingLabel('');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="checkout-modal-title"
      closedby="any"
      className="atelier-dialog max-w-4xl"
    >
      <div className="flex max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-[#DFDFDA] bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#DFDFDA] bg-[#F5F5F3] px-6 py-4">
          <div className="flex items-center gap-3">
            <img
              src="/logo-estoukids.jpg"
              alt="EstouKids"
              className="h-9 w-9 rounded-full border border-[#DFDFDA] object-cover"
            />
            <div>
              <h1 id="checkout-modal-title" className="font-editorial text-xl font-medium text-[#121314]">
                Finaliser votre commande
              </h1>
              <p className="flex items-center gap-1.5 text-xs text-[#5C6066]">
                <Lock className="h-3 w-3 text-[#164635]" aria-hidden="true" />
                Paiement sécurisé en FCFA · Reçu PDF avec QR code immédiat
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le paiement"
            className="rounded-lg p-1.5 text-[#5C6066] hover:bg-black/5 hover:text-[#121314]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Form Layout */}
        <form
          onSubmit={handleSubmit}
          className="grid flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-12"
        >
          {/* Left Column: Customer, Delivery & Payment */}
          <div className="space-y-6 p-6 lg:col-span-7 lg:border-r lg:border-[#ECECE8]">
            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-[#EEC4C9] bg-[#FDF2F3] px-4 py-3 text-xs font-medium text-[#9F1D2C]"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* 1. Customer Information */}
            <section aria-labelledby="checkout-step-1" className="space-y-3.5">
              <h2 id="checkout-step-1" className="text-sm font-bold text-[#121314]">
                1. Coordonnées client
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="chk-name" className="mb-1 block text-xs font-medium text-[#121314]">
                    Nom complet <span className="text-[#9F1D2C]">*</span>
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
                    className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="chk-phone" className="mb-1 block text-xs font-medium text-[#121314]">
                    Téléphone <span className="text-[#9F1D2C]">*</span>
                  </label>
                  <input
                    id="chk-phone"
                    name="customer_phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="+225 07 XX XX XX XX"
                    className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                  />
                </div>
                <div>
                  <label htmlFor="chk-email" className="mb-1 block text-xs font-medium text-[#121314]">
                    Email pour le reçu (optionnel)
                  </label>
                  <input
                    id="chk-email"
                    name="customer_email"
                    type="email"
                    autoComplete="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="prenom@exemple.com"
                    className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                  />
                </div>
              </div>
            </section>

            {/* 2. Online Store Delivery Address */}
            <fieldset className="space-y-3">
              <legend className="flex items-center gap-2 text-sm font-bold text-[#121314]">
                <Truck className="h-4 w-4 text-[#25687D]" aria-hidden="true" />
                2. Adresse de livraison (boutique 100&nbsp;% en ligne)
              </legend>

              <div className="space-y-3">
                <div>
                  <label htmlFor="chk-zone" className="mb-1 block text-xs font-medium text-[#121314]">
                    Zone / Commune de livraison
                  </label>
                  <select
                    id="chk-zone"
                    value={deliveryZone}
                    onChange={(e) => setDeliveryZone(e.target.value)}
                    className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2.5 text-xs font-medium text-[#121314] focus:border-[#25687D] focus:bg-white"
                  >
                    {DELIVERY_ZONES.map((z) => (
                      <option key={z.code} value={z.code}>
                        {z.label} — {formatFCFA(z.fee)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="chk-address" className="mb-1 block text-xs font-medium text-[#121314]">
                      Quartier &amp; repère de livraison <span className="text-[#9F1D2C]">*</span>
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
                      className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="chk-city" className="mb-1 block text-xs font-medium text-[#121314]">
                      Ville
                    </label>
                    <input
                      id="chk-city"
                      name="shipping_city"
                      type="text"
                      value={shippingCity}
                      onChange={(e) => setShippingCity(e.target.value)}
                      placeholder="Abidjan"
                      className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2.5 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            {/* 3. Payment Method Selection */}
            <fieldset className="space-y-3">
              <legend className="text-sm font-bold text-[#121314]">3. Moyen de paiement</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {PAYMENT_PROVIDERS.map((prov) => {
                  const active = paymentMethod === prov.id;
                  return (
                    <label
                      key={prov.id}
                      className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${
                        active
                          ? 'border-[#25687D] bg-[#ECF5F8]/70 ring-1 ring-[#25687D]/25'
                          : 'border-[#DFDFDA] bg-white hover:border-[#B4B4AA]'
                      }`}
                    >
                      <input
                        type="radio"
                        name="payment_method"
                        value={prov.id}
                        checked={active}
                        onChange={() => {
                          setPaymentMethod(prov.id);
                          setError(null);
                        }}
                        className="visually-hidden"
                      />
                      <span
                        className={`inline-flex h-8 w-12 shrink-0 items-center justify-center rounded-lg text-[11px] font-extrabold tracking-tight ${prov.badgeColor}`}
                      >
                        {prov.badge}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-[#121314]">{prov.name}</p>
                        <p className="truncate text-[11px] text-[#5C6066]">{prov.subtitle}</p>
                      </div>
                      {active && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#25687D]" aria-hidden="true" />
                      )}
                    </label>
                  );
                })}
              </div>

              {/* Dynamic Payment Details Panel */}
              <div className="rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] p-4">
                {(paymentMethod === 'wave' ||
                  paymentMethod === 'orange_money' ||
                  paymentMethod === 'mtn_momo') && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#121314]">
                      <Smartphone className="h-4 w-4 text-[#25687D]" aria-hidden="true" />
                      <span>
                        Numéro {PAYMENT_PROVIDERS.find((p) => p.id === paymentMethod)?.name}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className={paymentMethod === 'orange_money' ? '' : 'sm:col-span-2'}>
                        <label htmlFor="pay-mobile" className="mb-1 block text-[11px] font-medium text-[#5C6066]">
                          Numéro Mobile Money (laissez vide pour utiliser votre téléphone client)
                        </label>
                        <input
                          id="pay-mobile"
                          type="tel"
                          value={paymentPhone}
                          onChange={(e) => setPaymentPhone(e.target.value)}
                          placeholder={customerPhone || '+225 07 XX XX XX XX'}
                          className="w-full rounded-lg border border-[#DFDFDA] bg-white px-3 py-2 font-mono text-xs text-[#121314]"
                        />
                      </div>
                      {paymentMethod === 'orange_money' && (
                        <div>
                          <label htmlFor="pay-otp" className="mb-1 block text-[11px] font-medium text-[#5C6066]">
                            Code temporaire #144*82# (4 chiffres) <span className="text-[#9F1D2C]">*</span>
                          </label>
                          <input
                            id="pay-otp"
                            type="text"
                            inputMode="numeric"
                            maxLength={6}
                            value={omOtp}
                            onChange={(e) => setOmOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            placeholder="Ex : 4829"
                            className="w-full rounded-lg border border-[#DFDFDA] bg-white px-3 py-2 font-mono text-xs tracking-widest text-[#121314]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {paymentMethod === 'cash_on_delivery' && (
                  <div className="flex items-start gap-2.5 text-xs text-[#5C6066]">
                    <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-[#164635]" aria-hidden="true" />
                    <p>
                      Vous réglerez <strong className="text-[#121314]">{formatFCFA(total)}</strong> en
                      espèces ou par Mobile Money au moment de la remise de votre colis. Votre reçu de
                      commande officiel est généré immédiatement.
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="chk-notes" className="mb-1 block text-xs font-medium text-[#5C6066]">
                  Instruction particulière (optionnel)
                </label>
                <input
                  id="chk-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex : Emballage cadeau anniversaire, appeler avant livraison…"
                  className="w-full rounded-xl border border-[#DFDFDA] bg-[#FAFAF8] px-3.5 py-2 text-xs text-[#121314] focus:border-[#25687D] focus:bg-white"
                />
              </div>
            </fieldset>
          </div>

          {/* Right Column: Order Summary */}
          <div className="flex flex-col justify-between bg-[#F5F5F3] p-6 lg:col-span-5">
            <div>
              <h2 className="text-sm font-bold text-[#121314]">
                Récapitulatif ({items.reduce((s, i) => s + i.quantity, 0)} articles)
              </h2>
              <ul className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
                {items.map((item) => (
                  <li
                    key={item.variant_id}
                    className="flex items-center gap-3 rounded-xl border border-[#DFDFDA] bg-white p-2.5"
                  >
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg bg-[#F5F5F3]">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.product_name}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#121314]">
                        {item.product_name}
                      </p>
                      <p className="text-[11px] text-[#5C6066]">
                        {item.color} · {formatSizeLabel(item.size, item.product_type)} · ×{item.quantity}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-xs font-semibold text-[#121314] tabular-nums">
                      {formatFCFA(item.unit_price * item.quantity)}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="mt-5 space-y-2 border-t border-[#DFDFDA] pt-4 text-xs">
                <div className="flex justify-between text-[#5C6066]">
                  <span>Sous-total articles</span>
                  <span className="font-mono font-medium text-[#121314] tabular-nums">
                    {formatFCFA(subtotal)}
                  </span>
                </div>
                <div className="flex justify-between text-[#5C6066]">
                  <span>Livraison ({activeZone.label.split(' (')[0]})</span>
                  <span className="font-mono font-semibold text-[#121314] tabular-nums">
                    {formatFCFA(shippingFee)}
                  </span>
                </div>
                <div className="flex items-baseline justify-between border-t border-[#DFDFDA] pt-3">
                  <span className="text-sm font-bold text-[#121314]">Total à régler</span>
                  <span className="font-mono text-xl font-bold text-[#25687D] tabular-nums">
                    {formatFCFA(total)}
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-6 space-y-2.5">
              <button
                type="submit"
                disabled={submitting || items.length === 0}
                className="studio-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#25687D] py-3.5 text-sm font-semibold text-white hover:bg-[#1C5162] disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {processingLabel || 'Validation…'}
                  </>
                ) : paymentMethod === 'cash_on_delivery' ? (
                  `Confirmer la commande · ${formatFCFA(total)}`
                ) : (
                  `Payer ${formatFCFA(total)}`
                )}
              </button>
              <p className="text-center text-[11px] leading-relaxed text-[#5C6066]">
                Le stock est déduit instantanément et votre reçu PDF officiel avec QR code s&apos;ouvre juste après validation.
              </p>
            </div>
          </div>
        </form>
      </div>
    </dialog>
  );
}
