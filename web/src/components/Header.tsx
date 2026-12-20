'use client';

import React from 'react';
import Link from 'next/link';
import { CameraViewPreset, PaletteTheme } from '@/lib/types';
import { Moon, Sun, Sparkles, Layers, HelpCircle, Globe, Waves, Search, Download, TrendingUp, TrendingDown, Route } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import { formatSignedCm, formatLocalStamp } from '@/lib/time';
import Image from 'next/image';
import { getSiteNavItems } from '@/components/site/SiteNavBar';
import { SITE_MENU_ENTRY_CLASS, SiteMenuDropdown, type SiteMenuEntry } from '@/components/site/SiteMenuDropdown';

interface HeaderProps {
  currentView: CameraViewPreset;
  onSelectView: (view: CameraViewPreset) => void;
  palette: PaletteTheme;
  onSelectPalette: (palette: PaletteTheme) => void;
  onOpenLayers?: () => void;
  onOpenTutorial?: () => void;
  onOpenSearch?: () => void;
  onOpenTripPlanner?: () => void;
  onOpenTideModal?: () => void;
  onOpenExportModal?: () => void;
  /** Marea reale a Punta Salute; null se la fonte CPSM non è disponibile */
  tideLevel: number | null;
  tideObservedAt?: string | null;
  tideTrend?: 'IN_AUMENTO' | 'IN_CALO' | null;
  /** Stato operativo reale MOSE quando le paratoie sono sollevate o in sollevamento */
  moseActive?: 'ATTIVATO' | 'IN_SOLLEVAMENTO' | null;
}

export const Header: React.FC<HeaderProps> = ({
  currentView,
  onSelectView,
  palette,
  onSelectPalette,
  onOpenLayers,
  onOpenTutorial,
  onOpenSearch,
  onOpenTripPlanner,
  onOpenTideModal,
  onOpenExportModal,
  tideLevel,
  tideObservedAt,
  tideTrend,
  moseActive,
}) => {
  const { t } = useTranslation();
  const viewLabels: Record<CameraViewPreset, string> = {
    lagoon: t('header.viewLagoon'),
    venezia: t('header.viewVenice'),
    mestre: t('header.viewMestre'),
    lido: t('header.viewLido'),
    aeroporto: t('header.viewAirport')
  };

  return (
    <header className="w-full border-b border-[var(--rule)] bg-[var(--ground)]/90 backdrop-blur-md px-3 sm:px-4 py-1.5 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-1.5 sm:gap-3 relative z-[45] shrink-0">
      {/* Top row: Brand & Mobile Action Buttons */}
      <div className="flex items-center justify-between w-full md:w-auto gap-2">
        <Link href="/" className="flex items-center gap-2 min-w-0 group cursor-pointer" title="VOD – Venice Open Data">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#051126] ring-1 ring-cyan-400/25 flex items-center justify-center shadow-lg shadow-cyan-500/10 shrink-0 overflow-hidden group-hover:scale-105 transition-transform">
            <Image src="/logo-mark.png" alt="" aria-hidden width={36} height={36} priority className="w-full h-full object-cover" />
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <h1 className="text-base sm:text-lg font-bold tracking-tight text-[var(--ink)] group-hover:text-cyan-400 transition-colors whitespace-nowrap">
              <span className="min-[400px]:hidden md:inline xl:hidden" aria-hidden="true">VOD</span>
              <span className="sr-only min-[400px]:not-sr-only md:sr-only xl:not-sr-only">{t('header.title')}</span>
              {/* Per lettori di schermo e motori di ricerca: cosa è la pagina, oltre al marchio */}
              <span className="sr-only"> – {t('header.seoTagline')}</span>
            </h1>
            <p className="sr-only">{t('header.seoIntro')}</p>
          </div>
        </Link>

        {/* Mobile: azioni principali sempre visibili + menu "Altro" per le secondarie */}
        <div className="flex items-center gap-1.5 md:hidden shrink-0">
          <button
            type="button"
            onClick={onOpenTideModal}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-mono shrink-0 cursor-pointer transition-all ${
              tideLevel !== null && tideLevel >= 110
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 motion-safe:animate-pulse'
                : moseActive
                ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/45'
                : tideLevel !== null && tideLevel >= 80
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30'
            }`}
            title={`${t('header.tide')} · CPSM Punta Salute · ${formatLocalStamp(tideObservedAt)} · ${
              moseActive ? `${t(moseActive === 'IN_SOLLEVAMENTO' ? 'ui.mose.statusLifting' : 'ui.mose.statusRaised')} · ` : ''
            }${
              tideTrend === 'IN_AUMENTO' ? t('header.tideRising') : tideTrend === 'IN_CALO' ? t('header.tideFalling') : ''
            } · ${t('header.tideClickHint')}`}
          >
            <Waves className="w-3.5 h-3.5" aria-hidden />
            <span className="font-bold text-[var(--ink)]">{formatSignedCm(tideLevel, '')}</span>
            {tideTrend === 'IN_AUMENTO' && <TrendingUp className="w-3 h-3 text-rose-400" />}
            {tideTrend === 'IN_CALO' && <TrendingDown className="w-3 h-3 text-cyan-400" />}
            {moseActive && (
              <span className="px-1 py-0.5 rounded bg-amber-400/25 border border-amber-400/50 text-[9px] font-bold text-amber-200">
                MOSE
              </span>
            )}
          </button>

          {onOpenLayers && (
            <button
              type="button"
              onClick={onOpenLayers}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 border border-cyan-500/40 text-xs font-mono font-semibold cursor-pointer active:scale-95 transition-all shrink-0"
              aria-label={t('header.filters')}
            >
              <Layers className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
              <span className="text-[11px]">{t('header.filters')}</span>
            </button>
          )}

          <HeaderMenu
            mobile
            onOpenSearch={onOpenSearch}
            onOpenTripPlanner={onOpenTripPlanner}
            onOpenTutorial={onOpenTutorial}
            onOpenTideModal={onOpenTideModal}
            onOpenExportModal={onOpenExportModal}
            palette={palette}
            onSelectPalette={onSelectPalette}
          />
        </div>
      </div>

      {/* Camera View Switcher (Horizontally scrollable on mobile) */}
      <nav aria-label="Zone della laguna" className="w-full md:w-auto overflow-x-auto no-scrollbar py-0.5 -mx-1 px-1">
        <div className="flex items-center bg-[var(--rule)]/60 p-0.5 sm:p-1 rounded-full border border-[var(--rule)] w-max mx-auto md:mx-0">
          {(['lagoon', 'venezia', 'mestre', 'lido', 'aeroporto'] as CameraViewPreset[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onSelectView(v)}
              className={`px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full text-[11px] sm:text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                currentView === v
                  ? 'bg-cyan-500 text-white shadow-sm font-semibold'
                  : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
              }`}
            >
              {viewLabels[v]}
            </button>
          ))}
        </div>
      </nav>

      {/* Desktop Action Badges & Tools (hidden on mobile, shown on md:) */}
      <div className="hidden md:flex items-center gap-1.5 lg:gap-2 shrink-0">
        {/* Global Search Omnibox */}
        {onOpenSearch && (
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-[var(--rule)]/60 hover:bg-[var(--rule)] border border-[var(--rule)] text-xs text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer transition-all shrink-0"
            title={t('ui.search.title')}
          >
            <Search className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden xl:inline">{t('ui.search.title')}</span>
            <kbd className="hidden lg:inline-block px-1.5 py-0.5 rounded text-[10px] font-mono text-[var(--ink-3)] bg-[var(--ground)] border border-[var(--rule)]">
              ⌘K
            </kbd>
          </button>
        )}

        {/* Come arrivare: percorso a piedi e in vaporetto */}
        {onOpenTripPlanner && (
          <button
            type="button"
            onClick={onOpenTripPlanner}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-xs text-emerald-300 cursor-pointer transition-all shrink-0"
            title={t('ui.planner.title')}
            data-testid="open-planner"
          >
            <Route className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden xl:inline">{t('ui.planner.title')}</span>
          </button>
        )}

        {/* Tide level badge (Centro Maree - clicca per simulatore) */}
        <button
          type="button"
          onClick={onOpenTideModal}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono whitespace-nowrap transition-all cursor-pointer ${
            tideLevel !== null && tideLevel >= 110
              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 motion-safe:animate-pulse'
              : moseActive
              ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/45'
              : tideLevel !== null && tideLevel >= 80
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              : 'bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 border border-blue-500/30'
          }`}
          title={`${t('header.tide')} · CPSM Punta Salute · ${formatLocalStamp(tideObservedAt)} · ${
            moseActive ? `${t(moseActive === 'IN_SOLLEVAMENTO' ? 'ui.mose.statusLifting' : 'ui.mose.statusRaised')} · ` : ''
          }${
            tideTrend === 'IN_AUMENTO' ? t('header.tideRising') : tideTrend === 'IN_CALO' ? t('header.tideFalling') : ''
          } · ${t('header.tideClickHint')}`}
        >
          <Waves className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t('header.tide')}:</span>
          <span className="font-bold text-[var(--ink)]">{formatSignedCm(tideLevel)}</span>
          {tideTrend === 'IN_AUMENTO' && <TrendingUp className="w-3.5 h-3.5 text-rose-400" />}
          {tideTrend === 'IN_CALO' && <TrendingDown className="w-3.5 h-3.5 text-cyan-400" />}
          {moseActive && (
            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-400/50 text-[10px] font-bold tracking-wide text-amber-200">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 motion-safe:animate-pulse" aria-hidden />
              MOSE
            </span>
          )}
        </button>

        {/* Theme / Palette Switcher */}
        <div className="flex items-center bg-[var(--rule)]/60 p-0.5 rounded-lg border border-[var(--rule)]">
          <button
            type="button"
            onClick={() => onSelectPalette('notte')}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              palette === 'notte' ? 'bg-cyan-500 text-white' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
            title={t('header.paletteDarkTitle')}
          >
            <Moon className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPalette('carta')}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              palette === 'carta' ? 'bg-amber-600 text-white' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
            title={t('header.paletteLightTitle')}
          >
            <Sun className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onSelectPalette('dynamic')}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              palette === 'dynamic' ? 'bg-purple-600 text-white' : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
            }`}
            title={t('header.paletteDynamicTitle')}
          >
            <Sparkles className="w-3.5 h-3.5" />
          </button>
        </div>

        <HeaderMenu
          mobile={false}
          onOpenTutorial={onOpenTutorial}
          onOpenTideModal={onOpenTideModal}
          onOpenExportModal={onOpenExportModal}
          palette={palette}
          onSelectPalette={onSelectPalette}
        />
      </div>
    </header>
  );
};

/**
 * Menu dell'header di /map: riusa SiteMenuDropdown e le voci condivise da SiteNavBar,
 * aggiungendo le azioni specifiche della mappa (tutorial, esportazione GIS, simulatore marea, tema mobile).
 */
function HeaderMenu({
  mobile,
  onOpenSearch,
  onOpenTripPlanner,
  onOpenTutorial,
  onOpenTideModal,
  onOpenExportModal,
  palette,
  onSelectPalette,
}: {
  mobile: boolean;
  onOpenSearch?: () => void;
  onOpenTripPlanner?: () => void;
  onOpenTutorial?: () => void;
  onOpenTideModal?: () => void;
  onOpenExportModal?: () => void;
  palette: PaletteTheme;
  onSelectPalette: (palette: PaletteTheme) => void;
}) {
  const { language, toggleLanguage, t } = useTranslation();
  const lang = language === 'en' ? 'en' : 'it';

  const sharedPages: SiteMenuEntry[] = getSiteNavItems(lang)
    .filter((it) => it.href !== '/map')
    .map((it) => ({
      key: it.href,
      icon: it.icon,
      label: it.label,
      hint: it.hint,
      href: it.href,
    }));

  const entries: SiteMenuEntry[] = [
    ...(mobile && onOpenSearch ? [{ key: 'search', icon: <Search className="w-4 h-4 text-cyan-400 shrink-0" />, label: t('ui.search.title'), hint: t('header.searchHint'), action: onOpenSearch }] : []),
    ...(mobile && onOpenTripPlanner ? [{ key: 'planner', icon: <Route className="w-4 h-4 text-emerald-400 shrink-0" />, label: t('ui.planner.title'), hint: t('header.plannerHint'), action: onOpenTripPlanner }] : []),
    ...(onOpenTutorial ? [{ key: 'guide', icon: <HelpCircle className="w-4 h-4 text-amber-400 shrink-0" />, label: t('header.guide'), hint: t('header.guideHint'), action: onOpenTutorial }] : []),
    ...sharedPages,
    ...(onOpenExportModal ? [{ key: 'export', icon: <Download className="w-4 h-4 text-emerald-400 shrink-0" />, label: t('ui.exportModal.title'), hint: t('header.exportHint'), action: onOpenExportModal }] : []),
    ...(onOpenTideModal ? [{ key: 'tide', icon: <Waves className="w-4 h-4 text-blue-400 shrink-0" />, label: t('ui.floodModal.title'), hint: t('header.floodHint'), action: onOpenTideModal }] : []),
  ];

  const palettes: { key: PaletteTheme; icon: React.ReactNode; label: string; active: string }[] = [
    { key: 'notte', icon: <Moon className="w-4 h-4" />, label: t('ui.header.notte'), active: 'bg-cyan-500 text-white' },
    { key: 'carta', icon: <Sun className="w-4 h-4" />, label: t('ui.header.carta'), active: 'bg-amber-600 text-white' },
    { key: 'dynamic', icon: <Sparkles className="w-4 h-4" />, label: t('ui.header.dinamica'), active: 'bg-purple-600 text-white' },
  ];

  return (
    <SiteMenuDropdown
      entries={entries}
      triggerLabel={t('header.menu')}
      triggerTitle={mobile ? t('ui.header.altreAzioni') : t('header.menuTitle')}
      mobile={mobile}
      testId={mobile ? 'header-menu-mobile' : 'header-menu'}
      footer={
        <>
          {mobile && (
            <>
              <span className="px-3 pt-1 block text-[10px] uppercase font-mono text-[var(--ink-3)]">{t('ui.header.paletteMappa')}</span>
              <div className="flex gap-1 px-2 pb-1">
                {palettes.map((p) => (
                  <button
                    key={p.key}
                    type="button"
                    role="menuitemradio"
                    aria-checked={palette === p.key}
                    onClick={() => onSelectPalette(p.key)}
                    className={`flex-1 flex flex-col items-center gap-0.5 py-1.5 rounded-lg text-[10px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                      palette === p.key ? p.active : 'bg-[var(--rule)]/60 text-[var(--ink-2)]'
                    }`}
                  >
                    {p.icon}
                    <span>{p.label}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <button type="button" role="menuitem" onClick={toggleLanguage} className={`${SITE_MENU_ENTRY_CLASS} justify-between`}>
            <div className="flex items-center gap-2.5">
              <Globe className="w-4 h-4 text-cyan-400 shrink-0" />
              <div className="flex flex-col">
                <span className="font-semibold">{t('header.language')}</span>
                <span className="text-[10px] text-[var(--ink-3)] font-mono">{t('ui.header.currentLanguage')}</span>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-[var(--rule)] text-cyan-400 border border-[var(--rule)]">
              {t('ui.header.switchTarget')}
            </span>
          </button>
        </>
      }
    />
  );
}
