import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  BarChart3,
  BookOpen,
  Bot,
  Layers,
  Sparkles,
  Users,
} from 'lucide-react';
import { ALL_LAYER_KEYS } from '@/lib/urlLayers';

/** Numero di layer della mappa: unica fonte per intestazioni, piè di pagina e pagina 404. */
export const LAYER_COUNT = ALL_LAYER_KEYS.length;

export type SitePage =
  | 'features'
  | 'layers'
  | 'metrics'
  | 'sources'
  | 'mcp'
  | 'guides'
  | 'ecosystem'
  | 'privacy'
  | 'notFound';

export type SiteLang = 'it' | 'en';

export interface SiteNavItem {
  page: SitePage | null;
  href: string;
  icon: React.ReactNode;
  label: string;
  tone: 'cyan' | 'emerald';
}

const NAV_CLS =
  'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--rule)]/60 hover:bg-[var(--rule)] transition-all cursor-pointer border border-[var(--rule)]';

const ACTIVE_CLS: Record<'cyan' | 'emerald', string> = {
  cyan: 'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold transition-all cursor-pointer shadow-sm',
  emerald:
    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-semibold transition-all cursor-pointer shadow-sm',
};

export const LANG_SWITCH_CLS =
  'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold bg-[var(--rule)]/60 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer';

const NAV_LABELS: Record<
  SiteLang,
  {
    navAriaLabel: string;
    map: string;
    features: string;
    residents: string;
    layers: string;
    metrics: string;
    sources: string;
    mcp: string;
    guides: string;
  }
> = {
  it: {
    navAriaLabel: 'Navigazione principale',
    map: 'Mappa',
    features: 'Funzionalità',
    residents: 'Residenti',
    layers: `${LAYER_COUNT} Layer`,
    metrics: 'Metriche',
    sources: 'Fonti',
    mcp: 'Collega AI',
    guides: 'Guide',
  },
  en: {
    navAriaLabel: 'Main navigation',
    map: 'Map',
    features: 'Features',
    residents: 'Residents',
    layers: `${LAYER_COUNT} Layers`,
    metrics: 'Metrics',
    sources: 'Sources',
    mcp: 'Connect AI',
    guides: 'Guides',
  },
};

/** Unica fonte delle voci di navigazione condivise da SiteChrome e GuideShell. */
export function getSiteNavItems(lang: SiteLang): SiteNavItem[] {
  const l = NAV_LABELS[lang];
  return [
    { page: null, href: '/map', icon: <ArrowLeft className="w-3.5 h-3.5 text-cyan-400" aria-hidden />, label: l.map, tone: 'cyan' },
    { page: 'features', href: '/features', icon: <Sparkles className="w-3.5 h-3.5 text-cyan-400" aria-hidden />, label: l.features, tone: 'cyan' },
    { page: null, href: '/residenti', icon: <Users className="w-3.5 h-3.5 text-amber-400" aria-hidden />, label: l.residents, tone: 'cyan' },
    { page: 'layers', href: '/layers', icon: <Layers className="w-3.5 h-3.5 text-cyan-400" aria-hidden />, label: l.layers, tone: 'cyan' },
    { page: 'metrics', href: '/metrics', icon: <BarChart3 className="w-3.5 h-3.5 text-cyan-400" aria-hidden />, label: l.metrics, tone: 'cyan' },
    { page: 'sources', href: '/sources', icon: <Activity className="w-3.5 h-3.5 text-emerald-400" aria-hidden />, label: l.sources, tone: 'emerald' },
    { page: 'mcp', href: '/mcp', icon: <Bot className="w-3.5 h-3.5 text-cyan-400" aria-hidden />, label: l.mcp, tone: 'cyan' },
    { page: 'guides', href: lang === 'en' ? '/en/guides' : '/guide', icon: <BookOpen className="w-3.5 h-3.5 text-cyan-400" aria-hidden />, label: l.guides, tone: 'cyan' },
  ];
}

interface SiteNavBarProps {
  page: SitePage;
  lang: SiteLang;
  subtitle: string;
  actions?: React.ReactNode;
  languageSwitch: React.ReactNode;
}

/** Intestazione condivisa (server-safe) usata sia da SiteHeader sia da GuideShell. */
export function SiteNavBar({ page, lang, subtitle, actions, languageSwitch }: SiteNavBarProps) {
  const items = getSiteNavItems(lang);
  return (
    <header className="border-b border-[var(--rule)] bg-[var(--ground)]/90 backdrop-blur-md sticky top-0 z-30 px-4 sm:px-6 py-3">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/" title="VOD – Venice Open Data" className="flex items-center gap-2.5 group cursor-pointer min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#051126] ring-1 ring-cyan-400/25 flex items-center justify-center shadow-lg shadow-cyan-500/10 group-hover:scale-105 transition-transform overflow-hidden shrink-0">
              <Image src="/logo-mark.png" alt="" aria-hidden width={36} height={36} priority className="w-full h-full object-cover" />
            </div>
            <div className="min-w-0">
              <span className="font-bold text-base tracking-tight block text-[var(--ink)]">VOD – Venice Open Data</span>
              <span className="text-[10px] font-mono text-[var(--ink-3)] block -mt-0.5">{subtitle}</span>
            </div>
          </Link>
        </div>

        <nav aria-label={NAV_LABELS[lang].navAriaLabel} className="flex items-center gap-2 flex-wrap">
          {items.map((it) => {
            const active = it.page === page;
            return (
              <Link
                key={it.href}
                href={it.href}
                title={it.label}
                aria-current={active ? 'page' : undefined}
                className={active ? ACTIVE_CLS[it.tone] : NAV_CLS}
              >
                {it.icon}
                <span>{it.label}</span>
              </Link>
            );
          })}
          {actions}
          {languageSwitch}
        </nav>
      </div>
    </header>
  );
}
