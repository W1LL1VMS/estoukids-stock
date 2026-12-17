import { Globe, MessageCircle, ShieldCheck, Truck } from 'lucide-react';
import type { StoreSettings } from '../types/store';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

interface FooterProps {
  settings: StoreSettings;
  onNavigate: (path: string) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const handleNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <footer className="safe-footer mt-20 border-t border-[#E5DDD2] bg-[#F2ECE3]/65 text-[#231915]">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 md:grid-cols-12">
          {/* Brand Column */}
          <div className="md:col-span-5">
            <div className="flex items-center gap-3.5">
              <img
                src="/logo-estoukids.jpg"
                alt="EstouKids"
                width={52}
                height={52}
                loading="lazy"
                className="h-13 w-13 rounded-full border border-[#E5DDD2] bg-white object-cover"
              />
              <div>
                <p className="font-editorial text-2xl font-medium text-[#231915]">
                  {settings.store_name}
                </p>
                <p className="text-xs text-[#62564F]">{settings.tagline}</p>
              </div>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#62564F]">
              Des tenues respirantes en coton doux et des chaussures souples pensées pour accompagner chaque étape des enfants, du 0-3M au 14 ans.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={buildGeneralWhatsAppUrl(settings)}
                target="_blank"
                rel="noopener noreferrer"
                className="maison-btn inline-flex items-center gap-2 rounded-full bg-[#1D5A44] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#154533]"
              >
                <MessageCircle className="h-4 w-4" aria-hidden="true" />
                Conseillère WhatsApp
              </a>
              <span className="inline-flex items-center gap-1.5 text-xs text-[#62564F]">
                <Globe className="h-3.5 w-3.5 text-[#1F6478]" aria-hidden="true" />
                {settings.store_address}
              </span>
            </div>
          </div>

          {/* Shop Links */}
          <div className="md:col-span-3">
            <h2 className="text-sm font-semibold text-[#231915]">Collections</h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#62564F]">
              <li>
                <a href="/boutique" onClick={(e) => handleNav(e, '/boutique')} className="hover:text-[#1F6478]">
                  Toute la boutique
                </a>
              </li>
              <li>
                <a href="/vetements" onClick={(e) => handleNav(e, '/vetements')} className="hover:text-[#1F6478]">
                  Vêtements (0-3M à 14 ans)
                </a>
              </li>
              <li>
                <a href="/chaussures" onClick={(e) => handleNav(e, '/chaussures')} className="hover:text-[#1F6478]">
                  Chaussures (EU 20 à 38)
                </a>
              </li>
              <li>
                <a href="/favoris" onClick={(e) => handleNav(e, '/favoris')} className="hover:text-[#1F6478]">
                  Mes coups de cœur
                </a>
              </li>
            </ul>
          </div>

          {/* Services Links */}
          <div className="md:col-span-4">
            <h2 className="text-sm font-semibold text-[#231915]">Accompagnement &amp; services</h2>
            <ul className="mt-3.5 space-y-2.5 text-sm text-[#62564F]">
              <li>
                <a
                  href="/guide-des-tailles"
                  onClick={(e) => handleNav(e, '/guide-des-tailles')}
                  className="hover:text-[#1F6478]"
                >
                  Guide interactif des tailles &amp; pointures
                </a>
              </li>
              <li>
                <a
                  href="/suivi-commande"
                  onClick={(e) => handleNav(e, '/suivi-commande')}
                  className="hover:text-[#1F6478]"
                >
                  Suivre ma commande &amp; télécharger mon reçu
                </a>
              </li>
              <li>
                <a
                  href="/notre-maison"
                  onClick={(e) => handleNav(e, '/notre-maison')}
                  className="hover:text-[#1F6478]"
                >
                  Notre maison, livraison &amp; échanges
                </a>
              </li>
              <li>
                <a
                  href="/notre-maison#conditions"
                  onClick={(e) => {
                    handleNav(e, '/notre-maison');
                    window.setTimeout(() => {
                      document.getElementById('conditions')?.scrollIntoView({ behavior: 'smooth' });
                    }, 80);
                  }}
                  className="hover:text-[#1F6478]"
                >
                  Conditions de vente &amp; confidentialité
                </a>
              </li>
            </ul>

            <div className="mt-5 flex flex-wrap gap-2 text-xs text-[#62564F]">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD2] bg-[#FBF9F5] px-3 py-1">
                <Truck className="h-3.5 w-3.5 text-[#1F6478]" aria-hidden="true" />
                Livraison Abidjan &amp; CI
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DDD2] bg-[#FBF9F5] px-3 py-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1D5A44]" aria-hidden="true" />
                Échange 7 jours
              </span>
            </div>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-[#E5DDD2] pt-6 text-xs text-[#62564F] sm:flex-row sm:items-center">
          <p>
            © {new Date().getFullYear()} {settings.store_name} · {settings.instagram_handle} ·{' '}
            {settings.contact_email}
          </p>
          <p>Paiement à la livraison · Wave · Orange Money · MTN MoMo</p>
        </div>
      </div>
    </footer>
  );
}
