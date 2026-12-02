import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Package,
  Plus,
  Smartphone,
  X,
} from 'lucide-react';
import { formatInt } from '../utils/format';

export type NavTab = 'dashboard' | 'catalog' | 'movements' | 'alerts';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  alertCount: number;
  outOfStockCount: number;
  totalUnits?: number;
  totalProducts?: number;
  onOpenNewProduct: () => void;
  onOpenNewMovement: () => void;
  onOpenMobileConnect: () => void;
  onExport: (format: 'csv' | 'excel') => void;
  exporting: 'csv' | 'excel' | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function AtelierMark({ className = 'h-10 w-10' }: { className?: string }) {
  return (
    <img
      src="/logo-estoukids.jpg"
      alt="Logo EstouKids"
      className={`${className} rounded-full bg-white object-cover ring-1 ring-[#D4D4CD] shadow-[0_1px_3px_rgba(18,19,20,0.08)]`}
    />
  );
}

export function Sidebar({
  activeTab,
  onSelectTab,
  alertCount,
  outOfStockCount,
  totalUnits,
  totalProducts,
  onOpenNewProduct,
  onOpenNewMovement,
  onOpenMobileConnect,
  onExport,
  exporting,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeDanger?: boolean;
  }> = [
    { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
    { id: 'catalog', label: 'Catalogue produits', icon: Package },
    { id: 'movements', label: 'Journal des flux', icon: ArrowLeftRight },
    {
      id: 'alerts',
      label: 'Alertes stock',
      icon: AlertTriangle,
      badge: alertCount,
      badgeDanger: outOfStockCount > 0,
    },
  ];

  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    onCloseMobile();
  };

  const content = (
    <div className="flex h-full flex-col border-r border-[#DFDFDA] bg-[#ECECE8] text-[#121314]">
      {/* EstouKids Brand Lockup */}
      <div className="flex items-center justify-between border-b border-[#DFDFDA] px-5 py-4">
        <button
          type="button"
          onClick={() => handleNav('dashboard')}
          className="flex items-center gap-3 text-left transition hover:opacity-90"
        >
          <AtelierMark className="h-11 w-11 shrink-0" />
          <div>
            <div className="font-editorial text-[1.22rem] leading-none font-medium tracking-[-0.015em] text-[#121314]">
              EstouKids
            </div>
            <div className="mt-1 text-[11px] font-medium text-[#5C6066]">
              Mode Enfants &amp; Chaussures
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#5C6066] hover:bg-black/5 hover:text-[#121314] lg:hidden"
          aria-label="Fermer le menu"
        >
          <X className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </div>

      {/* Primary Quick Actions */}
      <div className="space-y-2 px-4 pt-5 pb-4">
        <button
          type="button"
          onClick={() => {
            onOpenNewProduct();
            onCloseMobile();
          }}
          className="studio-btn flex w-full items-center justify-center gap-2 rounded-lg bg-[#121314] px-3.5 py-2.5 text-[13px] font-medium text-white hover:bg-[#164635]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Ajouter un article
        </button>
        <button
          type="button"
          onClick={() => {
            onOpenNewMovement();
            onCloseMobile();
          }}
          className="studio-btn flex w-full items-center justify-center gap-2 rounded-lg border border-[#D4D4CD] bg-white/80 px-3.5 py-2 text-[12px] font-medium text-[#121314] hover:border-[#121314] hover:bg-white"
        >
          <ArrowLeftRight className="h-3.5 w-3.5 text-[#5C6066]" aria-hidden="true" />
          Enregistrer un mouvement
        </button>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Navigation principale" className="flex-1 space-y-1 px-3 py-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`studio-btn group relative flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-[13.5px] transition ${
                isActive
                  ? 'bg-white font-semibold text-[#121314] shadow-[0_1px_2px_rgba(18,19,20,0.06)] ring-1 ring-[#DFDFDA]'
                  : 'font-medium text-[#4A4E54] hover:bg-white/55 hover:text-[#121314]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={`h-4 w-4 transition ${
                    isActive
                      ? 'text-[#164635]'
                      : item.id === 'alerts' && alertCount > 0
                        ? 'text-[#9F1D2C]'
                        : 'text-[#6E7278] group-hover:text-[#121314]'
                  }`}
                  aria-hidden="true"
                />
                {item.label}
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`inline-flex min-w-6 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    item.badgeDanger
                      ? 'bg-[#FDF2F3] text-[#9F1D2C] ring-1 ring-[#EEC4C9]'
                      : 'bg-[#FDF8EE] text-[#8C5311] ring-1 ring-[#E8CFA2]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Inventory Summary, Mobile Access & Exports Footer */}
      <div className="border-t border-[#DFDFDA] px-4 py-4">
        {typeof totalUnits === 'number' && typeof totalProducts === 'number' && (
          <div className="mb-3 flex items-center justify-between text-[11.5px] text-[#5C6066] tabular-nums">
            <span>Stock actif</span>
            <span className="font-mono font-medium text-[#121314]">
              {formatInt(totalUnits)} u. / {totalProducts} réf.
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={() => {
            onOpenMobileConnect();
            onCloseMobile();
          }}
          className="studio-btn mb-2 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#D4D4CD] bg-white/80 px-2.5 py-2 text-[12px] font-medium text-[#121314] hover:border-[#121314] hover:bg-white"
        >
          <Smartphone className="h-3.5 w-3.5 text-[#164635]" aria-hidden="true" />
          Connecter un téléphone
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => onExport('csv')}
            className="studio-btn flex items-center justify-center gap-1.5 rounded-lg border border-[#D4D4CD] bg-white/75 px-2.5 py-2 text-[12px] font-medium text-[#121314] hover:border-[#121314] hover:bg-white disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5 text-[#5C6066]" aria-hidden="true" />
            {exporting === 'csv' ? 'Export…' : 'CSV'}
          </button>
          <button
            type="button"
            disabled={exporting !== null}
            onClick={() => onExport('excel')}
            className="studio-btn flex items-center justify-center gap-1.5 rounded-lg border border-[#C8DDD3] bg-[#EEF4F1] px-2.5 py-2 text-[12px] font-medium text-[#164635] hover:border-[#164635] hover:bg-[#E2EFE8] disabled:opacity-50"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            {exporting === 'excel' ? 'Export…' : 'Excel'}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:sticky lg:top-0 lg:block lg:h-dvh">
        {content}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#121314]/38 backdrop-blur-[2px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[86vw] shadow-2xl">{content}</div>
        </div>
      )}
    </>
  );
}
