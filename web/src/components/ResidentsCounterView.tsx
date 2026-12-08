'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  Code2,
  ExternalLink,
  Globe,
  Info,
  LineChart,
  Map as MapIcon,
  Moon,
  Sun,
  TrendingDown,
  X,
} from 'lucide-react';
import { ResidentsDotMap } from './ResidentsDotMap';
import { DemographicMovementSection } from './DemographicMovementSection';
import { LedDotMatrixDisplay } from './LedDotMatrixDisplay';
import { usePreference, writePreference } from '@/lib/localPreference';
import { useTranslation } from '@/lib/i18n';
import {
  ANPR_FALLBACK_PAYLOAD,
  formatIsoDateShort,
  formatYearMonth,
  type AnprMonthlyPoint,
  type AnprResidentsPayload,
} from '@/lib/anprResidents';
import { getResidentsFaq } from '@/lib/residentsFaq';
import { SOURCE_CODE_URL } from '@/lib/site';
import {
  RESIDENTS_HISTORY,
  averageAnnualChange,
  colorForSestiere,
  filterHistoryByRange,
  withLatestMonthlyPoint,
  type HistoryRange,
  type ResidentsMapScope,
  type ResidentsSestiereSeries,
  type ResidentsYearPoint,
} from '@/lib/residentsHistory';

const DATA = RESIDENTS_HISTORY;
const AVG_10Y = averageAnnualChange(DATA.history, 10);
const HERO_COUNTER_DURATION_MS = 1400;

function formatIsoDateTimeRome(iso: string, locale: string, compact = false): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'Europe/Rome',
    day: '2-digit',
    month: '2-digit',
    ...(compact ? {} : { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

interface AnimatedCounterProps {
  value: number;
  locale: string;
  prefix?: string;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = React.memo(({ value, locale, prefix = '' }) => {
  const displayRef = useRef<HTMLSpanElement | null>(null);
  const completedRef = useRef(false);
  const valueRef = useRef(value);
  const localeRef = useRef(locale);
  const prefixRef = useRef(prefix);

  useEffect(() => {
    valueRef.current = value;
    localeRef.current = locale;
    prefixRef.current = prefix;
    if (completedRef.current && displayRef.current) {
      displayRef.current.textContent = `${prefix}${value.toLocaleString(locale)}`;
    }
  }, [value, locale, prefix]);

  useEffect(() => {
    const el = displayRef.current;
    if (!el || completedRef.current) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      completedRef.current = true;
      el.textContent = `${prefixRef.current}${valueRef.current.toLocaleString(localeRef.current)}`;
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;
    el.textContent = `${prefixRef.current}${(0).toLocaleString(localeRef.current)}`;

    const step = (now: number) => {
      if (startTime === null) startTime = now;
      const progress = Math.min(1, (now - startTime) / HERO_COUNTER_DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 4);
      const target = valueRef.current;
      const current = progress >= 1 ? target : Math.round(target * eased);
      el.textContent = `${prefixRef.current}${current.toLocaleString(localeRef.current)}`;
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      } else {
        completedRef.current = true;
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const finalFormatted = `${prefix}${value.toLocaleString(locale)}`;

  return (
    <div
      data-testid="residents-hero-number"
      className="font-bold tracking-tight text-[var(--ink)] tabular-nums leading-[0.94] text-[clamp(4.25rem,21vw,12.5rem)]"
    >
      <span className="sr-only">{finalFormatted}</span>
      <span ref={displayRef} aria-hidden="true">
        {finalFormatted}
      </span>
    </div>
  );
});
AnimatedCounter.displayName = 'AnimatedCounter';

function signedInt(n: number, locale: string): string {
  const abs = Math.abs(n).toLocaleString(locale);
  if (n > 0) return `+${abs}`;
  if (n < 0) return `−${abs}`;
  return '0';
}

function signedPct(n: number, locale: string, maxDecimals = 1): string {
  const abs = Math.abs(n).toLocaleString(locale, { maximumFractionDigits: maxDecimals });
  if (n > 0) return `+${abs}`;
  if (n < 0) return `−${abs}`;
  return '0';
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => { };
  const observer = new MutationObserver(onStoreChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function getClientTheme(): 'notte' | 'carta' {
  return document.documentElement.dataset.theme === 'carta' ? 'carta' : 'notte';
}

function getServerTheme(): 'notte' | 'carta' {
  return 'notte';
}

interface ResidentsCounterViewProps {
  initialAnpr?: AnprResidentsPayload;
}

export const ResidentsCounterView: React.FC<ResidentsCounterViewProps> = ({ initialAnpr }) => {
  const { t, language, toggleLanguage } = useTranslation();
  const locale = language === 'it' ? 'it-IT' : 'en-GB';
  const r = (key: string, params?: Record<string, string | number>) => t(`ui.residentsPage.${key}`, params);

  const theme = useSyncExternalStore(subscribeTheme, getClientTheme, getServerTheme);
  const [range, setRange] = useState<HistoryRange>('all');
  const [compareZones, setCompareZones] = useState(false);
  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState<number | null>(null);
  const [selectedSestiereId, setSelectedSestiereId] = useState<string | null>(null);
  const [selectedLocalityIdx, setSelectedLocalityIdx] = useState<number>(DATA.localityYears.length - 1);
  const [anpr, setAnpr] = useState<AnprResidentsPayload>(initialAnpr ?? ANPR_FALLBACK_PAYLOAD);
  const extendedHistory = useMemo(
    () => withLatestMonthlyPoint(DATA.history, anpr.latestMonthly),
    [anpr.latestMonthly],
  );
  const [mapHistoryIdx, setMapHistoryIdx] = useState<number>(() =>
    withLatestMonthlyPoint(DATA.history, (initialAnpr ?? ANPR_FALLBACK_PAYLOAD).latestMonthly).length - 1,
  );
  const [mapScope, setMapScope] = useState<ResidentsMapScope>('centre');
  const [sestieriViewMode, setSestieriViewMode] = useState<'lines' | 'map'>('map');
  const [formulaOpen, setFormulaOpen] = useState(false);
  const counterStylePref = usePreference('vod_residents_counter_style');
  const counterStyle: 'classic' | 'led' = counterStylePref === 'led' ? 'led' : 'classic';
  const setCounterStyle = (next: 'classic' | 'led') => writePreference('vod_residents_counter_style', next);

  useEffect(() => {
    if (!formulaOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFormulaOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [formulaOpen]);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/api/anpr-residenti', { signal: ctrl.signal })
      .then((res) => (res.ok ? (res.json() as Promise<AnprResidentsPayload>) : null))
      .then((payload) => {
        if (payload?.venice?.residents) setAnpr(payload);
      })
      .catch(() => {
        // mantiene lo snapshot locale se l'endpoint non risponde
      });
    return () => ctrl.abort();
  }, []);

  const toggleTheme = () => {
    const next = theme === 'carta' ? 'notte' : 'carta';
    document.documentElement.dataset.theme = next;
    document.documentElement.style.colorScheme = next === 'carta' ? 'light' : 'dark';
    try {
      localStorage.setItem('vod_theme_preference', next);
    } catch {
      // ignora se localStorage non è disponibile
    }
  };

  const filteredHistory = useMemo(() => filterHistoryByRange(extendedHistory, range), [extendedHistory, range]);
  const latestMapPoint = extendedHistory[extendedHistory.length - 1] ?? DATA.latest;
  const latestMapYear = latestMapPoint.year;

  const activeHistoryIdx =
    selectedHistoryIdx !== null && selectedHistoryIdx >= 0 && selectedHistoryIdx < filteredHistory.length
      ? selectedHistoryIdx
      : filteredHistory.length - 1;
  const activePoint: ResidentsYearPoint = filteredHistory[activeHistoryIdx] ?? latestMapPoint;

  const safeMapIdx = Math.min(mapHistoryIdx, Math.max(0, extendedHistory.length - 1));
  const activeMapPoint = extendedHistory[safeMapIdx] ?? latestMapPoint;
  const activeMapYear = activeMapPoint.year;
  const syncedLocalityIdx = useMemo(() => {
    if (sestieriViewMode === 'lines') return selectedLocalityIdx;
    const found = DATA.localityYears.indexOf(activeMapYear);
    if (found >= 0) return found;
    // Se la mappa e sull'anno parziale 2026 mostra i dati 2025 nelle chip/tabella; prima del 2001 mostra il 2001
    return activeMapYear > DATA.localityYears[DATA.localityYears.length - 1]
      ? DATA.localityYears.length - 1
      : 0;
  }, [sestieriViewMode, selectedLocalityIdx, activeMapYear]);

  const activeLocalityYear = DATA.localityYears[syncedLocalityIdx] ?? DATA.referenceYear;
  const activeAreas: ResidentsSestiereSeries[] = mapScope === 'centre' ? DATA.sestieri : DATA.estuaryIslands;
  const maxAreaLatest = activeAreas[0]?.latest || 1;
  const isMapWithoutLocality = sestieriViewMode === 'map' && !DATA.localityYears.includes(activeMapYear);

  const formatPointYearLabel = (pt: ResidentsYearPoint) =>
    pt.partial && pt.partialEndDate
      ? r('partialYearTag', { year: pt.year, date: formatIsoDateShort(pt.partialEndDate, locale) })
      : r('selectedYearLabel', { year: pt.year });

  const formatShortEndYear = (pt: ResidentsYearPoint) =>
    pt.partial && pt.partialMonth
      ? formatYearMonth(pt.year, pt.partialMonth, locale)
      : String(pt.year);

  const formatInt = (n: number) => n.toLocaleString(locale);

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] select-text flex flex-col">
      {/* Barra superiore minima */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2 max-w-7xl mx-auto">
        <nav aria-label="Navigazione" className="flex items-center gap-2 flex-wrap">
          <Link
            href="/map"
            title={r('backToMap')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--surface)] border border-[var(--rule)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[var(--c-vaporetto)]" />
            <span>{r('backToMap')}</span>
          </Link>
          <Link
            href="/metrics"
            title={r('openMetrics')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--surface)] border border-[var(--rule)] transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[var(--c-vaporetto)]" />
            <span>{r('openMetrics')}</span>
          </Link>
          <Link
            href="/residenti/widget"
            title={r('openWidget')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-amber-300 hover:text-amber-200 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/35 transition-colors"
          >
            <Code2 className="w-3.5 h-3.5" aria-hidden />
            <span>{r('openWidget')}</span>
          </Link>
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={r('switchTheme')}
            title={r('switchTheme')}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--surface)] hover:bg-[var(--rule)] text-[var(--ink-2)] hover:text-[var(--ink)] border border-[var(--rule)] transition-colors cursor-pointer"
          >
            {theme === 'carta' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={toggleLanguage}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-mono font-semibold bg-[var(--surface)] hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] transition-colors cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-[var(--c-vaporetto)]" />
            <span>{language.toUpperCase()}</span>
          </button>
        </div>
      </header>

      {/* Primo schermo: contatore a tutto schermo, ottimizzato mobile-first */}
      <section
        aria-label={r('heroLabel')}
        className="min-h-[calc(100svh-64px)] flex flex-col items-center justify-between px-4 sm:px-6 py-6 sm:py-12 max-w-7xl w-full mx-auto text-center"
      >
        <div className="flex-1 flex flex-col items-center justify-center w-full py-4 sm:py-8">
          <div
            role="group"
            aria-label={r('counterStyleLabel')}
            className="mb-3 sm:mb-5 inline-flex items-center rounded-full p-0.5 bg-[var(--surface)] border border-[var(--rule)] text-[10px] sm:text-[11px] font-mono"
          >
            <button
              type="button"
              aria-pressed={counterStyle === 'classic'}
              onClick={() => setCounterStyle('classic')}
              className={`px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                counterStyle === 'classic'
                  ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] font-semibold'
                  : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              {r('counterStyleClassic')}
            </button>
            <button
              type="button"
              aria-pressed={counterStyle === 'led'}
              onClick={() => setCounterStyle('led')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full transition-colors cursor-pointer ${
                counterStyle === 'led'
                  ? 'bg-red-500/20 text-red-400 font-semibold'
                  : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 shadow-[0_0_6px_rgba(239,68,68,0.9)]" aria-hidden />
              <span>{r('counterStyleLed')}</span>
            </button>
          </div>

          {counterStyle === 'led' ? (
            <LedDotMatrixDisplay
              value={`~${formatInt(anpr.estimate.estimatedResidents)}`}
              variant="hero"
            />
          ) : (
            <AnimatedCounter value={anpr.estimate.estimatedResidents} locale={locale} prefix="~" />
          )}

          <h1 className="mt-3 sm:mt-5 text-[1.375rem] leading-snug sm:text-2xl font-semibold text-[var(--ink)] tracking-tight">
            {r('heroLabel')}
          </h1>

          <button
            type="button"
            onClick={() => setFormulaOpen(true)}
            aria-haspopup="dialog"
            aria-expanded={formulaOpen}
            title={r('formulaToggle')}
            className={`mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] sm:text-xs font-mono tracking-[0.04em] whitespace-nowrap border transition-colors cursor-pointer ${theme === 'carta'
              ? 'bg-amber-600/12 hover:bg-amber-600/20 text-amber-900 border-amber-700/35 hover:border-amber-700/55'
              : 'bg-amber-500/12 hover:bg-amber-500/20 text-amber-300 border-amber-500/35 hover:border-amber-500/55'
              }`}
          >
            <span>{r('anprEstimateBadge')}</span>
            <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          </button>

          <p className="mt-2 text-[11px] sm:text-sm font-mono text-[var(--ink-3)] tabular-nums">
            {r('anprEstimateRange', {
              date: formatIsoDateShort(anpr.date, locale),
              low: formatInt(anpr.estimate.rangeLow),
              high: formatInt(anpr.estimate.rangeHigh),
              margin: formatInt(anpr.estimate.uncertaintyMargin),
            })}
          </p>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] sm:text-xs font-mono text-[var(--ink-3)]/85 tabular-nums">
            <span>
              {r('officialDataAsOf', {
                date: formatIsoDateShort(anpr.estimate.anchorDate, locale),
              })}
            </span>
            <span aria-hidden="true" className="hidden sm:inline opacity-40">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${anpr.meta.live ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                aria-hidden="true"
              />
              <time dateTime={anpr.meta.retrievedAt}>
                {r('anprCheckLabel', {
                  checkedAt: formatIsoDateTimeRome(anpr.meta.retrievedAt, locale, true),
                })}
              </time>
            </span>
            <span aria-hidden="true" className="hidden sm:inline opacity-40">·</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${anpr.meta.monthlyLive ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                aria-hidden="true"
              />
              <time dateTime={anpr.meta.monthlyCheckedAt}>
                {r('odsCheckLabel', {
                  checkedAt: formatIsoDateTimeRome(anpr.meta.monthlyCheckedAt, locale, true),
                })}
              </time>
            </span>
          </div>

          {/* Indicatori sintetici sotto il numero */}
          <div className="mt-5 sm:mt-8 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2.5 max-w-3xl">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-mono border ${theme === 'carta'
                ? 'bg-rose-600/10 text-rose-800 border-rose-600/30'
                : 'bg-rose-500/12 text-rose-400 border-rose-500/30'
                }`}
            >
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
              {r('anprEstimateDelta', {
                delta: signedInt(anpr.estimate.deltaVsAnchor, locale),
                official: formatInt(anpr.estimate.anchorHistoricCentre),
                anchorDate: formatIsoDateShort(anpr.estimate.anchorDate, locale),
              })}
            </span>

            <span className="inline-flex items-center px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-mono bg-[var(--surface)] text-[var(--ink-2)] border border-[var(--rule)]">
              {r('deltaPeak', {
                pct: signedPct(
                  ((anpr.estimate.estimatedResidents - DATA.peak.historicCentre) / DATA.peak.historicCentre) * 100,
                  locale,
                  1,
                ),
                peakYear: DATA.peak.year,
                peak: formatInt(DATA.peak.historicCentre),
              })}
            </span>

            {AVG_10Y !== null && (
              <span className="inline-flex items-center px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-mono bg-[var(--surface)] text-[var(--ink-2)] border border-[var(--rule)]">
                {r('avgTenYears', { delta: signedInt(AVG_10Y, locale) })}
              </span>
            )}

            <span className="inline-flex items-center px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-full text-[11px] sm:text-sm font-mono bg-[var(--surface)] text-[var(--ink-3)] border border-[var(--rule)]">
              {r('anprEstimateShare', {
                pct: anpr.estimate.projectedSharePct.toLocaleString(locale, { maximumFractionDigits: 2 }),
                total: formatInt(anpr.venice.residents),
              })}
            </span>
          </div>
        </div>

        {/* Invito allo scroll verso i grafici */}
        <a
          href="#storico"
          className="inline-flex flex-col items-center gap-1 text-xs font-mono text-[var(--ink-3)] hover:text-[var(--ink)] transition-colors pt-2 pb-1"
        >
          <span>{r('scrollHint', { year: DATA.referenceYear })}</span>
          <ChevronDown className="w-4 h-4 animate-bounce" />
        </a>
      </section>

      {/* Modale formula di stima */}
      {formulaOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="formula-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
          onClick={() => setFormulaOpen(false)}
        >
          <div
            className="w-full max-w-xl rounded-2xl bg-[var(--surface)] border border-[var(--rule)] shadow-2xl p-5 sm:p-6 text-left flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Info className={`w-4 h-4 shrink-0 ${theme === 'carta' ? 'text-amber-700' : 'text-amber-400'}`} />
                <h2 id="formula-modal-title" className="text-base sm:text-lg font-bold text-[var(--ink)] tracking-tight">
                  {r('formulaToggle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFormulaOpen(false)}
                aria-label="Chiudi"
                className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[var(--ground)] hover:bg-[var(--rule)] text-[var(--ink-2)] hover:text-[var(--ink)] border border-[var(--rule)] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-[var(--ground)] border border-[var(--rule)] font-mono text-[11px] sm:text-xs text-[var(--ink)] overflow-x-auto leading-relaxed">
              <div>{r('formulaSymbolic', { anchorDate: formatIsoDateShort(anpr.estimate.anchorDate, locale) })}</div>
              <div className={`mt-1.5 tabular-nums font-semibold ${theme === 'carta' ? 'text-amber-800' : 'text-amber-300'}`}>
                {`= (${formatInt(anpr.venice.residents)} ${anpr.estimate.anprStatisticalOffset >= 0 ? '−' : '+'} ${formatInt(Math.abs(anpr.estimate.anprStatisticalOffset))}) × (${anpr.estimate.anchorSharePct.toLocaleString(locale, { maximumFractionDigits: 2 })}% ${signedPct(anpr.estimate.shareDriftPpPerYear, locale, 2)}% × ${anpr.estimate.elapsedYears.toLocaleString(locale, { maximumFractionDigits: 2 })}) = ${formatInt(anpr.estimate.adjustedMunicipalityTotal)} × ${anpr.estimate.projectedSharePct.toLocaleString(locale, { maximumFractionDigits: 2 })}% ≈ ${formatInt(anpr.estimate.estimatedResidents)}`}
              </div>
            </div>

            <ul className="flex flex-col gap-2 text-xs text-[var(--ink-2)] leading-relaxed list-disc pl-4">
              <li>
                {r('formulaStep1', {
                  anpr: formatInt(anpr.venice.residents),
                  anchorDate: formatIsoDateShort(anpr.estimate.anchorDate, locale),
                  offset: signedInt(anpr.estimate.anprStatisticalOffset, locale),
                  adjusted: formatInt(anpr.estimate.adjustedMunicipalityTotal),
                })}
              </li>
              <li>
                {r('formulaStep2', {
                  anchorDate: formatIsoDateShort(anpr.estimate.anchorDate, locale),
                  baseShare: anpr.estimate.anchorSharePct.toLocaleString(locale, { maximumFractionDigits: 2 }),
                  drift: signedPct(anpr.estimate.shareDriftPpPerYear, locale, 2),
                  days: formatInt(anpr.estimate.elapsedDays),
                  years: anpr.estimate.elapsedYears.toLocaleString(locale, { maximumFractionDigits: 2 }),
                  projShare: anpr.estimate.projectedSharePct.toLocaleString(locale, { maximumFractionDigits: 2 }),
                })}
              </li>
              <li>
                {r('formulaStep3', {
                  err: formatInt(anpr.estimate.backtestMedianAbsError),
                  margin: formatInt(anpr.estimate.uncertaintyMargin),
                })}
              </li>
            </ul>
          </div>
        </div>
      )}

      {/* Contenuto analitico: aggiornamento ANPR, mappa sestieri e storico 1871-2026 */}
      <main id="storico" className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-16 flex flex-col gap-10 sm:gap-14">

        {/* Sezione 0: Aggiornamento giornaliero ANPR (intero Comune) e stima ipotetica Centro Storico */}
        <section
          aria-labelledby="anpr-live-title"
          className="p-4 sm:p-6 rounded-2xl bg-[var(--surface)] border border-[var(--rule)] flex flex-col gap-5"
        >
          <div>
            <h2 id="anpr-live-title" className="text-lg sm:text-xl font-bold text-[var(--ink)] tracking-tight">
              {r('anprSectionTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-3)] mt-1">
              {r('anprSectionSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Colonna sinistra: Dato giornaliero ufficiale ANPR (intero Comune) */}
            <div className="p-4 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col justify-between gap-4">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-emerald-500/12 text-emerald-400 border border-emerald-500/30">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    {r('anprLiveBadge')}
                  </span>
                  <a
                    href={anpr.meta.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--c-vaporetto)] hover:underline"
                  >
                    <span>{r('anprSourceLink')}</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>

                <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink-3)] mt-1">
                  {r('anprCityLabel')}
                </span>

                <div className="flex items-baseline gap-3 flex-wrap">
                  <strong
                    data-testid="anpr-municipality-number"
                    className="text-3xl sm:text-4xl font-bold tabular-nums text-[var(--ink)] tracking-tight"
                  >
                    {formatInt(anpr.venice.residents)}
                  </strong>
                  {anpr.venice.deltaSinceRefYearEnd !== null && anpr.venice.deltaSinceRefYearEndPct !== null && (
                    <span
                      className={`text-xs font-mono tabular-nums px-2 py-0.5 rounded-md border ${anpr.venice.deltaSinceRefYearEnd >= 0
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
                        : 'bg-rose-500/10 text-rose-400 border-rose-500/25'
                        }`}
                    >
                      {r('anprDeltaRef', {
                        delta: signedInt(anpr.venice.deltaSinceRefYearEnd, locale),
                        refYear: DATA.referenceYear,
                        pct: signedPct(anpr.venice.deltaSinceRefYearEndPct, locale, 2),
                      })}
                    </span>
                  )}
                </div>

                <p className="text-xs font-mono text-[var(--ink-3)]">
                  {r('anprAsOf', { date: formatIsoDateShort(anpr.date, locale) })}
                </p>
                <p className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--ink-3)]/85 tabular-nums">
                  <span
                    className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${anpr.meta.live ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    aria-hidden="true"
                  />
                  <time dateTime={anpr.meta.retrievedAt}>
                    {r(anpr.meta.live ? 'sourceLastCheck' : 'sourceLastCheckOffline', {
                      checkedAt: formatIsoDateTimeRome(anpr.meta.retrievedAt, locale),
                    })}
                  </time>
                </p>
              </div>

              <AnprSparkline
                points={anpr.monthlySeries}
                latestResidents={anpr.venice.residents}
                caption={r('anprTrendCaption', { date: formatIsoDateShort(anpr.date, locale) })}
                locale={locale}
              />
            </div>

            {/* Colonna destra: Dato ufficiale mensile dal file .ods del Comune di Venezia (/it/content/mensili) */}
            {(() => {
              const m = anpr.latestMonthly;
              const officialCs = m ? m.historicCentre : DATA.latest.historicCentre;
              const officialEst = m ? m.estuary : DATA.latest.estuary;
              const officialMainland = m ? m.mainland : DATA.latest.mainland;
              const officialTotal = m ? m.municipality : DATA.latest.municipality;
              const officialUrl = m ? m.fileUrl : DATA.files.zones;
              const monthLabel = m
                ? formatYearMonth(m.year, m.month, locale)
                : String(DATA.referenceYear);
              const deltaYtd = officialCs - DATA.latest.historicCentre;

              return (
                <div className="p-4 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col justify-between gap-4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-[var(--c-vaporetto)]/12 text-[var(--c-vaporetto)] border border-[var(--c-vaporetto)]/30">
                        {r('odsOfficialBadge')}
                      </span>
                      <a
                        href={officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[11px] font-mono text-[var(--c-vaporetto)] hover:underline"
                      >
                        <span>{r('odsSourceLink')}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink-3)] mt-1">
                      {r('odsCentreLabel', { monthLabel })}
                    </span>

                    <div className="flex items-baseline gap-3 flex-wrap">
                      <strong
                        data-testid="official-ods-centre-number"
                        className="text-3xl sm:text-4xl font-bold tabular-nums text-[var(--ink)] tracking-tight"
                      >
                        {formatInt(officialCs)}
                      </strong>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-mono tabular-nums px-2 py-0.5 rounded-md border ${theme === 'carta'
                          ? 'bg-rose-600/10 text-rose-800 border-rose-600/25'
                          : 'bg-rose-500/10 text-rose-400 border-rose-500/25'
                          }`}
                      >
                        <TrendingDown className="w-3 h-3 shrink-0" />
                        {m
                          ? r('odsDeltaMonth', {
                            deltaMonth: signedInt(m.deltaHistoricCentre, locale),
                            deltaYtd: signedInt(deltaYtd, locale),
                            refYear: DATA.referenceYear,
                          })
                          : r('deltaYear', {
                            delta: signedInt(DATA.latest.deltaHistoricCentre, locale),
                            prevYear: DATA.referenceYear - 1,
                            pct: signedPct(DATA.latest.deltaHistoricCentrePct, locale, 2),
                          })}
                      </span>
                    </div>

                    <p className="text-xs font-mono text-[var(--ink-3)] tabular-nums">
                      {m
                        ? r('odsAsOf', {
                          date: formatIsoDateShort(m.endDate, locale),
                          births: formatInt(m.flows.births),
                          deaths: formatInt(m.flows.deaths),
                          ext: signedInt(m.flows.externalMigrationBalance, locale),
                          internal: signedInt(m.flows.internalBalance, locale),
                        })
                        : r('heroDate', { year: DATA.referenceYear })}
                    </p>
                    <p className="inline-flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono text-[var(--ink-3)]/85 tabular-nums">
                      <span>
                        {r('odsDataUpdatedAsOf', {
                          date: formatIsoDateShort(anpr.estimate.anchorDate, locale),
                        })}
                      </span>
                      <span aria-hidden="true" className="opacity-40">·</span>
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${anpr.meta.monthlyLive ? 'bg-emerald-400' : 'bg-amber-400'
                            }`}
                          aria-hidden="true"
                        />
                        <time dateTime={anpr.meta.monthlyCheckedAt}>
                          {r(anpr.meta.monthlyLive ? 'sourceLastCheck' : 'sourceLastCheckOffline', {
                            checkedAt: formatIsoDateTimeRome(anpr.meta.monthlyCheckedAt, locale),
                          })}
                        </time>
                      </span>
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--rule)]">
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{r('zoneEstuary')}</span>
                      <strong className="text-sm sm:text-base font-mono font-bold tabular-nums text-[var(--ink)]">
                        {formatInt(officialEst)}
                      </strong>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{r('zoneMainland')}</span>
                      <strong className="text-sm sm:text-base font-mono font-bold tabular-nums text-[var(--ink)]">
                        {formatInt(officialMainland)}
                      </strong>
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{r('zoneTotal')}</span>
                      <strong className="text-sm sm:text-base font-mono font-bold tabular-nums text-[var(--ink)]">
                        {formatInt(officialTotal)}
                      </strong>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
        </section>

        {/* Sezione 2: Grafico e dettaglio per sestiere (2001–2025) */}
        <section className="p-4 sm:p-6 rounded-2xl bg-[var(--surface)] border border-[var(--rule)] flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)] tracking-tight">
                {r('sestieriTitle', { year: latestMapYear })}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-3)] mt-1">
                {r('sestieriSubtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {/* Selettore ambito: Centro Storico vs Venezia e Isole */}
              <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ground)]/70 p-0.5">
                <button
                  type="button"
                  aria-pressed={mapScope === 'centre'}
                  onClick={() => {
                    setMapScope('centre');
                    setSelectedSestiereId(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${mapScope === 'centre'
                    ? 'bg-[var(--c-motoscafo)]/20 text-[var(--c-motoscafo)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                >
                  {r('scopeCentre')}
                </button>
                <button
                  type="button"
                  aria-pressed={mapScope === 'lagoon'}
                  onClick={() => {
                    setMapScope('lagoon');
                    setSelectedSestiereId(null);
                  }}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${mapScope === 'lagoon'
                    ? 'bg-[var(--c-motoscafo)]/20 text-[var(--c-motoscafo)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                >
                  {r('scopeLagoon')}
                </button>
              </div>

              {/* Selettore modalità: Mappa abitanti vs Grafico a linee */}
              <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ground)]/70 p-0.5">
                <button
                  type="button"
                  aria-pressed={sestieriViewMode === 'map'}
                  onClick={() => setSestieriViewMode('map')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${sestieriViewMode === 'map'
                    ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>{r('modeDotMap')}</span>
                </button>
                <button
                  type="button"
                  aria-pressed={sestieriViewMode === 'lines'}
                  onClick={() => setSestieriViewMode('lines')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-mono transition-colors cursor-pointer ${sestieriViewMode === 'lines'
                    ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                    }`}
                >
                  <LineChart className="w-3.5 h-3.5" />
                  <span>{r('modeLineChart')}</span>
                </button>
              </div>

              {selectedSestiereId && (
                <button
                  type="button"
                  onClick={() => setSelectedSestiereId(null)}
                  className="px-3 py-1.5 rounded-lg text-xs font-mono bg-[var(--ground)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--c-vaporetto)] transition-colors cursor-pointer"
                >
                  {r('showAllSestieri')}
                </button>
              )}
            </div>
          </div>

          {/* Chip interattive per isolare un sestiere o un'isola (scorrevoli orizzontalmente su mobile) */}
          <div
            className={`flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-opacity ${isMapWithoutLocality ? 'opacity-55' : 'opacity-100'}`}
          >
            {activeAreas.map((s) => {
              const color = colorForSestiere(s.id);
              const isSelected = !isMapWithoutLocality && selectedSestiereId === s.id;
              const isDimmed = !isMapWithoutLocality && selectedSestiereId !== null && !isSelected;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (isMapWithoutLocality) {
                      // Salta all'ultimo anno consolidato con dettaglio per singolo sestiere (2025)
                      setMapHistoryIdx(DATA.history.length - 1);
                    }
                    setSelectedSestiereId(isSelected ? null : s.id);
                  }}
                  className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all cursor-pointer ${isSelected
                    ? 'bg-[var(--ground)] text-[var(--ink)] font-semibold shadow-sm'
                    : 'bg-[var(--ground)]/50 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
                    } ${isDimmed ? 'opacity-50' : 'opacity-100'}`}
                  style={isSelected ? { borderColor: color } : undefined}
                >
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span>{s.name}</span>
                  <span className="text-[var(--ink-3)] tabular-nums">
                    {formatInt(s.series[syncedLocalityIdx] ?? s.latest)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Visualizzazione selezionata: mappa a omini 1871–2026 o grafico a linee 2001–2025 */}
          {sestieriViewMode === 'map' ? (
            <ResidentsDotMap
              scope={mapScope}
              history={extendedHistory}
              localityYears={DATA.localityYears}
              sestieri={DATA.sestieri}
              estuaryIslands={DATA.estuaryIslands}
              selectedHistoryIdx={safeMapIdx}
              onSelectHistoryIdx={setMapHistoryIdx}
              selectedZoneId={selectedSestiereId}
              onSelectZoneId={setSelectedSestiereId}
              theme={theme}
              locale={locale}
            />
          ) : (
            <SestieriMultiLineChart
              items={activeAreas}
              years={DATA.localityYears}
              selectedYearIdx={selectedLocalityIdx}
              onSelectYearIdx={setSelectedLocalityIdx}
              selectedSestiereId={selectedSestiereId}
              locale={locale}
            />
          )}

          {/* Slider anno: 1871–2026 in modalità mappa, 2001–2025 in modalità linee */}
          {sestieriViewMode === 'map' ? (
            <div className="flex flex-col gap-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(0, extendedHistory.length - 1)}
                value={safeMapIdx}
                onChange={(e) => setMapHistoryIdx(Number(e.target.value))}
                aria-label={formatPointYearLabel(activeMapPoint)}
                className="w-full h-2 rounded-full bg-[var(--track-bg)]"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
                <span>{extendedHistory[0]?.year}</span>
                <span className="text-[var(--ink)] font-semibold">
                  {formatPointYearLabel(activeMapPoint)}
                </span>
                <span>{formatShortEndYear(latestMapPoint)}</span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(0, DATA.localityYears.length - 1)}
                value={selectedLocalityIdx}
                onChange={(e) => setSelectedLocalityIdx(Number(e.target.value))}
                aria-label={r('selectedYearLabel', { year: activeLocalityYear })}
                className="w-full h-2 rounded-full bg-[var(--track-bg)]"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
                <span>{DATA.localityYears[0]}</span>
                <span className="text-[var(--ink)] font-semibold">
                  {r('selectedYearLabel', { year: activeLocalityYear })}
                </span>
                <span>{DATA.localityYears[DATA.localityYears.length - 1]}</span>
              </div>
            </div>
          )}

          {/* Classifica e variazione per sestiere o isola (responsive senza overflow su mobile) */}
          <div className="flex flex-col divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-[var(--ground)]/50 overflow-hidden">
            <div className="hidden sm:grid sm:grid-cols-[1.5fr_1.4fr_0.9fr_0.8fr_0.9fr] gap-2 px-3.5 py-2.5 text-[10px] font-mono uppercase text-[var(--ink-3)] bg-[var(--rule)]/30">
              <span>{r('colLocality')}</span>
              <span>&nbsp;</span>
              <span className="text-right">{r('colResidents', { year: activeLocalityYear })}</span>
              <span className="text-right">{r('colDelta1y')}</span>
              <span className="text-right">{r('colDelta2001')}</span>
            </div>

            {activeAreas.map((s) => {
              const color = colorForSestiere(s.id);
              const valAtYear = s.series[syncedLocalityIdx] ?? s.latest;
              const barPct = Math.max(4, Math.round((valAtYear / maxAreaLatest) * 100));
              const isSelected = !isMapWithoutLocality && selectedSestiereId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (isMapWithoutLocality) {
                      setMapHistoryIdx(DATA.history.length - 1);
                    }
                    setSelectedSestiereId(isSelected ? null : s.id);
                  }}
                  className={`w-full text-left px-3.5 py-3 transition-colors cursor-pointer ${isSelected ? 'bg-[var(--rule)]/45' : 'hover:bg-[var(--rule)]/25'
                    }`}
                >
                  {/* Layout desktop tabellare */}
                  <div className="hidden sm:grid sm:grid-cols-[1.5fr_1.4fr_0.9fr_0.8fr_0.9fr] items-center gap-2 text-xs font-mono">
                    <span className="flex items-center gap-2 font-sans font-semibold text-[var(--ink)]">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                      {s.name}
                    </span>
                    <div className="h-2 rounded-full bg-[var(--rule)]/70 overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${barPct}%`, backgroundColor: color }} />
                    </div>
                    <span className="text-right font-bold text-[var(--ink)] tabular-nums">{formatInt(valAtYear)}</span>
                    <span className={`text-right tabular-nums ${s.delta1y < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                      {signedInt(s.delta1y, locale)}
                    </span>
                    <span className="text-right text-[var(--ink-3)] tabular-nums">
                      {signedPct(s.deltaSinceStartPct, locale, 1)}%
                    </span>
                  </div>

                  {/* Layout mobile compatto a 2 righe */}
                  <div className="sm:hidden flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 font-semibold text-sm text-[var(--ink)]">
                        <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: color }} />
                        {s.name}
                      </span>
                      <span className="font-mono font-bold text-sm text-[var(--ink)] tabular-nums">
                        {formatInt(valAtYear)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--rule)]/70 overflow-hidden">
                      <div className="h-full rounded-full" style={{ width: `${barPct}%`, backgroundColor: color }} />
                    </div>
                    <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
                      <span className={s.delta1y < 0 ? 'text-rose-400' : 'text-emerald-400'}>
                        {r('colDelta1y')}: {signedInt(s.delta1y, locale)}
                      </span>
                      <span>
                        {r('colDelta2001')}: {signedPct(s.deltaSinceStartPct, locale, 1)}%
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <p className="text-xs text-[var(--ink-3)] leading-relaxed">
            {mapScope === 'centre'
              ? r('minorIslandsNote', {
                total: formatInt(DATA.latest.historicCentre),
                n: formatInt(DATA.minorIslands.latest),
                names: DATA.minorIslands.names.join(', '),
              })
              : r('estuaryIslandsNote', {
                total: formatInt(DATA.latest.estuary),
                year: DATA.referenceYear,
              })}
          </p>
        </section>

        {/* Sezione 1: Serie storica 1871–2025 */}
        <section className="p-4 sm:p-6 rounded-2xl bg-[var(--surface)] border border-[var(--rule)] flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)] tracking-tight">
                {r('historyTitle')}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--ink-3)] mt-1">
                {r('historySubtitle', { year: latestMapYear })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', r('rangeAll', { year: latestMapYear })],
                  ['since1951', r('range1951')],
                  ['since2001', r('range2001')],
                ] as [HistoryRange, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={range === key}
                  onClick={() => {
                    setRange(key);
                    setSelectedHistoryIdx(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${range === key
                    ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] border-[var(--c-vaporetto)]/50 font-semibold'
                    : 'bg-[var(--ground)]/60 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
                    }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Lettura dell'anno selezionato + toggle confronto zone */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)]">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1.5">
              <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink-3)]">
                {formatPointYearLabel(activePoint)}
              </span>
              <span className="text-sm sm:text-base font-mono font-bold text-[var(--c-vaporetto)] tabular-nums">
                {r('zoneCentre')}: {formatInt(activePoint.historicCentre)}
              </span>
              {compareZones && (
                <>
                  <span className="text-xs sm:text-sm font-mono text-[var(--c-motoscafo)] tabular-nums">
                    {r('zoneEstuary')}: {formatInt(activePoint.estuary)}
                  </span>
                  <span className="text-xs sm:text-sm font-mono text-[var(--c-ferry)] tabular-nums">
                    {r('zoneMainland')}: {formatInt(activePoint.mainland)}
                  </span>
                  <span className="text-xs font-mono text-[var(--ink-3)] tabular-nums">
                    {r('zoneTotal')}: {formatInt(activePoint.municipality)}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              aria-pressed={compareZones}
              onClick={() => setCompareZones((v) => !v)}
              className={`self-start sm:self-auto px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer shrink-0 ${compareZones
                ? 'bg-[var(--c-motoscafo)]/15 text-[var(--c-motoscafo)] border-[var(--c-motoscafo)]/50 font-semibold'
                : 'bg-[var(--surface)] text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
                }`}
            >
              {r('compareZones')}
            </button>
          </div>

          {/* Grafico SVG interattivo serie storica */}
          <HistoryLineChart
            points={filteredHistory}
            activeIdx={activeHistoryIdx}
            onSelectIdx={setSelectedHistoryIdx}
            compareZones={compareZones}
            peakYear={DATA.peak.year}
            peakLabel={r('peakBadge', { year: DATA.peak.year, n: formatInt(DATA.peak.historicCentre) })}
            locale={locale}
          />

          {/* Slider touch-friendly per ispezionare ogni anno comodamente da smartphone */}
          <div className="flex flex-col gap-1.5">
            <input
              type="range"
              min={0}
              max={Math.max(0, filteredHistory.length - 1)}
              value={activeHistoryIdx}
              onChange={(e) => setSelectedHistoryIdx(Number(e.target.value))}
              aria-label={r('sliderHint')}
              className="w-full h-2 rounded-full bg-[var(--track-bg)]"
            />
            <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
              <span>{filteredHistory[0]?.year}</span>
              <span>{r('sliderHint')}</span>
              <span>{formatShortEndYear(filteredHistory[filteredHistory.length - 1] ?? latestMapPoint)}</span>
            </div>
          </div>
        </section>

        {/* Sezione 3: Movimento demografico animato (flussi interni, bilancio 2026, fasce d'età, saldi 2000–2025) */}
        <DemographicMovementSection
          monthlyHistory={anpr.monthlyHistory}
          theme={theme}
          locale={locale}
        />

        {/* Domande frequenti (allineate al JSON-LD FAQPage) */}
        <section
          aria-labelledby="residenti-faq"
          className="p-4 sm:p-6 rounded-2xl bg-[var(--surface)] border border-[var(--rule)] flex flex-col gap-4"
        >
          <div>
            <h2 id="residenti-faq" className="text-lg sm:text-xl font-bold text-[var(--ink)] tracking-tight">
              {r('faqTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-3)] mt-1">
              {r('faqSubtitle', { year: Number(anpr.date.slice(0, 4)) || DATA.referenceYear })}
            </p>
          </div>

          <div className="flex flex-col divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-[var(--ground)]/50 overflow-hidden">
            {getResidentsFaq(language, anpr).map((item, idx) => (
              <details key={item.question} open={idx === 0} className="group">
                <summary className="flex items-center justify-between gap-3 px-4 py-3.5 text-sm sm:text-base font-semibold text-[var(--ink)] cursor-pointer list-none hover:bg-[var(--rule)]/25 transition-colors [&::-webkit-details-marker]:hidden">
                  <span>{item.question}</span>
                  <ChevronDown className="w-4 h-4 shrink-0 text-[var(--ink-3)] transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="px-4 pb-4 text-xs sm:text-sm text-[var(--ink-2)] leading-relaxed">
                  {item.answer}
                </div>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Nota metodologica e fonti ufficiali */}
      <footer className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-12 text-xs text-[var(--ink-3)] leading-relaxed flex flex-col gap-3 pt-4 border-t border-[var(--rule)]">
        <p>{r('scopeNote')}</p>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono">
          <span>
            {r('sourceLabel')} {DATA.source} ({DATA.license}) ·{' '}
            <time dateTime={anpr.date}>{anpr.date}</time>
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={DATA.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              title={r('openSource')}
              className="inline-flex items-center gap-1 text-[var(--c-vaporetto)] hover:underline"
            >
              <span>{r('openSource')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={DATA.files.zones}
              target="_blank"
              rel="noopener noreferrer"
              title={r('downloadZones', { year: DATA.referenceYear })}
              className="inline-flex items-center gap-1 text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline"
            >
              <span>{r('downloadZones', { year: DATA.referenceYear })}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <a
              href={DATA.files.localities}
              target="_blank"
              rel="noopener noreferrer"
              title={r('downloadLocalities', { year: DATA.referenceYear })}
              className="inline-flex items-center gap-1 text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline"
            >
              <span>{r('downloadLocalities', { year: DATA.referenceYear })}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--rule)]/60 font-mono text-[11px]">
          <Link href="/" title="VOD – Venice Open Data" className="hover:text-cyan-400 transition-colors">
            VOD – Venice Open Data
          </Link>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/#about" title={t('ui.landing.footerLinkAbout')} className="hover:text-cyan-400 transition-colors">
              {t('ui.landing.footerLinkAbout')}
            </Link>
            <a
              href={`${SOURCE_CODE_URL}/issues`}
              target="_blank"
              rel="noopener noreferrer"
              title={t('ui.landing.footerLinkContact')}
              className="hover:text-cyan-400 transition-colors"
            >
              {t('ui.landing.footerLinkContact')}
            </a>
            <Link href="/privacy" title={t('ui.privacyPage.navLabel')} className="hover:text-cyan-400 transition-colors">
              {t('ui.privacyPage.navLabel')}
            </Link>
            <Link href="/sources" title={t('ui.metricsPage.navSources')} className="hover:text-cyan-400 transition-colors">
              {t('ui.metricsPage.navSources')}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

interface AnprSparklineProps {
  points: AnprMonthlyPoint[];
  latestResidents: number;
  caption: string;
  locale: string;
}

const AnprSparkline: React.FC<AnprSparklineProps> = ({ points, latestResidents, caption, locale }) => {
  if (points.length < 2) return null;
  const values = [...points.map((p) => p.residents), latestResidents];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);
  const W = 420;
  const H = 56;
  const PAD_X = 6;
  const PAD_Y = 8;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2;

  const coords = values.map((v, i) => {
    const x = PAD_X + (i / (values.length - 1)) * plotW;
    const y = PAD_Y + plotH - ((v - minVal) / span) * plotH;
    return [x, y] as const;
  });
  const polyline = coords.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const [lastX, lastY] = coords[coords.length - 1];

  return (
    <div className="flex flex-col gap-1 pt-2 border-t border-[var(--rule)]">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-12 overflow-visible" role="img" aria-label={caption}>
        <polyline
          fill="none"
          stroke="var(--c-vaporetto)"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
          points={polyline}
        />
        <circle cx={lastX} cy={lastY} r="3.5" fill="var(--c-vaporetto)" />
      </svg>
      <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)] gap-2">
        <span>{caption}</span>
        <span className="shrink-0 tabular-nums">
          {minVal.toLocaleString(locale)} – {maxVal.toLocaleString(locale)}
        </span>
      </div>
    </div>
  );
};

interface HistoryLineChartProps {
  points: ResidentsYearPoint[];
  activeIdx: number;
  onSelectIdx: (idx: number) => void;
  compareZones: boolean;
  peakYear: number;
  peakLabel: string;
  locale: string;
}

const HistoryLineChart: React.FC<HistoryLineChartProps> = ({
  points,
  activeIdx,
  onSelectIdx,
  compareZones,
  peakYear,
  peakLabel,
  locale,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 800;
  const H = 310;
  const PAD = { top: 28, right: 20, bottom: 34, left: 62 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  if (points.length === 0) return null;

  const minYear = points[0].year;
  const maxYear = points[points.length - 1].year;
  const yearSpan = Math.max(1, maxYear - minYear);

  const maxValRaw = compareZones
    ? Math.max(...points.map((p) => Math.max(p.historicCentre, p.estuary, p.mainland)))
    : Math.max(...points.map((p) => p.historicCentre));
  const maxVal = Math.ceil(maxValRaw / 25000) * 25000;

  const xOf = (year: number) => PAD.left + ((year - minYear) / yearSpan) * plotW;
  const yOf = (val: number) => PAD.top + plotH - (val / maxVal) * plotH;

  const hasPartialTail = points.length >= 2 && Boolean(points[points.length - 1].partial);
  const solidPoints = hasPartialTail ? points.slice(0, -1) : points;
  const tailStart = hasPartialTail ? points[points.length - 2] : null;
  const tailEnd = hasPartialTail ? points[points.length - 1] : null;

  const linePath = (getter: (p: ResidentsYearPoint) => number, pts: ResidentsYearPoint[] = points) =>
    pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.year).toFixed(1)} ${yOf(getter(p)).toFixed(1)}`).join(' ');

  const csPathSolid = linePath((p) => p.historicCentre, solidPoints);
  const csPathFull = linePath((p) => p.historicCentre, points);
  const csAreaPath = `${csPathFull} L ${xOf(maxYear).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L ${xOf(minYear).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxVal * f));
  const xTickStep = yearSpan > 80 ? 25 : yearSpan > 35 ? 10 : 5;
  const xTicks: number[] = [];
  for (let y = Math.ceil(minYear / xTickStep) * xTickStep; y <= maxYear; y += xTickStep) {
    xTicks.push(y);
  }
  if (!xTicks.includes(maxYear)) xTicks.push(maxYear);

  const peakPoint = points.find((p) => p.year === peakYear);
  const activePoint = points[activeIdx] ?? points[points.length - 1];

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(PAD.left, Math.min(PAD.left + plotW, relX));
    const targetYear = minYear + ((clamped - PAD.left) / plotW) * yearSpan;
    let bestIdx = 0;
    let bestDiff = Infinity;
    for (let i = 0; i < points.length; i++) {
      const diff = Math.abs(points[i].year - targetYear);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    onSelectIdx(bestIdx);
  };

  return (
    <div className="w-full overflow-hidden">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto touch-pan-y select-none cursor-crosshair"
        role="img"
        aria-label="Grafico serie storica residenti Venezia Centro Storico"
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') handlePointer(e.clientX);
        }}
      >
        <defs>
          <linearGradient id="vod-cs-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--c-vaporetto)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--c-vaporetto)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Griglia orizzontale e etichette asse Y */}
        {yTicks.map((tick) => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y}
                y2={y}
                stroke="var(--rule)"
                strokeDasharray={tick === 0 ? undefined : '3 4'}
                strokeWidth="1"
              />
              <text
                x={PAD.left - 10}
                y={y + 4}
                textAnchor="end"
                fill="var(--ink-3)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {tick === 0 ? '0' : `${Math.round(tick / 1000).toLocaleString(locale)}k`}
              </text>
            </g>
          );
        })}

        {/* Etichette asse X */}
        {xTicks.map((yr) => (
          <text
            key={yr}
            x={xOf(yr)}
            y={H - 10}
            textAnchor="middle"
            fill="var(--ink-3)"
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            {yr}
          </text>
        ))}

        {/* Marcatore picco 1951 */}
        {peakPoint && (
          <g>
            <line
              x1={xOf(peakPoint.year)}
              x2={xOf(peakPoint.year)}
              y1={PAD.top}
              y2={PAD.top + plotH}
              stroke="var(--ink-3)"
              strokeDasharray="2 3"
              strokeOpacity="0.55"
            />
            <text
              x={Math.min(W - PAD.right - 4, xOf(peakPoint.year) + 6)}
              y={PAD.top + 12}
              textAnchor={xOf(peakPoint.year) > W * 0.7 ? 'end' : 'start'}
              fill="var(--ink-2)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {peakLabel}
            </text>
          </g>
        )}

        {/* Linee di confronto (Estuario e Terraferma) */}
        {compareZones && (
          <>
            <path d={linePath((p) => p.mainland)} fill="none" stroke="var(--c-ferry)" strokeWidth="2" strokeOpacity="0.85" />
            <path d={linePath((p) => p.estuary)} fill="none" stroke="var(--c-motoscafo)" strokeWidth="2" strokeOpacity="0.85" />
          </>
        )}

        {/* Area e linea principale Centro Storico (segmento finale tratteggiato se anno parziale) */}
        <path d={csAreaPath} fill="url(#vod-cs-area)" />
        <path d={csPathSolid} fill="none" stroke="var(--c-vaporetto)" strokeWidth="2.8" strokeLinejoin="round" />
        {tailStart && tailEnd && (
          <>
            <line
              x1={xOf(tailStart.year)}
              y1={yOf(tailStart.historicCentre)}
              x2={xOf(tailEnd.year)}
              y2={yOf(tailEnd.historicCentre)}
              stroke="var(--c-vaporetto)"
              strokeWidth="2.6"
              strokeDasharray="4 3"
            />
            <circle
              cx={xOf(tailEnd.year)}
              cy={yOf(tailEnd.historicCentre)}
              r="4"
              fill="var(--ground)"
              stroke="var(--c-vaporetto)"
              strokeWidth="2"
            />
          </>
        )}

        {/* Cursore anno attivo */}
        <line
          x1={xOf(activePoint.year)}
          x2={xOf(activePoint.year)}
          y1={PAD.top}
          y2={PAD.top + plotH}
          stroke="var(--ink)"
          strokeOpacity="0.35"
          strokeWidth="1.2"
        />
        {compareZones && (
          <>
            <circle cx={xOf(activePoint.year)} cy={yOf(activePoint.mainland)} r="4" fill="var(--c-ferry)" stroke="var(--ground)" strokeWidth="1.5" />
            <circle cx={xOf(activePoint.year)} cy={yOf(activePoint.estuary)} r="4" fill="var(--c-motoscafo)" stroke="var(--ground)" strokeWidth="1.5" />
          </>
        )}
        <circle cx={xOf(activePoint.year)} cy={yOf(activePoint.historicCentre)} r="5.5" fill="var(--c-vaporetto)" stroke="var(--ground)" strokeWidth="2" />
      </svg>
    </div>
  );
};

interface SestieriMultiLineChartProps {
  items: ResidentsSestiereSeries[];
  years: number[];
  selectedYearIdx: number;
  onSelectYearIdx: (idx: number) => void;
  selectedSestiereId: string | null;
  locale: string;
}

const SestieriMultiLineChart: React.FC<SestieriMultiLineChartProps> = ({
  items,
  years,
  selectedYearIdx,
  onSelectYearIdx,
  selectedSestiereId,
  locale,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const W = 800;
  const H = 290;
  const PAD = { top: 20, right: 20, bottom: 32, left: 56 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  if (years.length === 0 || items.length === 0) return null;

  const focusedSeries = selectedSestiereId
    ? items.find((s) => s.id === selectedSestiereId) ?? null
    : null;

  const maxRaw = focusedSeries
    ? Math.max(...focusedSeries.series)
    : Math.max(...items.flatMap((s) => s.series));
  const step = maxRaw > 10000 ? 5000 : maxRaw > 4000 ? 2000 : 1000;
  const maxVal = Math.ceil(maxRaw / step) * step;

  const xOf = (idx: number) => PAD.left + (idx / Math.max(1, years.length - 1)) * plotW;
  const yOf = (val: number) => PAD.top + plotH - (val / maxVal) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxVal * f));
  const xTickIndices = years
    .map((y, idx) => ({ y, idx }))
    .filter(({ y, idx }) => idx === 0 || idx === years.length - 1 || y % 5 === 0);

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const clamped = Math.max(PAD.left, Math.min(PAD.left + plotW, relX));
    const idx = Math.round(((clamped - PAD.left) / plotW) * (years.length - 1));
    onSelectYearIdx(Math.max(0, Math.min(years.length - 1, idx)));
  };

  return (
    <div className="w-full overflow-hidden">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto touch-pan-y select-none cursor-crosshair"
        role="img"
        aria-label="Grafico andamento residenti per sestiere dal 2001"
        onPointerDown={(e) => handlePointer(e.clientX)}
        onPointerMove={(e) => {
          if (e.buttons > 0 || e.pointerType === 'mouse') handlePointer(e.clientX);
        }}
      >
        {yTicks.map((tick) => {
          const y = yOf(tick);
          return (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y}
                y2={y}
                stroke="var(--rule)"
                strokeDasharray={tick === 0 ? undefined : '3 4'}
                strokeWidth="1"
              />
              <text
                x={PAD.left - 8}
                y={y + 4}
                textAnchor="end"
                fill="var(--ink-3)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {tick === 0 ? '0' : tick.toLocaleString(locale)}
              </text>
            </g>
          );
        })}

        {xTickIndices.map(({ y, idx }) => (
          <text
            key={y}
            x={xOf(idx)}
            y={H - 8}
            textAnchor="middle"
            fill="var(--ink-3)"
            fontSize="11"
            fontFamily="var(--font-mono)"
          >
            {y}
          </text>
        ))}

        {/* Linea verticale dell'anno selezionato */}
        <line
          x1={xOf(selectedYearIdx)}
          x2={xOf(selectedYearIdx)}
          y1={PAD.top}
          y2={PAD.top + plotH}
          stroke="var(--ink)"
          strokeOpacity="0.3"
          strokeWidth="1.2"
        />

        {/* Linee per ogni sestiere o isola */}
        {items.map((s) => {
          const color = colorForSestiere(s.id);
          const isFocused = selectedSestiereId === s.id;
          const isDimmed = selectedSestiereId !== null && !isFocused;
          const d = s.series.map((v, idx) => `${idx === 0 ? 'M' : 'L'} ${xOf(idx).toFixed(1)} ${yOf(v).toFixed(1)}`).join(' ');
          const activeVal = s.series[selectedYearIdx] ?? s.latest;
          return (
            <g key={s.id} opacity={isDimmed ? 0.16 : 1}>
              {isFocused && (
                <path
                  d={`${d} L ${xOf(years.length - 1).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L ${xOf(0).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} Z`}
                  fill={color}
                  fillOpacity="0.14"
                />
              )}
              <path
                d={d}
                fill="none"
                stroke={color}
                strokeWidth={isFocused ? 3.2 : 2}
                strokeLinejoin="round"
              />
              {!isDimmed && (
                <circle
                  cx={xOf(selectedYearIdx)}
                  cy={yOf(activeVal)}
                  r={isFocused ? 5.5 : 3.5}
                  fill={color}
                  stroke="var(--ground)"
                  strokeWidth="1.5"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};
