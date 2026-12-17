import { ChevronDown, Globe, MessageCircle, ShieldCheck, Truck } from 'lucide-react';
import { DELIVERY_ZONES, type StoreSettings } from '../types/store';
import { formatFCFA } from '../utils/format';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

interface MaisonPageProps {
  settings: StoreSettings;
  onNavigate: (path: string) => void;
}

const FAQS = [
  {
    q: 'Avez-vous une boutique physique ?',
    a: 'Non, EstouKids est une boutique 100 % en ligne. Vous commandez directement sur ce site 24h/24 et nous livrons chez vous ou à votre bureau à Abidjan et partout en Côte d’Ivoire.',
  },
  {
    q: 'Comment fonctionne le paiement à la livraison ?',
    a: 'Vous commandez directement sur le site sans avancer de frais. À la réception de votre colis, vous réglez le livreur en espèces ou par Mobile Money (Wave, Orange Money, MTN MoMo).',
  },
  {
    q: 'Comment régler par transfert Wave, Orange Money ou MTN MoMo ?',
    a: 'Lors de la commande, choisissez votre opérateur : notre numéro marchand et le montant exact s’affichent immédiatement. Vous validez votre commande, effectuez le transfert et notre équipe confirme l’encaissement avant le départ du livreur.',
  },
  {
    q: 'Puis-je échanger un article si la taille ne convient pas ?',
    a: 'Oui. Vous disposez de 7 jours calendaires pour demander l’échange d’un article non porté avec son étiquette : contactez-nous simplement sur WhatsApp avec votre numéro de commande et votre reçu PDF pour organiser l’échange par coursier.',
  },
  {
    q: 'Livrez-vous hors d’Abidjan ?',
    a: 'Oui, nous expédions vers Yamoussoukro, Bouaké, San-Pédro, Daloa, Korhogo et les autres grandes villes de Côte d’Ivoire (4 000 FCFA).',
  },
];

export function MaisonPage({ settings, onNavigate }: MaisonPageProps) {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      {/* Editorial Story Split — dual-pane hinge aware on Fold/iPhone Duo */}
      <div className="fold-dual-pane grid grid-cols-1 items-center gap-10 md:grid-cols-12">
        <div className="md:col-span-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-[#BBD9E3] bg-[#EAF4F7] px-3.5 py-1 text-xs font-semibold text-[#164C5C]">
            <Globe className="h-3.5 w-3.5" aria-hidden="true" />
            Boutique 100&nbsp;% en ligne
          </p>
          <h1 className="font-editorial section-display mt-4 font-medium text-[#231915]">
            La maison {settings.store_name}
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#62564F]">
            Née de l&apos;envie d&apos;habiller les enfants avec des matières douces, durables et adaptées à notre climat,{' '}
            <strong className="font-semibold text-[#231915]">{settings.store_name}</strong> est une boutique{' '}
            <strong className="font-semibold text-[#231915]">100&nbsp;% en ligne</strong> qui réunit des vêtements du 0-3M au 14 ans et des chaussures souples du EU 20 au 38.
          </p>
          <p className="mt-3 text-[15px] leading-relaxed text-[#62564F]">
            Sans avoir à vous déplacer, chaque pièce présentée sur ce site est réellement en stock, contrôlée à la main et livrée directement à votre domicile ou sur votre lieu de travail à Abidjan et partout en Côte d&apos;Ivoire.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/boutique')}
              className="maison-btn rounded-full bg-[#1F6478] px-6 py-3 text-xs font-semibold text-white hover:bg-[#164C5C]"
            >
              Découvrir le catalogue
            </button>
            <a
              href={buildGeneralWhatsAppUrl(settings)}
              target="_blank"
              rel="noopener noreferrer"
              className="maison-btn inline-flex items-center gap-2 rounded-full border border-[#1D5A44] bg-white px-5 py-3 text-xs font-semibold text-[#1D5A44] hover:bg-[#EEF6F2]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              WhatsApp {settings.whatsapp_phone}
            </a>
          </div>
        </div>

        <div className="md:col-span-6">
          <div className="overflow-hidden rounded-[1.5rem] border border-[#E5DDD2] bg-[#F2ECE3]">
            <img
              src="/editorial/maison-colis.jpg"
              alt="Colis EstouKids préparé avec soin pour la livraison à domicile"
              width={1000}
              height={640}
              className="aspect-[16/10] w-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* Delivery Zones Table */}
      <section aria-labelledby="delivery-heading" className="mt-16">
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 id="delivery-heading" className="font-editorial text-2xl font-medium text-[#231915]">
              Zones et tarifs de livraison
            </h2>
            <p className="mt-1 text-sm text-[#62564F]">
              Boutique 100&nbsp;% en ligne — livraison à domicile ou au bureau, tarifs transparents avant confirmation.
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1D5A44]">
            <Truck className="h-4 w-4" aria-hidden="true" />
            Expédition rapide dès confirmation
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {DELIVERY_ZONES.map((zone) => (
            <div
              key={zone.code}
              className="flex flex-col justify-between rounded-2xl border border-[#E5DDD2] bg-white p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#231915]">{zone.label}</h3>
                  <Truck className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#62564F]">{zone.communes}</p>
              </div>
              <div className="mt-5 flex items-baseline justify-between border-t border-[#EFE9DF] pt-3">
                <span className="text-xs text-[#62564F]">{zone.eta}</span>
                <span className="font-mono text-sm font-bold text-[#1F6478] tabular-nums">
                  {formatFCFA(zone.fee)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Online Service Contact + FAQ */}
      <section aria-labelledby="faq-heading" className="fold-dual-pane mt-16 grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="md:col-span-5">
          <div className="rounded-3xl border border-[#E5DDD2] bg-[#F2ECE3]/65 p-7">
            <h2 className="font-editorial text-2xl font-medium text-[#231915]">
              Contacter notre service client
            </h2>
            <dl className="mt-5 space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <Globe className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1F6478]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#231915]">Mode de vente</dt>
                  <dd className="text-[#62564F]">{settings.store_address}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MessageCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1D5A44]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#231915]">WhatsApp &amp; Conseils taille</dt>
                  <dd className="font-mono text-[#62564F]">{settings.whatsapp_phone}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1F6478]" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#231915]">Email &amp; Réseaux</dt>
                  <dd className="text-[#62564F]">
                    {settings.contact_email} · {settings.instagram_handle}
                  </dd>
                </div>
              </div>
            </dl>
          </div>
        </div>

        <div className="md:col-span-7">
          <h2 id="faq-heading" className="font-editorial text-2xl font-medium text-[#231915]">
            Questions fréquentes
          </h2>
          <div className="mt-5 divide-y divide-[#E5DDD2] rounded-3xl border border-[#E5DDD2] bg-white px-6">
            {FAQS.map((item, idx) => (
              <details
                key={item.q}
                name="maison-faq"
                open={idx === 0}
                className="maison-details group py-5"
              >
                <summary className="flex cursor-pointer items-center justify-between gap-4 text-sm font-semibold text-[#231915]">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-[#62564F] transition group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-[#62564F]">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Conditions de vente, échanges & confidentialité */}
      <section
        id="conditions"
        aria-labelledby="conditions-heading"
        className="mt-16 rounded-3xl border border-[#E5DDD2] bg-white p-6 sm:p-8"
      >
        <h2 id="conditions-heading" className="font-editorial text-2xl font-medium text-[#231915]">
          Conditions de vente, échanges &amp; confidentialité
        </h2>
        <div className="mt-5 grid grid-cols-1 gap-6 text-xs leading-relaxed text-[#62564F] md:grid-cols-3">
          <div>
            <h3 className="text-sm font-semibold text-[#231915]">Commandes &amp; Prix</h3>
            <p className="mt-2">
              Tous les prix sont affichés en Francs CFA (FCFA) toutes taxes comprises, hors frais de livraison calculés selon votre commune avant validation finale. Les articles sont réservés dès confirmation de la commande.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#231915]">Échanges sous 7 jours</h3>
            <p className="mt-2">
              Tout article non porté, non lavé et muni de son étiquette d&apos;origine peut être échangé dans les 7 jours suivant la livraison. Contactez notre service client WhatsApp avec votre numéro de commande ou reçu PDF.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#231915]">Données personnelles</h3>
            <p className="mt-2">
              Vos nom, téléphone et adresse de livraison servent uniquement à préparer et livrer votre commande ainsi qu&apos;au suivi client. Aucune donnée personnelle n&apos;est revendue ni exposée publiquement sur le suivi en ligne.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
