'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Banknote,
  Briefcase,
  Building2,
  CreditCard,
  ExternalLink,
  Globe,
  GraduationCap,
  HeartHandshake,
  Home,
  KeyRound,
  MapPin,
  Megaphone,
  Phone,
  Search,
  ShieldAlert,
  Ship,
  Star,
  Tag,
  Trophy,
  X,
} from 'lucide-react';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { useTranslation } from '@/lib/i18n';
import {
  DAME_CATEGORIES,
  DAME_QUICK_CHIPS,
  DAME_SERVICES,
  filterDameServices,
  getDameFaqs,
  type DameCategory,
  type DameService,
} from '@/lib/dameServices';

type CategoryFilter = 'all' | DameCategory;

interface CategoryVisual {
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
  iconColor: string;
  barColor: string;
  activeGradient: string;
  badgeCls: string;
}

const ALL_VISUAL: CategoryVisual = {
  icon: Star,
  iconColor: 'text-indigo-400',
  barColor: 'bg-indigo-500',
  activeGradient: 'bg-gradient-to-b from-indigo-500 to-indigo-600',
  badgeCls: 'bg-indigo-500/12 text-indigo-400 border-indigo-500/30',
};

const CATEGORY_VISUALS: Record<DameCategory, CategoryVisual> = {
  vivere: {
    icon: Home,
    iconColor: 'text-amber-500',
    barColor: 'bg-amber-500',
    activeGradient: 'bg-gradient-to-b from-amber-400 to-amber-600',
    badgeCls: 'bg-amber-500/12 text-amber-400 border-amber-500/30',
  },
  sociale: {
    icon: HeartHandshake,
    iconColor: 'text-lime-500',
    barColor: 'bg-lime-500',
    activeGradient: 'bg-gradient-to-b from-lime-500 to-lime-600',
    badgeCls: 'bg-lime-500/12 text-lime-400 border-lime-500/30',
  },
  trasporti: {
    icon: Ship,
    iconColor: 'text-emerald-500',
    barColor: 'bg-emerald-500',
    activeGradient: 'bg-gradient-to-b from-emerald-400 to-emerald-600',
    badgeCls: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30',
  },
  istruzione: {
    icon: GraduationCap,
    iconColor: 'text-orange-400',
    barColor: 'bg-orange-400',
    activeGradient: 'bg-gradient-to-b from-orange-400 to-orange-600',
    badgeCls: 'bg-orange-500/12 text-orange-400 border-orange-500/30',
  },
  multe: {
    icon: Banknote,
    iconColor: 'text-teal-500',
    barColor: 'bg-teal-500',
    activeGradient: 'bg-gradient-to-b from-teal-400 to-teal-600',
    badgeCls: 'bg-teal-500/12 text-teal-400 border-teal-500/30',
  },
  pagamenti: {
    icon: CreditCard,
    iconColor: 'text-sky-500',
    barColor: 'bg-sky-500',
    activeGradient: 'bg-gradient-to-b from-sky-400 to-sky-600',
    badgeCls: 'bg-sky-500/12 text-sky-400 border-sky-500/30',
  },
  segnalazioni: {
    icon: Megaphone,
    iconColor: 'text-rose-500',
    barColor: 'bg-rose-500',
    activeGradient: 'bg-gradient-to-b from-rose-400 to-rose-600',
    badgeCls: 'bg-rose-500/12 text-rose-400 border-rose-500/30',
  },
  territorio: {
    icon: MapPin,
    iconColor: 'text-cyan-500',
    barColor: 'bg-cyan-500',
    activeGradient: 'bg-gradient-to-b from-cyan-400 to-cyan-600',
    badgeCls: 'bg-cyan-500/12 text-cyan-400 border-cyan-500/30',
  },
  'cultura-sport': {
    icon: Trophy,
    iconColor: 'text-fuchsia-500',
    barColor: 'bg-fuchsia-500',
    activeGradient: 'bg-gradient-to-b from-fuchsia-500 to-fuchsia-600',
    badgeCls: 'bg-fuchsia-500/12 text-fuchsia-400 border-fuchsia-500/30',
  },
  sicurezza: {
    icon: ShieldAlert,
    iconColor: 'text-red-500',
    barColor: 'bg-red-500',
    activeGradient: 'bg-gradient-to-b from-red-500 to-red-600',
    badgeCls: 'bg-red-500/12 text-red-400 border-red-500/30',
  },
  impresa: {
    icon: Briefcase,
    iconColor: 'text-violet-500',
    barColor: 'bg-violet-500',
    activeGradient: 'bg-gradient-to-b from-violet-500 to-violet-600',
    badgeCls: 'bg-violet-500/12 text-violet-400 border-violet-500/30',
  },
  'altri-enti': {
    icon: Globe,
    iconColor: 'text-blue-400',
    barColor: 'bg-blue-500',
    activeGradient: 'bg-gradient-to-b from-blue-400 to-blue-600',
    badgeCls: 'bg-blue-500/12 text-blue-400 border-blue-500/30',
  },
};

const ALL_CATEGORY_TABS: CategoryFilter[] = ['all', ...DAME_CATEGORIES.map((c) => c.id)];

const CATEGORY_MAP = new Map(DAME_CATEGORIES.map((c) => [c.id, c]));

export function DameDirectoryView() {
  const { language, t } = useTranslation();
  const isEn = language === 'en';
  const d = (key: string, params?: Record<string, string | number>) =>
    t(`ui.damePage.${key}`, params);

  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [hideCalls, setHideCalls] = useState(false);
  const [noSpidOnly, setNoSpidOnly] = useState(false);

  const hasActiveFilter = query.trim().length > 0 || category !== 'all' || hideCalls || noSpidOnly;

  const filtered = useMemo(() => {
    const list = filterDameServices({ query, category, hideCalls, noSpidOnly });
    // Su "Tutti i servizi" senza ricerca, porta in cima i servizi più usati
    if (category === 'all' && !query.trim()) {
      return [...list].sort((a, b) => Number(!!b.featured) - Number(!!a.featured));
    }
    return list;
  }, [query, category, hideCalls, noSpidOnly]);

  const categoryCounts = useMemo(() => {
    const base = filterDameServices({ query, category: 'all', hideCalls, noSpidOnly });
    const counts: Record<string, number> = { all: base.length };
    for (const c of DAME_CATEGORIES) counts[c.id] = 0;
    for (const s of base) counts[s.category] = (counts[s.category] ?? 0) + 1;
    return counts;
  }, [query, hideCalls, noSpidOnly]);

  const totalCalls = useMemo(() => DAME_SERVICES.filter((s) => s.kind === 'call').length, []);

  const activeVisual = category === 'all' ? ALL_VISUAL : CATEGORY_VISUALS[category];

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setHideCalls(false);
    setNoSpidOnly(false);
  };

  const renderCategoryTab = (id: CategoryFilter) => {
    const isAll = id === 'all';
    const meta = isAll ? null : CATEGORY_MAP.get(id);
    const visual = isAll ? ALL_VISUAL : CATEGORY_VISUALS[id];
    const Icon = visual.icon;
    const active = category === id;
    const count = categoryCounts[id] ?? 0;
    const label = isAll ? d('allCategories') : isEn ? meta?.labelEn : meta?.labelIt;

    return (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={active}
        onClick={(e) => {
          setCategory(id);
          e.currentTarget.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
        }}
        className={`group relative snap-start shrink-0 lg:shrink flex flex-col items-center justify-center gap-1 px-2.5 lg:px-1.5 py-4 min-w-[92px] lg:min-w-0 transition-all cursor-pointer ${
          active
            ? `${visual.activeGradient} text-white shadow-inner`
            : count === 0
            ? 'text-[var(--ink-3)] opacity-50'
            : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]/25'
        }`}
      >
        <Icon
          className={`w-7 h-7 stroke-[1.7] transition-transform group-hover:scale-105 ${
            active ? 'text-white' : visual.iconColor
          }`}
          aria-hidden
        />
        <span className="text-xs leading-tight text-center whitespace-nowrap lg:whitespace-normal font-bold">
          {label}
        </span>
        <span
          className={`text-[10px] font-mono tabular-nums whitespace-nowrap ${
            active ? 'text-white/90 font-semibold' : 'text-[var(--ink-3)]'
          }`}
        >
          {count} {isEn ? 'Services' : 'Servizi'}
        </span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col">
      <SiteHeader page="dame" subtitle={d('subtitle')} />

      {/* Fascia brand Domandime + titolo principale unificati */}
      <section className="w-full bg-gradient-to-r from-[#06182c] via-[#0a2a4a] to-[#0c3b5e] text-white border-b border-cyan-400/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 sm:py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span
              className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white leading-none select-none shrink-0"
              style={{ fontFamily: "'Titillium Web', 'Segoe UI', var(--font-display), sans-serif" }}
            >
              Doman<span className="text-[#67e8f9] font-semibold">dime</span>
            </span>

            <div className="h-9 w-px bg-white/25 hidden sm:block" aria-hidden />

            <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-white leading-snug">
              {isEn ? 'Serving residents and visitors' : 'Al servizio di residenti e visitatori'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <a
              href="tel:+39041041"
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white/12 hover:bg-white/20 border border-white/25 text-xs font-mono text-white transition-colors"
              title={`${d('ccuLabel')} · ${d('ccuHours')}`}
            >
              <Phone className="w-3.5 h-3.5" aria-hidden />
              <span className="font-bold">041 041</span>
            </a>
            <a
              href="https://dime.comune.venezia.it/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white hover:bg-white/90 text-[#1c2024] text-xs font-bold uppercase tracking-wide shadow-sm transition-colors"
            >
              <span>{d('openDime')}</span>
              <ExternalLink className="w-3.5 h-3.5 text-cyan-600" aria-hidden />
            </a>
          </div>
        </div>
      </section>

      {/* Barra categorie a icone grandi */}
      <section className="w-full bg-[var(--ground)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-0 flex flex-col items-center">
          {/* Desktop (lg+): tutte le 13 categorie visibili insieme in un'unica fila; Mobile/Tablet: scorrevole orizzontalmente */}
          <div
            className="w-full flex items-stretch justify-start gap-0 overflow-x-auto no-scrollbar scroll-smooth snap-x lg:grid lg:grid-cols-[repeat(13,minmax(0,1fr))] lg:overflow-visible"
            role="tablist"
            aria-label={d('categoryAria')}
          >
            {ALL_CATEGORY_TABS.map((id) => renderCategoryTab(id))}
          </div>
        </div>

        {/* Linea colorata continua sotto il tab attivo (firma visiva di DiMe) */}
        <div className={`w-full h-[3px] ${activeVisual.barColor} opacity-80`} />
      </section>

      {/* Fascia ricerca ampia e pulita + griglia risultati */}
      <main className="flex-1 w-full bg-[var(--rule)]/18">
        <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-7 flex flex-col gap-6">
          {/* Search bar centrata con focus glow e icona integrata */}
          <div className="w-full flex flex-col gap-3">
            <div className="relative group max-w-3xl w-full mx-auto">
              <label htmlFor="dame-search" className="sr-only">
                {d('searchLabel')}
              </label>
              <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-cyan-600 text-white flex items-center justify-center shadow-sm shadow-cyan-600/30 group-focus-within:bg-cyan-500 transition-colors">
                <Search className="w-4 h-4 stroke-[2.25]" aria-hidden />
              </div>
              <input
                id="dame-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={d('searchPlaceholder')}
                className="w-full pl-16 pr-12 py-4 rounded-2xl bg-[var(--ground)] border-2 border-cyan-500/55 hover:border-cyan-500/80 focus:border-cyan-500 focus:ring-4 focus:ring-cyan-500/20 focus:outline-none text-base sm:text-[17px] font-medium text-[var(--ink)] placeholder:text-[var(--ink-2)] placeholder:font-medium shadow-lg shadow-cyan-950/10 transition-all"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={d('clearSearch')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]/50 cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden />
                </button>
              )}
            </div>

            <div className="w-full overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="flex items-center lg:justify-center gap-1.5 flex-nowrap w-max min-w-full py-0.5">
                <span className="text-[11px] font-mono text-[var(--ink-3)] mr-0.5 shrink-0 whitespace-nowrap">
                  {d('tryLabel')}:
                </span>
                {DAME_QUICK_CHIPS.map((chip) => {
                  const label = isEn ? chip.queryEn : chip.queryIt;
                  return (
                    <button
                      key={chip.queryIt}
                      type="button"
                      onClick={() => {
                        setQuery(label);
                        setCategory('all');
                      }}
                      className="px-2.5 py-1 rounded-full text-[11px] font-mono bg-[var(--ground)]/90 hover:bg-cyan-500/15 text-[var(--ink-2)] hover:text-cyan-400 border border-[var(--rule)] hover:border-cyan-500/40 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Barra conteggio + 2 toggle rapidi */}
          <div className="flex items-center justify-between gap-3 flex-wrap pt-1">
            <div className="flex items-center gap-2 text-xs font-mono text-[var(--ink-2)]">
              <span>{d('resultsCount', { shown: filtered.length, total: DAME_SERVICES.length })}</span>
              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-cyan-400 hover:underline font-semibold cursor-pointer"
                >
                  {d('resetFilters')}
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                role="switch"
                aria-checked={hideCalls}
                onClick={() => setHideCalls((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                  hideCalls
                    ? 'bg-cyan-500/15 text-cyan-400 border-cyan-500/45 font-semibold'
                    : 'bg-[var(--ground)] text-[var(--ink-2)] hover:text-[var(--ink)] border-[var(--rule)]'
                }`}
              >
                <Tag className="w-3.5 h-3.5" aria-hidden />
                <span>{d('hideCalls', { n: totalCalls })}</span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={noSpidOnly}
                onClick={() => setNoSpidOnly((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                  noSpidOnly
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 font-semibold'
                    : 'bg-[var(--ground)] text-[var(--ink-2)] hover:text-[var(--ink)] border-[var(--rule)]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" aria-hidden />
                <span>{d('noSpidOnly')}</span>
              </button>
            </div>
          </div>

          {/* Griglia unica pulita di card */}
          {filtered.length > 0 ? (
            <section aria-label={d('listAria')} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {filtered.map((svc) => (
                <DameServiceCard key={svc.id} service={svc} isEn={isEn} d={d} />
              ))}
            </section>
          ) : (
            <section className="p-10 rounded-2xl bg-[var(--ground)] border border-[var(--rule)] text-center flex flex-col items-center gap-3">
              <p className="text-base font-semibold text-[var(--ink)]">{d('emptyTitle')}</p>
              <p className="text-xs text-[var(--ink-2)] max-w-md">{d('emptyDesc')}</p>
              <div className="flex items-center gap-2.5 flex-wrap justify-center mt-1">
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-mono font-semibold cursor-pointer transition-colors"
                >
                  {d('resetFilters')}
                </button>
                <a
                  href="tel:+39041041"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[var(--rule)]/45 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] text-xs font-mono"
                >
                  <Phone className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
                  <span>{d('callCcu')}</span>
                </a>
              </div>
            </section>
          )}

          {/* Domande frequenti */}
          <section className="p-4 sm:p-5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex flex-col gap-2.5">
            <h2 className="text-sm font-bold text-[var(--ink)]">
              {isEn ? 'Frequently asked questions about Domandime' : 'Domande frequenti sui servizi di Venezia (Domandime)'}
            </h2>
            <div className="divide-y divide-[var(--rule)]">
              {getDameFaqs(isEn ? 'en' : 'it').map((item) => (
                <details key={item.q} className="group py-2 first:pt-0 last:pb-0">
                  <summary className="cursor-pointer list-none flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold text-[var(--ink)] hover:text-cyan-400 transition-colors">
                    <span>{item.q}</span>
                    <span className="text-[var(--ink-3)] font-mono text-xs shrink-0 group-open:rotate-45 transition-transform">+</span>
                  </summary>
                  <p className="mt-1.5 text-xs text-[var(--ink-2)] leading-relaxed pr-4">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </section>

          {/* Nota trasparenza */}
          <section className="p-4 rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-xs text-[var(--ink-2)] leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p>{d('disclaimer')}</p>
            <a
              href="https://dime.comune.venezia.it/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[var(--rule)]/35 hover:bg-[var(--rule)]/60 text-[var(--ink)] font-mono shrink-0 transition-colors"
            >
              <span>dime.comune.venezia.it</span>
              <ExternalLink className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
            </a>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

function DameServiceCard({
  service,
  isEn,
  d,
}: {
  service: DameService;
  isEn: boolean;
  d: (key: string, params?: Record<string, string | number>) => string;
}) {
  const catMeta = CATEGORY_MAP.get(service.category);
  const visual = CATEGORY_VISUALS[service.category];
  const Icon = visual.icon;
  const title = isEn ? service.titleEn : service.titleIt;
  const summary = isEn ? service.summaryEn : service.summaryIt;
  const isDime = service.url.startsWith('https://dime.comune.venezia.it/');

  return (
    <article className="group relative overflow-hidden rounded-xl bg-[var(--ground)] border border-[var(--rule)] hover:border-cyan-500/45 shadow-sm hover:shadow-md hover:shadow-cyan-500/5 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between">
      <div className="p-3.5 pb-2.5 flex flex-col gap-2 flex-1">
        {/* Intestazione compatta: icona categoria + ente + badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div
              className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${visual.badgeCls}`}
            >
              <Icon className="w-3.5 h-3.5 stroke-[2]" aria-hidden />
            </div>
            <div className="flex flex-col min-w-0 leading-tight">
              <span className="text-[10.5px] font-mono font-semibold text-[var(--ink-2)] truncate">
                {isEn ? catMeta?.labelEn : catMeta?.labelIt}
              </span>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-mono text-[var(--ink-3)] truncate">
                <Building2 className="w-2.5 h-2.5 shrink-0 opacity-75" aria-hidden />
                <span className="truncate">{service.provider}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
            {service.featured && (
              <span
                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9.5px] font-mono bg-cyan-500/12 text-cyan-400 border border-cyan-500/30 font-semibold"
                title={isEn ? 'Most used service' : 'Servizio più cercato'}
              >
                <Star className="w-2.5 h-2.5 fill-current" aria-hidden />
                <span>Top</span>
              </span>
            )}
            {service.kind === 'call' && (
              <span className="px-1.5 py-0.5 rounded-full text-[9.5px] font-mono bg-amber-500/12 text-amber-400 border border-amber-500/30">
                {d('badgeCall')}
              </span>
            )}
          </div>
        </div>

        {/* Titolo, badge SPID/telefono e descrizione compatta */}
        <div className="flex flex-col gap-1">
          <h3 className="text-sm font-bold text-[var(--ink)] group-hover:text-cyan-300 [[data-theme=carta]_&]:group-hover:text-[#0369a1] transition-colors leading-snug">
            {title}
          </h3>
          {(service.spid || service.phone) && (
            <div className="flex items-center gap-1.5 flex-wrap text-[9.5px] font-mono">
              {service.spid && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-[var(--rule)]/25 text-[var(--ink-2)] border-[var(--rule)]">
                  <KeyRound className="w-2.5 h-2.5" aria-hidden />
                  <span>{d('badgeSpid')}</span>
                </span>
              )}
              {service.phone && (
                <a
                  href={`tel:${service.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border bg-[var(--rule)]/25 border-[var(--rule)] text-[var(--ink-2)] hover:text-cyan-400 hover:border-cyan-500/40 transition-colors"
                >
                  <Phone className="w-2.5 h-2.5 text-cyan-400" aria-hidden />
                  <span>{service.phone}</span>
                </a>
              )}
            </div>
          )}
          <p className="text-[11.5px] text-[var(--ink-2)] leading-snug line-clamp-2">
            {summary}
          </p>
        </div>
      </div>

      {/* Footer cliccabile compatto */}
      <div className="border-t border-[var(--rule)]/70 flex items-stretch divide-x divide-[var(--rule)]/70">
        <a
          href={service.url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 px-3.5 py-2 bg-[var(--rule)]/15 hover:bg-cyan-600 text-[var(--ink)] hover:text-white text-[11.5px] font-mono font-semibold inline-flex items-center justify-between gap-2 transition-colors"
        >
          <span>{isDime ? d('openDime') : d('openPortal')}</span>
          <ExternalLink className="w-3 h-3 shrink-0 opacity-80" aria-hidden />
        </a>

        {service.vodHref && (
          <Link
            href={service.vodHref}
            className="px-3 py-2 bg-[var(--rule)]/15 hover:bg-cyan-500/20 text-[var(--ink-2)] hover:text-cyan-400 text-[11px] font-mono font-semibold inline-flex items-center gap-1 transition-colors shrink-0"
            title={isEn ? service.vodLabelEn : service.vodLabelIt}
          >
            <span>VOD</span>
            <ArrowUpRight className="w-3 h-3" aria-hidden />
          </Link>
        )}
      </div>

      {/* Barra colore categoria sul bordo inferiore (firma visiva pulita) */}
      <div className={`h-[3px] w-full ${visual.barColor} opacity-65 group-hover:opacity-100 transition-opacity`} aria-hidden />
    </article>
  );
}
