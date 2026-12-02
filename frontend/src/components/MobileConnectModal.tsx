import { useEffect, useState } from 'react';
import { Check, Copy, Laptop, RefreshCw, Smartphone, Wifi, X } from 'lucide-react';
import { useModalDialog } from '../hooks/useModalDialog';
import { api, type NetworkInfo } from '../services/api';

interface MobileConnectModalProps {
  open: boolean;
  onClose: () => void;
}

export function MobileConnectModal({ open, onClose }: MobileConnectModalProps) {
  const dialogRef = useModalDialog(open, onClose);
  const [info, setInfo] = useState<NetworkInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const loadInfo = () => {
    setLoading(true);
    api
      .getNetworkInfo()
      .then(setInfo)
      .catch(() => setInfo(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!open) return;
    loadInfo();
  }, [open]);

  const copyUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      setTimeout(() => setCopiedUrl(null), 1800);
    } catch {
      // ignore clipboard restrictions on plain HTTP
    }
  };

  const primaryLanUrl = info?.lan_urls?.[0] ?? null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mobile-connect-title"
      closedby="any"
      className="atelier-dialog max-w-lg"
    >
      <div className="flex max-h-[90dvh] flex-col overflow-hidden rounded-xl border border-[#DFDFDA] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#DFDFDA] px-6 py-5">
          <div>
            <h1
              id="mobile-connect-title"
              className="font-editorial text-2xl leading-tight font-medium text-[#121314]"
            >
              Accès téléphones &amp; mode hors ligne
            </h1>
            <p className="mt-1 text-xs text-[#5C6066]">
              Connectez plusieurs téléphones sur le même Wi-Fi ou partage de connexion, sans internet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6066] hover:bg-[#F5F5F3] hover:text-[#121314]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 overflow-y-auto px-6 py-5">
          {/* Detected LAN URLs */}
          <div className="rounded-xl border border-[#DFDFDA] bg-[#F7F7F5] p-4">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#121314]">
                <Smartphone className="h-4 w-4 text-[#164635]" aria-hidden="true" />
                Adresse à ouvrir sur les téléphones
              </span>
              <button
                type="button"
                onClick={loadInfo}
                disabled={loading}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5C6066] hover:text-[#121314]"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Actualiser
              </button>
            </div>

            {info?.lan_urls && info.lan_urls.length > 0 ? (
              <div className="mt-3 space-y-2">
                {info.lan_urls.map((url) => (
                  <div
                    key={url}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#DFDFDA] bg-white px-3.5 py-2.5"
                  >
                    <code className="truncate font-mono text-[13px] font-semibold text-[#164635]">
                      {url}
                    </code>
                    <button
                      type="button"
                      onClick={() => copyUrl(url)}
                      className="studio-btn inline-flex shrink-0 items-center gap-1 rounded-md border border-[#DFDFDA] bg-[#F7F7F5] px-2.5 py-1 text-[11px] font-medium text-[#121314] hover:border-[#121314]"
                    >
                      {copiedUrl === url ? (
                        <>
                          <Check className="h-3 w-3 text-[#164635]" aria-hidden="true" />
                          Copié
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3 text-[#5C6066]" aria-hidden="true" />
                          Copier
                        </>
                      )}
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-[#5C6066]">
                Aucune interface Wi-Fi / réseau local détectée pour l&apos;instant. Connectez cet
                ordinateur à un Wi-Fi local ou à un partage de connexion téléphone puis cliquez sur
                Actualiser.
              </p>
            )}

            {info && (
              <div className="mt-3 flex items-center justify-between border-t border-[#ECECE8] pt-2.5 text-[11.5px] text-[#5C6066]">
                <span className="inline-flex items-center gap-1.5">
                  <Laptop className="h-3.5 w-3.5 text-[#787D84]" aria-hidden="true" />
                  Sur cet ordinateur :
                </span>
                <code className="font-mono font-medium text-[#121314]">{info.local_url}</code>
              </div>
            )}
          </div>

          {/* 3-step quick guide */}
          <div className="space-y-3 text-xs text-[#5C6066]">
            <p className="font-semibold text-[#121314]">Comment connecter un ou plusieurs téléphones (même sans internet)</p>
            <ol className="space-y-2.5">
              <li className="flex gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ECECE8] font-mono text-[11px] font-semibold text-[#121314]">
                  1
                </span>
                <span>
                  Reliez l&apos;ordinateur et les téléphones au <strong>même Wi-Fi local</strong> (ou
                  activez le <strong>Partage de connexion</strong> d&apos;un téléphone sans forfait data
                  et connectez-y l&apos;ordinateur).
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ECECE8] font-mono text-[11px] font-semibold text-[#121314]">
                  2
                </span>
                <span>
                  Ouvrez Chrome (Android) ou Safari (iPhone) sur le téléphone et saisissez{' '}
                  <strong className="font-mono text-[#121314]">
                    {primaryLanUrl ?? 'http://IP-DU-PC:8000'}
                  </strong>
                  . Toutes les modifications sont synchronisées en temps réel entre tous les appareils.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#ECECE8] font-mono text-[11px] font-semibold text-[#121314]">
                  3
                </span>
                <span>
                  Pour l&apos;utiliser comme une application plein écran : appuyez sur le menu du
                  navigateur puis <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                </span>
              </li>
            </ol>
          </div>

          <div className="flex items-start gap-2.5 rounded-lg border border-[#C8DDD3] bg-[#EEF4F1] px-3.5 py-3 text-[11.5px] text-[#164635]">
            <Wifi className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              <strong>100% hors ligne :</strong> les polices, icônes, visuels et la base de données
              SQLite sont stockés localement sur cet ordinateur. Aucune connexion Internet n&apos;est
              requise.
            </span>
          </div>
        </div>

        <div className="flex justify-end border-t border-[#ECECE8] bg-[#F7F7F5] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="studio-btn h-9 rounded-lg bg-[#121314] px-4 text-xs font-medium text-white hover:bg-[#164635]"
          >
            Fermer
          </button>
        </div>
      </div>
    </dialog>
  );
}
