import { useState, type FormEvent } from 'react';
import {
  Heart,
  Menu,
  Search,
  ShoppingBag,
  X,
} from 'lucide-react';
import type { StoreSettings } from '../types/store';

export interface StoreRoute {
  path: string;
  query?: URLSearchParams;
}

interface NavbarProps {
  currentPath: string;
  settings: StoreSettings;
  cartCount: number;
  wishlistCount: number;
  onNavigate: (path: string) => void;
  onSearchSubmit: (term: string) => void;
  onOpenCart: () => void;
}

const NAV_LINKS = [
  { path: '/boutique', label: 'Boutique' },
  { path: '/vetements', label: 'Vêtements' },
  { path: '/chaussures', label: 'Chaussures' },
  { path: '/guide-des-tailles', label: 'Guide des tailles' },
  { path: '/suivi-commande', label: 'Suivi commande' },
  { path: '/notre-maison', label: 'Notre maison' },
];

export function Navbar({
  currentPath,
  settings,
  cartCount,
  wishlistCount,
  onNavigate,
  onSearchSubmit,
  onOpenCart,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchValue, setSearchValue] = useState('');

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setMobileMenuOpen(false);
    onNavigate(path);
  };

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    onSearchSubmit(searchValue.trim());
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5DDD2] bg-[#FBF9F5]/95 backdrop-blur-md">
      {/* Announcement Strip */}
      {settings.announcement_bar && (
        <div className="bg-[#1F6478] px-4 py-2 text-center text-xs font-medium text-[#FBF9F5]">
          <p className="mx-auto max-w-6xl truncate">{settings.announcement_bar}</p>
        </div>
      )}

      <div className="mx-auto flex h-17 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Mobile Trigger + Brand */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-boutique-nav"
            aria-label={mobileMenuOpen ? 'Fermer le menu' : 'Ouvrir le menu'}
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3] lg:hidden"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex items-center gap-3"
          >
            <img
              src="/logo-estoukids.jpg"
              alt="Logo EstouKids"
              width={42}
              height={42}
              className="h-10 w-10 rounded-full border border-[#E5DDD2] bg-white object-cover"
            />
            <span className="flex flex-col">
              <span className="font-editorial text-2xl leading-none font-medium tracking-[-0.015em] text-[#231915]">
                {settings.store_name}
              </span>
              <span className="mt-0.5 hidden text-[11px] text-[#62564F] sm:block">
                Mode Enfants &amp; Chaussures
              </span>
            </span>
          </a>
        </div>

        {/* Center: Primary Navigation */}
        <nav aria-label="Navigation boutique" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((link) => {
            const active =
              currentPath === link.path ||
              (link.path === '/boutique' && currentPath.startsWith('/produit/'));
            return (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleLinkClick(e, link.path)}
                aria-current={active ? 'page' : undefined}
                className={`relative rounded-full px-3.5 py-2 text-[13.5px] transition ${
                  active
                    ? 'font-semibold text-[#1F6478] after:absolute after:inset-x-3.5 after:bottom-1 after:h-0.5 after:rounded-full after:bg-[#1F6478]'
                    : 'font-medium text-[#62564F] hover:bg-[#F2ECE3]/70 hover:text-[#231915]'
                }`}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Right: Search, Wishlist, Bag */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-expanded={searchOpen}
            aria-label="Rechercher dans la boutique"
            className="flex h-10 w-10 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3]"
          >
            <Search className="h-4.5 w-4.5" aria-hidden="true" />
          </button>

          <a
            href="/favoris"
            onClick={(e) => handleLinkClick(e, '/favoris')}
            aria-label={`Mes favoris (${wishlistCount})`}
            aria-current={currentPath === '/favoris' ? 'page' : undefined}
            className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#231915] hover:bg-[#F2ECE3]"
          >
            <Heart
              className={`h-4.5 w-4.5 ${wishlistCount > 0 ? 'fill-[#C8647F] text-[#C8647F]' : ''}`}
              aria-hidden="true"
            />
            {wishlistCount > 0 && (
              <span className="absolute top-1.5 right-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C8647F] px-1 font-mono text-[10px] font-bold text-white tabular-nums">
                {wishlistCount}
              </span>
            )}
          </a>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Ouvrir mon panier (${cartCount} article${cartCount > 1 ? 's' : ''})`}
            className="maison-btn inline-flex h-10 items-center gap-2 rounded-full bg-[#231915] px-4 text-xs font-semibold text-[#FBF9F5] hover:bg-[#1F6478]"
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Panier</span>
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-white/18 px-1.5 font-mono text-[11px] font-semibold tabular-nums">
              {cartCount}
            </span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {searchOpen && (
        <div className="border-t border-[#E5DDD2] bg-white px-4 py-3.5 sm:px-6">
          <search className="mx-auto max-w-2xl">
            <form onSubmit={handleSearch} className="flex items-center gap-2">
              <label htmlFor="global-boutique-search" className="visually-hidden">
                Rechercher un vêtement, une chaussure, une taille ou une marque
              </label>
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#857870]"
                  aria-hidden="true"
                />
                <input
                  id="global-boutique-search"
                  type="search"
                  autoFocus
                  value={searchValue}
                  onChange={(e) => setSearchValue(e.target.value)}
                  placeholder="Robe fleurie, salopette, baskets scratch, sandales, 6A, EU 28…"
                  className="w-full rounded-full border border-[#E5DDD2] bg-[#FBF9F5] py-2.5 pr-4 pl-10 text-sm text-[#231915] focus:border-[#1F6478] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="maison-btn rounded-full bg-[#1F6478] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#164C5C]"
              >
                Rechercher
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Fermer la recherche"
                className="flex h-10 w-10 items-center justify-center rounded-full text-[#62564F] hover:bg-[#F2ECE3]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>
          </search>
        </div>
      )}

      {/* Mobile Navigation Panel */}
      {mobileMenuOpen && (
        <nav
          id="mobile-boutique-nav"
          aria-label="Menu mobile boutique"
          className="border-t border-[#E5DDD2] bg-[#FBF9F5] px-4 py-4 lg:hidden"
        >
          <ul className="space-y-1">
            {NAV_LINKS.map((link) => {
              const active = currentPath === link.path;
              return (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={(e) => handleLinkClick(e, link.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`block rounded-xl px-4 py-3 text-sm ${
                      active
                        ? 'bg-[#EAF4F7] font-semibold text-[#164C5C]'
                        : 'font-medium text-[#231915] hover:bg-[#F2ECE3]'
                    }`}
                  >
                    {link.label}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </header>
  );
}
