import {
  ArrowRight,
  MessageCircle,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import type { StoreProduct, StoreSettings, StoreVariant } from '../types/store';
import { buildGeneralWhatsAppUrl } from '../utils/whatsapp';

interface HomePageProps {
  products: StoreProduct[];
  settings: StoreSettings;
  favorites: Set<number>;
  loading: boolean;
  onNavigate: (path: string) => void;
  onOpenProduct: (product: StoreProduct) => void;
  onToggleFavorite: (productId: number) => void;
  onQuickAdd: (product: StoreProduct, variant: StoreVariant) => void;
}

const AGE_SHORTCUTS = [
  { label: '2–3 ans', path: '/vetements?taille=2A', sub: 'Premiers pas' },
  { label: '4–6 ans', path: '/vetements?taille=6A', sub: 'Maternelle' },
  { label: '8–10 ans', path: '/vetements?taille=8A', sub: 'Primaire' },
  { label: '12–14 ans', path: '/vetements?taille=12A', sub: 'Junior' },
  { label: 'Pointures 20–26', path: '/chaussures?taille=24', sub: 'Souples & scratch' },
  { label: 'Pointures 28–38', path: '/chaussures?taille=30', sub: 'École & fêtes' },
];

export function HomePage({
  products,
  settings,
  favorites,
  loading,
  onNavigate,
  onOpenProduct,
  onToggleFavorite,
  onQuickAdd,
}: HomePageProps) {
  const activeProducts = products.filter((p) => p.is_active);
  const featured = [
    ...activeProducts.filter((p) => p.product_type === 'clothing').slice(0, 4),
    ...activeProducts.filter((p) => p.product_type === 'shoes').slice(0, 4),
  ].slice(0, 8);

  const clothingCount = activeProducts.filter((p) => p.product_type === 'clothing').length;
  const shoesCount = activeProducts.filter((p) => p.product_type === 'shoes').length;

  const handleLink = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    onNavigate(path);
  };

  return (
    <div>
      {/* Editorial Hero — dual-pane hinge aware on Fold/iPhone Duo & Flex Mode aware on Flip */}
      <section className="hero-enter border-b border-[#E5DDD2] bg-[#FBF9F5]">
        <div className="fold-dual-pane fold-flex-split mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-3 py-8 min-[360px]:px-4 min-[360px]:py-10 sm:px-6 md:grid-cols-12 lg:gap-12 lg:px-8 lg:py-16">
          <div className="fold-flex-controls order-2 md:order-1 md:col-span-6 lg:col-span-5">
            <p className="inline-flex items-center gap-2 rounded-full border border-[#F1D5DE] bg-[#FCF1F4] px-3.5 py-1 text-xs font-medium text-[#9D3E58]">
              Abidjan · Vêtements 0-3M à 14 ans &amp; Chaussures EU 20–38
            </p>
            <h1 className="font-editorial hero-display mt-5 font-medium text-[#231915]">
              Des tenues douces et des chaussures souples pour grandir librement.
            </h1>
            <p className="mt-5 max-w-md text-[15.5px] leading-relaxed text-[#62564F]">
              Coton respirant, coupes soignées pour l&apos;école comme pour les fêtes, et stock mis à jour en temps réel sur notre boutique 100&nbsp;% en ligne, livrée chez vous à Abidjan et partout en Côte d&apos;Ivoire.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <a
                href="/boutique"
                onClick={(e) => handleLink(e, '/boutique')}
                className="maison-btn inline-flex items-center gap-2 rounded-full bg-[#1F6478] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#164C5C]"
              >
                Découvrir la collection
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <a
                href="/guide-des-tailles"
                onClick={(e) => handleLink(e, '/guide-des-tailles')}
                className="maison-btn inline-flex items-center gap-2 rounded-full border border-[#D8CEC0] bg-white px-5 py-3.5 text-sm font-semibold text-[#231915] hover:border-[#231915]"
              >
                <Ruler className="h-4 w-4 text-[#1F6478]" aria-hidden="true" />
                Guide des tailles
              </a>
            </div>

            <dl className="mt-8 grid grid-cols-1 gap-3.5 border-t border-[#E5DDD2] pt-5 text-xs min-[360px]:mt-10 min-[360px]:grid-cols-3 min-[360px]:gap-4 min-[360px]:pt-6">
              <div>
                <dt className="font-semibold text-[#231915]">Livraison à domicile</dt>
                <dd className="mt-1 text-[#62564F]">Abidjan dès 1 500 FCFA</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#231915]">Paiement flexible</dt>
                <dd className="mt-1 text-[#62564F]">Livraison, Wave, OM, MoMo</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#231915]">Échange 7 jours</dt>
                <dd className="mt-1 text-[#62564F]">Simple si la taille diffère</dd>
              </div>
            </dl>
          </div>

          <div className="fold-flex-media order-1 md:order-2 md:col-span-6 lg:col-span-7">
            <div className="overflow-hidden rounded-[1.5rem] border border-[#E5DDD2] bg-[#F2ECE3] shadow-[0_24px_60px_-34px_rgba(35,25,21,0.32)] min-[360px]:rounded-[1.75rem]">
              <img
                src="/editorial/hero-campaign.jpg"
                alt="Deux enfants habillés par EstouKids en robe fleurie rose poudré et chemise bleu ciel avec pantalon chino sable"
                width={1200}
                height={900}
                fetchPriority="high"
                className="aspect-[4/3] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Age & Shoe Size Strip */}
      <section aria-labelledby="age-finder-heading" className="border-b border-[#E5DDD2] bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2
                id="age-finder-heading"
                className="font-editorial text-2xl font-medium text-[#231915]"
              >
                Trouver directement selon son âge ou sa pointure
              </h2>
              <p className="mt-1 text-sm text-[#62564F]">
                Accédez en un geste aux pièces disponibles en stock pour sa taille.
              </p>
            </div>
            <a
              href="/guide-des-tailles"
              onClick={(e) => handleLink(e, '/guide-des-tailles')}
              className="text-sm font-semibold text-[#1F6478] hover:underline"
            >
              Calculer sa taille exacte
            </a>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {AGE_SHORTCUTS.map((item) => (
              <a
                key={item.label}
                href={item.path}
                onClick={(e) => handleLink(e, item.path)}
                className="maison-btn group rounded-2xl border border-[#E5DDD2] bg-[#FBF9F5] px-4 py-4 hover:border-[#1F6478] hover:bg-[#EAF4F7]/50"
              >
                <span className="block font-mono text-sm font-semibold text-[#231915] group-hover:text-[#164C5C]">
                  {item.label}
                </span>
                <span className="mt-1 block text-xs text-[#62564F]">{item.sub}</span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* Dual Editorial Lookbook Collections */}
      <section aria-labelledby="collections-heading" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 id="collections-heading" className="font-editorial section-display font-medium text-[#231915]">
              Nos deux univers
            </h2>
            <p className="mt-1.5 max-w-xl text-sm text-[#62564F]">
              Des matières respirantes sélectionnées pour le climat d&apos;Abidjan et la liberté de mouvement au quotidien.
            </p>
          </div>
        </div>

        <div className="fold-dual-pane mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* Vêtements */}
          <a
            href="/vetements"
            onClick={(e) => handleLink(e, '/vetements')}
            className="group relative overflow-hidden rounded-[1.5rem] border border-[#E5DDD2] bg-[#F2ECE3]"
          >
            <img
              src="/editorial/collection-vetements.jpg"
              alt="Portant en bois naturel présentant la collection de vêtements enfants EstouKids"
              width={900}
              height={1100}
              loading="lazy"
              className="aspect-[4/4.3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#231915]/82 via-[#231915]/35 to-transparent p-7 text-white">
              <p className="text-xs font-medium text-[#FBF9F5]/90">
                {clothingCount} modèle{clothingCount > 1 ? 's' : ''} · 0-3M à 14 ans
              </p>
              <h3 className="font-editorial mt-1 text-3xl font-medium">Vêtements enfants</h3>
              <p className="mt-1.5 text-sm text-white/85">
                Robes plissées, salopettes en denim, chemises de cérémonie et basiques coton bio.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold underline decoration-white/60 underline-offset-4">
                Explorer les vêtements
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </a>

          {/* Chaussures */}
          <a
            href="/chaussures"
            onClick={(e) => handleLink(e, '/chaussures')}
            className="group relative overflow-hidden rounded-[1.5rem] border border-[#E5DDD2] bg-[#F2ECE3]"
          >
            <img
              src="/editorial/collection-chaussures.jpg"
              alt="Chaussures enfants EstouKids : baskets blanches à scratch, sandales cuir tressé et bottines en daim"
              width={900}
              height={1100}
              loading="lazy"
              className="aspect-[4/4.3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#231915]/82 via-[#231915]/35 to-transparent p-7 text-white">
              <p className="text-xs font-medium text-[#FBF9F5]/90">
                {shoesCount} modèle{shoesCount > 1 ? 's' : ''} · Pointures EU 20 à 38
              </p>
              <h3 className="font-editorial mt-1 text-3xl font-medium">Chaussures souples</h3>
              <p className="mt-1.5 text-sm text-white/85">
                Premiers pas à double velcro, sandales en cuir respirant, baskets d&apos;école et mocassins.
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold underline decoration-white/60 underline-offset-4">
                Explorer les chaussures
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
            </div>
          </a>
        </div>
      </section>

      {/* Featured Live Products */}
      <section aria-labelledby="featured-heading" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h2 id="featured-heading" className="font-editorial section-display font-medium text-[#231915]">
              Pièces disponibles en ce moment
            </h2>
            <p className="mt-1.5 text-sm text-[#62564F]">
              Disponibilité synchronisée en direct avec notre stock boutique.
            </p>
          </div>
          <a
            href="/boutique"
            onClick={(e) => handleLink(e, '/boutique')}
            className="maison-btn inline-flex items-center gap-2 self-start rounded-full border border-[#D8CEC0] bg-white px-5 py-2.5 text-xs font-semibold text-[#231915] hover:border-[#1F6478] hover:text-[#1F6478]"
          >
            Voir les {activeProducts.length} articles
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>

        {loading && featured.length === 0 ? (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-96 animate-pulse rounded-2xl border border-[#E5DDD2] bg-[#F2ECE3]/60"
              />
            ))}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isFavorite={favorites.has(product.id)}
                onToggleFavorite={onToggleFavorite}
                onOpenProduct={onOpenProduct}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        )}
      </section>

      {/* Maison Atelier & Service Section */}
      <section aria-labelledby="maison-heading" className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="overflow-hidden rounded-[1.75rem] border border-[#E5DDD2] bg-[#F2ECE3]/75">
          <div className="fold-dual-pane grid grid-cols-1 items-center md:grid-cols-12">
            <div className="md:col-span-6">
              <img
                src="/editorial/maison-colis.jpg"
                alt="Préparation soignée d'un colis EstouKids contenant des vêtements et chaussures enfants"
                width={1200}
                height={700}
                loading="lazy"
                className="aspect-[16/11] h-full w-full object-cover"
              />
            </div>
            <div className="p-6 min-[360px]:p-8 sm:p-10 md:col-span-6 lg:p-12">
              <h2 id="maison-heading" className="font-editorial section-display font-medium text-[#231915]">
                Une boutique 100&nbsp;% en ligne, pensée pour les parents pressés.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#62564F] sm:text-[15px]">
                Chaque article est contrôlé à la main avant expédition et livré directement chez vous ou au bureau. Commandez tranquillement depuis votre téléphone 24h/24, choisissez le paiement à la livraison ou un transfert Wave, Orange Money ou MTN MoMo, et recevez immédiatement votre reçu PDF vérifiable.
              </p>

              <ul className="mt-6 space-y-3 text-sm text-[#231915]">
                <li className="flex items-start gap-3">
                  <Truck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1F6478]" aria-hidden="true" />
                  <span>Livraison à domicile à Abidjan et partout en Côte d&apos;Ivoire.</span>
                </li>
                <li className="flex items-start gap-3">
                  <RefreshCw className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1F6478]" aria-hidden="true" />
                  <span>Échange de taille sous 7 jours organisé simplement via WhatsApp.</span>
                </li>
                <li className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#1D5A44]" aria-hidden="true" />
                  <span>Boutique 100&nbsp;% en ligne — stock réel et suivi de livraison en direct.</span>
                </li>
              </ul>

              <div className="mt-8 flex flex-wrap gap-3">
                <a
                  href="/notre-maison"
                  onClick={(e) => handleLink(e, '/notre-maison')}
                  className="maison-btn rounded-full bg-[#231915] px-5 py-3 text-xs font-semibold text-white hover:bg-[#1F6478]"
                >
                  Tarifs de livraison &amp; FAQ
                </a>
                <a
                  href={buildGeneralWhatsAppUrl(settings)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="maison-btn inline-flex items-center gap-2 rounded-full border border-[#1D5A44] bg-white px-5 py-3 text-xs font-semibold text-[#1D5A44] hover:bg-[#EEF6F2]"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  Écrire sur WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
