'use client';

import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, Landmark, PlusCircle, Ship, Sparkles, Users } from 'lucide-react';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { useTranslation } from '@/lib/i18n';
import {
  VENICE_OPEN_DATA_ECOSYSTEM,
  type EcosystemCategory,
} from '@/lib/ecosystem';
import { SOURCE_CODE_URL } from '@/lib/site';

type FilterKey = 'all' | EcosystemCategory;

const CATEGORY_STYLE: Record<EcosystemCategory, { badge: string; icon: React.ReactNode }> = {
  mobility: {
    badge: 'bg-cyan-500/12 text-cyan-300 border-cyan-500/30',
    icon: <Ship className="w-3.5 h-3.5" aria-hidden />,
  },
  finance: {
    badge: 'bg-amber-500/12 text-amber-300 border-amber-500/30',
    icon: <Landmark className="w-3.5 h-3.5" aria-hidden />,
  },
  civic: {
    badge: 'bg-emerald-500/12 text-emerald-300 border-emerald-500/30',
    icon: <Users className="w-3.5 h-3.5" aria-hidden />,
  },
};

export default function EcosystemPage() {
  const { language, t } = useTranslation();
  const isEn = language === 'en';
  const e = (key: string, params?: Record<string, string | number>) =>
    t(`ui.ecosystemPage.${key}`, params);

  const [filter, setFilter] = useState<FilterKey>('all');

  const counts = useMemo(() => {
    const mobility = VENICE_OPEN_DATA_ECOSYSTEM.filter((p) => p.category === 'mobility').length;
    const finance = VENICE_OPEN_DATA_ECOSYSTEM.filter((p) => p.category === 'finance').length;
    const civic = VENICE_OPEN_DATA_ECOSYSTEM.filter((p) => p.category === 'civic').length;
    return { all: VENICE_OPEN_DATA_ECOSYSTEM.length, mobility, finance, civic };
  }, []);

  const projects = useMemo(
    () =>
      filter === 'all'
        ? VENICE_OPEN_DATA_ECOSYSTEM
        : VENICE_OPEN_DATA_ECOSYSTEM.filter((p) => p.category === filter),
    [filter],
  );

  const tabs: { key: FilterKey; label: string; count: number }[] = [
    { key: 'all', label: e('filterAll'), count: counts.all },
    { key: 'mobility', label: e('filterMobility'), count: counts.mobility },
    { key: 'finance', label: e('filterFinance'), count: counts.finance },
    { key: 'civic', label: e('filterCivic'), count: counts.civic },
  ];

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col">
      <SiteHeader page="ecosystem" subtitle={e('subtitle')} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 flex flex-col gap-8">
        <section className="flex flex-col gap-3 max-w-3xl">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/10 text-cyan-400 text-xs font-mono font-bold w-max border border-cyan-500/30">
            <Compass className="w-3.5 h-3.5" aria-hidden />
            <span>{e('eyebrow')}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink)]">
            {e('title')}
          </h1>
          <p className="text-sm text-[var(--ink-2)] leading-relaxed">
            {e('intro', { n: VENICE_OPEN_DATA_ECOSYSTEM.length })}
          </p>
        </section>

        {/* Filtri categoria */}
        <div className="flex items-center gap-2 flex-wrap" role="tablist" aria-label={e('filterAria')}>
          {tabs.map((tab) => {
            const active = filter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono border transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40 font-semibold'
                    : 'bg-[var(--rule)]/40 text-[var(--ink-2)] hover:text-[var(--ink)] border-[var(--rule)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[10px] opacity-75 tabular-nums">{tab.count}</span>
              </button>
            );
          })}
        </div>

        {/* Griglia progetti */}
        <section aria-label={e('listAria')} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((project) => {
            const cat = CATEGORY_STYLE[project.category];
            const desc = isEn ? project.descriptionEn : project.descriptionIt;
            const focus = isEn ? project.focusEn : project.focusIt;

            return (
              <article
                key={project.id}
                className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] hover:border-cyan-500/35 transition-colors flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono border ${cat.badge}`}
                  >
                    {cat.icon}
                    <span>{focus}</span>
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-bold text-[var(--ink)] tracking-tight">
                    {project.name}
                  </h2>
                  {project.organization && (
                    <p className="text-xs font-mono text-[var(--ink-3)] mt-0.5">
                      {project.organization}
                    </p>
                  )}
                </div>

                <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed flex-1">
                  {desc}
                </p>

                <div className="pt-2 border-t border-[var(--rule)]/60 flex flex-wrap items-center gap-3">
                  <a
                    href={project.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={`${e('visitSite')}: ${project.name}`}
                    className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-cyan-400 hover:underline"
                  >
                    <span>{e('visitSite')}</span>
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden />
                  </a>

                  {project.extraLinks?.map((link) => (
                    <a
                      key={link.url}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${project.name} – ${isEn ? link.labelEn : link.labelIt}`}
                      className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--ink-2)] hover:text-cyan-400 transition-colors"
                    >
                      <span>{isEn ? link.labelEn : link.labelIt}</span>
                      <ExternalLink className="w-3 h-3" aria-hidden />
                    </a>
                  ))}
                </div>
              </article>
            );
          })}
        </section>

        {/* Invito a segnalare altri progetti */}
        <section className="p-5 sm:p-6 rounded-2xl bg-cyan-500/8 border border-cyan-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1 max-w-2xl">
            <h2 className="text-sm sm:text-base font-bold text-[var(--ink)] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />
              <span>{e('suggestTitle')}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
              {e('suggestBody')}
            </p>
          </div>
          <a
            href={`${SOURCE_CODE_URL}/issues/new?title=Nuovo%20progetto%20ecosistema%20open%20data%20Venezia`}
            target="_blank"
            rel="noopener noreferrer"
            title={e('suggestCta')}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-mono font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 transition-colors shrink-0"
          >
            <PlusCircle className="w-4 h-4" aria-hidden />
            <span>{e('suggestCta')}</span>
          </a>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
