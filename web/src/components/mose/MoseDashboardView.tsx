'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, HelpCircle, RefreshCw, Waves } from 'lucide-react';
import type { TideResponse } from '@/lib/contracts/tide';
import { TideForecastChart } from '@/components/TideForecastChart';
import { MoseOperationsPanel } from '@/components/mose/MoseOperationsWidgets';
import { SectionHeader } from '@/components/metrics/metricsUi';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { useTranslation } from '@/lib/i18n';
import { getMoseFaq } from '@/lib/moseFaq';

interface MoseDashboardViewProps {
  initialTideData: TideResponse['data'] | null;
}

export const MoseDashboardView: React.FC<MoseDashboardViewProps> = ({ initialTideData }) => {
  const { t, language } = useTranslation();
  const lang = language === 'en' ? 'en' : 'it';
  const [tideData, setTideData] = useState<TideResponse['data'] | null>(initialTideData);
  const [loading, setLoading] = useState(!initialTideData);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/tide', { cache: 'no-store' });
      const json = (await res.json().catch(() => null)) as TideResponse | null;
      if (json?.data) setTideData(json.data);
    } catch {
      // fallback silenzioso
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialTideData) return;
    let cancelled = false;
    fetch('/api/tide', { cache: 'no-store' })
      .then((r) => r.json().catch(() => null) as Promise<TideResponse | null>)
      .then((json) => {
        if (!cancelled && json?.data) setTideData(json.data);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialTideData]);

  const refCm = tideData?.reference?.levelCm ?? null;
  const faqItems = useMemo(() => getMoseFaq(lang, tideData?.moseOperations ?? null), [lang, tideData]);

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col justify-between selection:bg-cyan-500/30">
      <SiteHeader
        page="mose"
        subtitle={t('ui.moseDashboard.brandSubtitle')}
        actions={
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono bg-[var(--rule)]/60 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer disabled:opacity-50"
            title={t('ui.metricsPage.refreshTitle')}
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${loading ? 'motion-safe:animate-spin' : ''}`} />
            <span className="hidden sm:inline">{t('ui.metricsPage.refresh')}</span>
          </button>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {/* Intestazione */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--rule)] pb-6">
          <div>
            <span className="inline-block text-[10px] uppercase font-mono tracking-wider text-blue-400 font-bold px-2 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/30 mb-1.5">
              {t('ui.moseDashboard.kicker')}
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">
              {t('ui.moseDashboard.title')}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1 max-w-3xl leading-relaxed">
              {t('ui.moseDashboard.intro')}
            </p>
          </div>

          <Link
            href="/map?layers=mose,passerelle,correnti_laguna"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 transition-colors shrink-0 self-start md:self-end"
          >
            <span>{t('ui.moseDashboard.openOnMap')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Widget condivisi MOSE (4 schiere live in cima, animazione paratoia, grafico chiusure, costi/ROI, registro) */}
        <MoseOperationsPanel tideData={tideData} />

        {/* Previsione marea CPSM (riusando TideForecastChart) */}
        {tideData?.forecast && tideData.forecast.extremes.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionHeader
              icon={Waves}
              iconCls="text-blue-400"
              title={t('ui.mose.previsioneEstremaliCpsm')}
              aside={`CPSM · ${tideData.forecast.issuedAt}`}
            />
            <div className="rounded-2xl overflow-hidden bg-[var(--rule)]/20 border border-blue-500/25 p-3 sm:p-4">
              <TideForecastChart forecast={tideData.forecast} liveTideLevel={refCm} />
            </div>
          </section>
        )}

        {/* Domande frequenti (allineate al JSON-LD FAQPage) */}
        <section aria-labelledby="mose-faq-heading" className="flex flex-col gap-3 pt-2">
          <div className="flex items-center gap-2 border-b border-[var(--rule)] pb-2">
            <HelpCircle className="w-4 h-4 text-cyan-400" />
            <h2 id="mose-faq-heading" className="text-lg font-bold text-[var(--ink)]">
              {t('ui.moseDashboard.faqTitle')}
            </h2>
          </div>
          <div className="flex flex-col gap-2">
            {faqItems.map((item) => (
              <details
                key={item.question}
                className="group rounded-xl border border-[var(--rule)] bg-[var(--rule)]/20 px-4 py-3"
              >
                <summary className="cursor-pointer list-none font-semibold text-sm text-[var(--ink)] flex items-center justify-between gap-2">
                  <span>{item.question}</span>
                  <span className="text-xs font-mono text-cyan-400 shrink-0 group-open:rotate-45 transition-transform">+</span>
                </summary>
                <p className="mt-2 text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
};
