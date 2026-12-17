import { useEffect, useState, type FormEvent } from 'react';
import {
  Bell,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  RefreshCw,
  Save,
  ShieldCheck,
  Store,
  Trash2,
} from 'lucide-react';
import { api } from '../services/api';
import type { PaymentGatewayStatus, StoreSettings } from '../types/inventory';

const PUBLIC_STOREFRONT_URL =
  import.meta.env.VITE_STOREFRONT_URL?.trim() || 'https://estoukids-boutique.web.app';

interface SettingsPromosViewProps {
  settings: StoreSettings;
  demoProductsCount?: number;
  onClearDemoProducts?: () => Promise<void>;
  onTestOrderChime?: () => void;
  onSettingsUpdated: (next: StoreSettings, msg: string) => void;
  onNotify?: (msg: string, kind?: 'success' | 'error') => void;
}

export function SettingsPromosView({
  settings,
  demoProductsCount = 0,
  onClearDemoProducts,
  onTestOrderChime,
  onSettingsUpdated,
  onNotify,
}: SettingsPromosViewProps) {
  const [form, setForm] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmClearDemo, setConfirmClearDemo] = useState(false);
  const [clearingDemo, setClearingDemo] = useState(false);
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );
  const [gateway, setGateway] = useState<PaymentGatewayStatus | null>(null);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  useEffect(() => {
    api
      .getPaymentGatewayStatus()
      .then(setGateway)
      .catch(() => setGateway(null));
  }, []);

  const handleCopyStoreUrl = async () => {
    try {
      await navigator.clipboard.writeText(PUBLIC_STOREFRONT_URL);
      setCopiedUrl(true);
      window.setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleSyncCatalog = async () => {
    setSyncingCatalog(true);
    try {
      const count = await api.syncStorefrontCatalog();
      onNotify?.(
        count > 0
          ? `${count} article${count > 1 ? 's' : ''} synchronisé${count > 1 ? 's' : ''} sur la boutique en ligne.`
          : 'Le catalogue de la boutique en ligne est déjà à jour.',
      );
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Erreur lors de la synchronisation.',
        'error',
      );
    } finally {
      setSyncingCatalog(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await api.updateStoreSettings({
        ...form,
        free_shipping_threshold: 0,
      });
      onSettingsUpdated(updated, 'Paramètres boutique et WhatsApp enregistrés.');
    } catch (err) {
      onNotify?.(
        err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.',
        'error',
      );
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-editorial text-3xl font-medium tracking-[-0.02em] text-[#121314]">
          Paramètres boutique
        </h1>
        <p className="mt-1 text-sm text-[#5C6066]">
          Gérez le site e-commerce public EstouKids (100&nbsp;% en ligne) et vos coordonnées WhatsApp.
        </p>
      </div>

      {/* Live Dedicated Storefront Link & Sync Card */}
      <div className="rounded-xl border border-[#C2DCE5] bg-[#ECF5F8]/70 p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-semibold text-[#1C5162]">
              Site web e-commerce public (à partager à vos clientes)
            </p>
            <p className="mt-1 font-mono text-base font-bold text-[#121314]">
              {PUBLIC_STOREFRONT_URL}
            </p>
            <p className="mt-1 text-xs text-[#4A4E54]">
              Synchronisé en temps réel avec votre stock. Chaque commande cliente arrive automatiquement dans « Commandes &amp; Reçus ».
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyStoreUrl}
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#C2DCE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#121314] hover:border-[#25687D]"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#164635]" aria-hidden="true" />
                  Lien copié
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[#25687D]" aria-hidden="true" />
                  Copier le lien
                </>
              )}
            </button>
            <button
              type="button"
              disabled={syncingCatalog}
              onClick={handleSyncCatalog}
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#C2DCE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#121314] hover:border-[#25687D] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 text-[#25687D] ${syncingCatalog ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {syncingCatalog ? 'Synchronisation…' : 'Synchroniser le catalogue'}
            </button>
            <a
              href={PUBLIC_STOREFRONT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#25687D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C5162]"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Ouvrir la boutique
            </a>
          </div>
        </div>
      </div>

      {/* Store Info & WhatsApp Settings */}
      <form
        onSubmit={handleSaveSettings}
        className="rounded-xl border border-[#DFDFDA] bg-white p-6"
      >
        <div className="mb-5 flex items-center justify-between border-b border-[#ECECE8] pb-4">
          <div className="flex items-center gap-2.5">
            <Store className="h-5 w-5 text-[#25687D]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#121314]">
                Identité boutique, WhatsApp &amp; Reçus PDF
              </h2>
              <p className="text-xs text-[#5C6066]">
                Ces informations s&apos;affichent en direct sur le site web public, les transferts Mobile Money et les reçus PDF.
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingSettings}
            className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#25687D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1C5162] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {savingSettings ? 'Enregistrement…' : 'Enregistrer'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="set-name" className="mb-1 block text-xs font-semibold text-[#121314]">
              Nom de la boutique
            </label>
            <input
              id="set-name"
              type="text"
              required
              value={form.store_name}
              onChange={(e) => setForm({ ...form, store_name: e.target.value })}
              className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="set-wa" className="mb-1 block text-xs font-semibold text-[#121314]">
              Numéro WhatsApp / Mobile Money (Wave, OM, MoMo)
            </label>
            <input
              id="set-wa"
              type="tel"
              required
              value={form.whatsapp_phone}
              onChange={(e) => setForm({ ...form, whatsapp_phone: e.target.value })}
              placeholder="+225 07 69 54 33 92"
              className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 font-mono text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="set-email" className="mb-1 block text-xs font-semibold text-[#121314]">
              Email de contact
            </label>
            <input
              id="set-email"
              type="email"
              required
              value={form.contact_email}
              onChange={(e) => setForm({ ...form, contact_email: e.target.value })}
              className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
            />
          </div>

          <div>
            <label htmlFor="set-ig" className="mb-1 block text-xs font-semibold text-[#121314]">
              Instagram / TikTok
            </label>
            <input
              id="set-ig"
              type="text"
              value={form.instagram_handle}
              onChange={(e) => setForm({ ...form, instagram_handle: e.target.value })}
              className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-addr" className="mb-1 block text-xs font-semibold text-[#121314]">
              Mention boutique (ex : Boutique 100% en ligne — Abidjan &amp; Côte d&apos;Ivoire)
            </label>
            <input
              id="set-addr"
              type="text"
              value={form.store_address}
              onChange={(e) => setForm({ ...form, store_address: e.target.value })}
              className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="set-banner" className="mb-1 block text-xs font-semibold text-[#121314]">
              Bandeau d&apos;annonce en haut du site web
            </label>
            <input
              id="set-banner"
              type="text"
              value={form.announcement_bar}
              onChange={(e) => setForm({ ...form, announcement_bar: e.target.value })}
              className="w-full rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 text-sm text-[#121314] focus:border-[#25687D] focus:bg-white"
            />
          </div>
        </div>
      </form>

      {/* Production Payment Gateway Readiness Panel */}
      <div className="rounded-xl border border-[#DFDFDA] bg-white p-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CreditCard className="h-5 w-5 text-[#25687D]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#121314]">
                Modes de règlement actifs sur la boutique
              </h2>
              <p className="text-xs text-[#5C6066]">
                Paiement à la livraison et transferts directs Wave, Orange Money &amp; MTN MoMo actifs immédiatement.
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${
              gateway?.active_provider === 'cinetpay'
                ? 'border-[#C8DDD3] bg-[#EEF4F1] text-[#164635]'
                : 'border-[#C2DCE5] bg-[#ECF5F8] text-[#1C5162]'
            }`}
          >
            {gateway?.active_provider === 'cinetpay' ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Passerelle CinetPay Live
              </>
            ) : (
              <>
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Livraison &amp; Transfert Mobile Money actifs
              </>
            )}
          </span>
        </div>

        <p className="rounded-xl bg-[#F5F5F3] p-4 text-xs leading-relaxed text-[#5C6066]">
          Les commandes passées par vos clientes sur <span className="font-mono text-[#121314]">{PUBLIC_STOREFRONT_URL}</span> arrivent en statut <strong className="text-[#121314]">À encaisser / Transfert à confirmer</strong>. Dès que vous recevez le paiement (SMS Wave / Orange Money / MoMo ou espèces livreur), cliquez sur <strong className="text-[#121314]">Marquer payée</strong> dans l&apos;onglet <strong>Commandes &amp; Reçus</strong> pour mettre à jour le suivi de la cliente en direct.
        </p>
      </div>

      {/* Order Alerts & Demo Catalog Cleanup (Mobile Friendly) */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-[#DFDFDA] bg-white p-6">
          <div className="flex items-center gap-2.5">
            <Bell className="h-5 w-5 text-[#25687D]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#121314]">
                Alertes de nouvelles commandes
              </h2>
              <p className="text-xs text-[#5C6066]">
                Recevez un signal sonore et une notification dès qu&apos;une cliente valide une commande.
              </p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {notifPermission !== 'granted' && notifPermission !== 'unsupported' ? (
              <button
                type="button"
                onClick={async () => {
                  try {
                    const perm = await Notification.requestPermission();
                    setNotifPermission(perm);
                    if (perm === 'granted') {
                      onTestOrderChime?.();
                      onNotify?.('Alertes de nouvelles commandes activées !');
                    }
                  } catch {
                    onTestOrderChime?.();
                  }
                }}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg bg-[#25687D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1C5162]"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                Activer les notifications
              </button>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C8DDD3] bg-[#EEF4F1] px-3 py-1 text-xs font-semibold text-[#164635]">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {notifPermission === 'granted' ? 'Notifications actives' : 'Signal sonore actif'}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                onTestOrderChime?.();
                onNotify?.('Sonnerie de nouvelle commande testée.');
              }}
              className="studio-btn rounded-lg border border-[#DFDFDA] bg-[#FAFAF8] px-3 py-2 text-xs font-medium text-[#121314] hover:border-[#25687D]"
            >
              Tester le bip
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[#DFDFDA] bg-white p-6">
          <div className="flex items-center gap-2.5">
            <Trash2 className="h-5 w-5 text-[#9F1D2C]" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-[#121314]">
                Articles de démonstration ({demoProductsCount})
              </h2>
              <p className="text-xs text-[#5C6066]">
                Retirez en un geste les articles fictifs (illustrations) avant de publier vos vrais produits.
              </p>
            </div>
          </div>

          <div className="mt-4">
            {demoProductsCount === 0 ? (
              <p className="text-xs font-medium text-[#164635]">
                Aucun article de démonstration enregistré dans votre stock. Dès que vous ajoutez votre premier vrai article, il apparaît automatiquement sur la boutique !
              </p>
            ) : confirmClearDemo ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={clearingDemo}
                  onClick={async () => {
                    if (!onClearDemoProducts) return;
                    setClearingDemo(true);
                    try {
                      await onClearDemoProducts();
                      setConfirmClearDemo(false);
                    } finally {
                      setClearingDemo(false);
                    }
                  }}
                  className="studio-btn rounded-lg bg-[#9F1D2C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#7F1522] disabled:opacity-50"
                >
                  {clearingDemo
                    ? 'Suppression…'
                    : `Confirmer la suppression (${demoProductsCount})`}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClearDemo(false)}
                  className="rounded-lg border border-[#DFDFDA] px-3 py-2 text-xs font-medium text-[#5C6066]"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearDemo(true)}
                className="studio-btn inline-flex items-center gap-1.5 rounded-lg border border-[#EEC4C9] bg-[#FDF2F3] px-3.5 py-2 text-xs font-semibold text-[#9F1D2C] hover:bg-[#9F1D2C] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Supprimer les {demoProductsCount} articles de démo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
