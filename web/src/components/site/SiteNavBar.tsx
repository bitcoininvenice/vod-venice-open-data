import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bot,
  Compass,
  Globe,
  Layers,
  Sparkles,
  Ticket,
  Users,
  Waves,
} from 'lucide-react';
import { ALL_LAYER_KEYS } from '@/lib/urlLayers';
import { SiteMenuDropdown, type SiteMenuEntry } from './SiteMenuDropdown';

/** Numero di layer della mappa: unica fonte per intestazioni, piè di pagina e pagina 404. */
export const LAYER_COUNT = ALL_LAYER_KEYS.length;

export type SitePage =
  | 'features'
  | 'layers'
  | 'indicators'
  | 'metrics'
  | 'mose'
  | 'sources'
  | 'mcp'
  | 'guides'
  | 'dame'
  | 'accessFee'
  | 'ecosystem'
  | 'privacy'
  | 'notFound';

export type SiteLang = 'it' | 'en';

export interface SiteNavItem {
  page: SitePage | null;
  href: string;
  icon: React.ReactNode;
  label: string;
  hint: string;
  tone: 'cyan' | 'emerald';
}

const NAV_CLS =
  'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--rule)]/60 hover:bg-[var(--rule)] transition-all cursor-pointer border border-[var(--rule)] whitespace-nowrap';

export const LANG_SWITCH_CLS =
  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono font-bold bg-[var(--rule)]/60 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer whitespace-nowrap';

const NAV_LABELS: Record<
  SiteLang,
  {
    navAriaLabel: string;
    menu: string;
    menuTitle: string;
    map: string;
    mapHint: string;
    features: string;
    featuresHint: string;
    residents: string;
    residentsHint: string;
    mose: string;
    moseHint: string;
    layers: string;
    layersHint: string;
    indicators: string;
    indicatorsHint: string;
    metrics: string;
    metricsHint: string;
    sources: string;
    sourcesHint: string;
    mcp: string;
    mcpHint: string;
    guides: string;
    guidesHint: string;
    dame: string;
    dameHint: string;
    accessFee: string;
    accessFeeHint: string;
    ecosystem: string;
    ecosystemHint: string;
  }
> = {
  it: {
    navAriaLabel: 'Navigazione principale',
    menu: 'Menu',
    menuTitle: 'Apri il menu di navigazione',
    map: 'Mappa',
    mapHint: 'Mappa interattiva live di Venezia',
    features: 'Funzionalità',
    featuresHint: 'Cosa puoi fare con VOD',
    residents: 'Residenti',
    residentsHint: 'Contatore live e serie 1871–2026',
    mose: 'MOSE',
    moseHint: 'Stato reale barriere e storico chiusure',
    layers: `${LAYER_COUNT} Layer`,
    layersHint: 'Tutti i livelli con fonte e licenza',
    indicators: 'Indicatori',
    indicatorsHint: 'Società, turismo, mobilità e servizi',
    metrics: 'Metriche',
    metricsHint: 'Telemetria live e previsioni 72h',
    sources: 'Stato fonti',
    sourcesHint: 'Disponibilità e freschezza dei dati',
    mcp: 'Collega AI',
    mcpHint: 'Interroga VOD da Claude, ChatGPT o Cursor',
    guides: 'Guide',
    guidesHint: 'Come muoversi, vaporetti e acqua alta',
    dame: 'Domandime · Servizi',
    dameHint: 'Guida rapida a DiMe e sportelli di Venezia',
    accessFee: 'Contributo Accesso',
    accessFeeHint: 'Calendario 2027, prezzi 5 € / 10 € ed esenzioni',
    ecosystem: 'Ecosistema',
    ecosystemHint: 'Altre app open data su Venezia',
  },
  en: {
    navAriaLabel: 'Main navigation',
    menu: 'Menu',
    menuTitle: 'Open navigation menu',
    map: 'Map',
    mapHint: 'Live interactive map of Venice',
    features: 'Features',
    featuresHint: 'What you can do with VOD',
    residents: 'Residents',
    residentsHint: 'Live counter & 1871–2026 series',
    mose: 'MOSE',
    moseHint: 'Live barrier status & closure log',
    layers: `${LAYER_COUNT} Layers`,
    layersHint: 'All layers with source and licence',
    indicators: 'Indicators',
    indicatorsHint: 'Society, tourism, mobility & services',
    metrics: 'Metrics',
    metricsHint: 'Live telemetry & 72h forecasts',
    sources: 'Sources',
    sourcesHint: 'Feed availability and freshness',
    mcp: 'Connect AI',
    mcpHint: 'Query VOD from Claude, ChatGPT or Cursor',
    guides: 'Guides',
    guidesHint: 'Getting around, vaporetti & high tide',
    dame: 'Domandime · Services',
    dameHint: 'Fast guide to Venice DiMe & city desks',
    accessFee: 'Access Fee 2027',
    accessFeeHint: '2027 calendar, €5 / €10 fares & exemptions',
    ecosystem: 'Ecosystem',
    ecosystemHint: 'Other Venice open-data apps',
  },
};

/** Unica fonte delle voci di navigazione condivise da SiteChrome, GuideShell e Header. */
export function getSiteNavItems(lang: SiteLang): SiteNavItem[] {
  const l = NAV_LABELS[lang];
  return [
    { page: null, href: '/map', icon: <ArrowLeft className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.map, hint: l.mapHint, tone: 'cyan' },
    { page: 'features', href: '/features', icon: <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.features, hint: l.featuresHint, tone: 'cyan' },
    { page: null, href: '/residenti', icon: <Users className="w-4 h-4 text-amber-400 shrink-0" aria-hidden />, label: l.residents, hint: l.residentsHint, tone: 'cyan' },
    { page: 'mose', href: '/mose', icon: <Waves className="w-4 h-4 text-blue-400 shrink-0" aria-hidden />, label: l.mose, hint: l.moseHint, tone: 'cyan' },
    { page: 'indicators', href: '/indicators', icon: <Compass className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.indicators, hint: l.indicatorsHint, tone: 'cyan' },
    { page: 'metrics', href: '/metrics', icon: <BarChart3 className="w-4 h-4 text-purple-400 shrink-0" aria-hidden />, label: l.metrics, hint: l.metricsHint, tone: 'cyan' },
    { page: 'layers', href: '/layers', icon: <Layers className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.layers, hint: l.layersHint, tone: 'cyan' },
    { page: 'sources', href: '/sources', icon: <Activity className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden />, label: l.sources, hint: l.sourcesHint, tone: 'emerald' },
    { page: 'mcp', href: '/mcp', icon: <Bot className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.mcp, hint: l.mcpHint, tone: 'cyan' },
    { page: 'guides', href: lang === 'en' ? '/en/guides' : '/guide', icon: <BookOpen className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.guides, hint: l.guidesHint, tone: 'cyan' },
    { page: 'dame', href: '/domandime', icon: <Compass className="w-4 h-4 text-amber-400 shrink-0" aria-hidden />, label: l.dame, hint: l.dameHint, tone: 'cyan' },
    { page: 'accessFee', href: '/contributo-accesso', icon: <Ticket className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />, label: l.accessFee, hint: l.accessFeeHint, tone: 'cyan' },
    { page: 'ecosystem', href: '/ecosistema', icon: <Globe className="w-4 h-4 text-teal-400 shrink-0" aria-hidden />, label: l.ecosystem, hint: l.ecosystemHint, tone: 'cyan' },
  ];
}

interface SiteNavBarProps {
  page: SitePage;
  lang: SiteLang;
  subtitle: string;
  actions?: React.ReactNode;
  languageSwitch: React.ReactNode;
}

/** Intestazione condivisa (server-safe) usata da SiteHeader e GuideShell con menu ad hamburger unificato. */
export function SiteNavBar({ page, lang, subtitle, actions, languageSwitch }: SiteNavBarProps) {
  const l = NAV_LABELS[lang];
  const items = getSiteNavItems(lang);
  const menuEntries: SiteMenuEntry[] = items
    .filter((it) => it.href !== '/map')
    .map((it) => ({
      key: it.href,
      icon: it.icon,
      label: it.label,
      hint: it.hint,
      href: it.href,
      active: it.page === page,
    }));

  return (
    <header className="border-b border-[var(--rule)] bg-[var(--ground)]/90 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
        <Link href="/" title="VOD – Venice Open Data" className="flex items-center gap-2.5 group cursor-pointer min-w-0 shrink">
          <div className="w-9 h-9 rounded-xl bg-[#051126] ring-1 ring-cyan-400/25 flex items-center justify-center shadow-lg shadow-cyan-500/10 group-hover:scale-105 transition-transform overflow-hidden shrink-0">
            <Image src="/logo-mark.png" alt="" aria-hidden width={36} height={36} priority className="w-full h-full object-cover" />
          </div>
          <div className="min-w-0">
            <span className="font-bold text-sm sm:text-base tracking-tight block text-[var(--ink)] truncate">
              VOD – Venice Open Data
            </span>
            <span className="text-[10px] font-mono text-[var(--ink-3)] block -mt-0.5 truncate">{subtitle}</span>
          </div>
        </Link>

        <nav aria-label={l.navAriaLabel} className="flex items-center gap-2 shrink-0">
          <Link href="/map" title={l.mapHint} className={NAV_CLS}>
            <ArrowLeft className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden />
            <span className="hidden sm:inline">{l.map}</span>
          </Link>
          {actions}
          {languageSwitch}
          <SiteMenuDropdown
            entries={menuEntries}
            triggerLabel={l.menu}
            triggerTitle={l.menuTitle}
            testId="site-nav-menu"
          />
        </nav>
      </div>
    </header>
  );
}
