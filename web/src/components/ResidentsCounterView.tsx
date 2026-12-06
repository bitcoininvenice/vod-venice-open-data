'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  ExternalLink,
  Globe,
  LineChart,
  Map as MapIcon,
  Moon,
  Sun,
  TrendingDown,
} from 'lucide-react';
import { ResidentsDotMap } from './ResidentsDotMap';
import { useTranslation } from '@/lib/i18n';
import { getResidentsFaq } from '@/lib/residentsFaq';
import {
  RESIDENTS_HISTORY,
  averageAnnualChange,
  colorForSestiere,
  filterHistoryByRange,
  type HistoryRange,
  type ResidentsMapScope,
  type ResidentsSestiereSeries,
  type ResidentsYearPoint,
} from '@/lib/residentsHistory';

const DATA = RESIDENTS_HISTORY;
const AVG_10Y = averageAnnualChange(DATA.history, 10);
const HERO_COUNTER_DURATION_MS = 1400;

interface AnimatedCounterProps {
  value: number;
  locale: string;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = React.memo(({ value, locale }) => {
  const displayRef = useRef<HTMLSpanElement | null>(null);
  const completedRef = useRef(false);
  const localeRef = useRef(locale);

  useEffect(() => {
    localeRef.current = locale;
    if (completedRef.current && displayRef.current) {
      displayRef.current.textContent = value.toLocaleString(locale);
    }
  }, [value, locale]);

  useEffect(() => {
    const el = displayRef.current;
    if (!el || completedRef.current) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      completedRef.current = true;
      el.textContent = value.toLocaleString(localeRef.current);
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;
    el.textContent = (0).toLocaleString(localeRef.current);

    const step = (now: number) => {
      if (startTime === null) startTime = now;
      const progress = Math.min(1, (now - startTime) / HERO_COUNTER_DURATION_MS);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = progress >= 1 ? value : Math.round(value * eased);
      el.textContent = current.toLocaleString(localeRef.current);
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
  }, [value]);

  const finalFormatted = value.toLocaleString(locale);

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

export const ResidentsCounterView: React.FC = () => {
  const { t, language, toggleLanguage } = useTranslation();
  const locale = language === 'it' ? 'it-IT' : 'en-GB';
  const r = (key: string, params?: Record<string, string | number>) => t(`ui.residentsPage.${key}`, params);

  const theme = useSyncExternalStore(subscribeTheme, getClientTheme, getServerTheme);
  const [range, setRange] = useState<HistoryRange>('all');
  const [compareZones, setCompareZones] = useState(false);
  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState<number | null>(null);
  const [selectedSestiereId, setSelectedSestiereId] = useState<string | null>(null);
  const [selectedLocalityIdx, setSelectedLocalityIdx] = useState<number>(DATA.localityYears.length - 1);
  const [mapHistoryIdx, setMapHistoryIdx] = useState<number>(DATA.history.length - 1);
  const [mapScope, setMapScope] = useState<ResidentsMapScope>('centre');
  const [sestieriViewMode, setSestieriViewMode] = useState<'lines' | 'map'>('map');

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

  const filteredHistory = useMemo(() => filterHistoryByRange(DATA.history, range), [range]);

  const activeHistoryIdx =
    selectedHistoryIdx !== null && selectedHistoryIdx >= 0 && selectedHistoryIdx < filteredHistory.length
      ? selectedHistoryIdx
      : filteredHistory.length - 1;
  const activePoint: ResidentsYearPoint = filteredHistory[activeHistoryIdx] ?? DATA.latest;

  const activeMapYear = DATA.history[mapHistoryIdx]?.year ?? DATA.referenceYear;
  const syncedLocalityIdx = useMemo(() => {
    if (sestieriViewMode === 'lines') return selectedLocalityIdx;
    const found = DATA.localityYears.indexOf(activeMapYear);
    return found >= 0 ? found : 0;
  }, [sestieriViewMode, selectedLocalityIdx, activeMapYear]);

  const activeLocalityYear = DATA.localityYears[syncedLocalityIdx] ?? DATA.referenceYear;
  const activeAreas: ResidentsSestiereSeries[] = mapScope === 'centre' ? DATA.sestieri : DATA.estuaryIslands;
  const maxAreaLatest = activeAreas[0]?.latest || 1;
  const isMapPre2001 = sestieriViewMode === 'map' && activeMapYear < DATA.localityYears[0];

  const formatInt = (n: number) => n.toLocaleString(locale);

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] select-text flex flex-col">
      {/* Barra superiore minima */}
      <header className="w-full px-4 sm:px-6 pt-4 pb-2 flex items-center justify-between gap-2 max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--surface)] border border-[var(--rule)] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[var(--c-vaporetto)]" />
            <span>{r('backToMap')}</span>
          </Link>
          <Link
            href="/metrics"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-mono text-[var(--ink-2)] hover:text-[var(--ink)] bg-[var(--surface)] border border-[var(--rule)] transition-colors"
          >
            <BarChart3 className="w-3.5 h-3.5 text-[var(--c-vaporetto)]" />
            <span>{r('openMetrics')}</span>
          </Link>
        </div>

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
        className="min-h-[calc(100svh-64px)] flex flex-col items-center justify-between px-4 sm:px-6 py-8 sm:py-12 max-w-7xl w-full mx-auto text-center"
      >
        <div className="flex-1 flex flex-col items-center justify-center w-full py-4 sm:py-8">
          <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.18em] text-[var(--ink-3)] mb-3 sm:mb-5">
            {r('eyebrow')}
          </p>

          <AnimatedCounter value={DATA.latest.historicCentre} locale={locale} />

          <h1 className="mt-4 sm:mt-6 text-lg sm:text-2xl font-semibold text-[var(--ink)] tracking-tight">
            {r('heroLabel')}
          </h1>
          <p className="mt-1 text-xs sm:text-sm font-mono text-[var(--ink-3)]">
            {r('heroDate', { year: DATA.referenceYear })}
          </p>

          {/* Indicatori sintetici sotto il numero */}
          <div className="mt-6 sm:mt-8 flex flex-wrap items-center justify-center gap-2 sm:gap-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs sm:text-sm font-mono bg-rose-500/12 text-rose-400 border border-rose-500/30">
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
              {r('deltaYear', {
                delta: signedInt(DATA.latest.deltaHistoricCentre, locale),
                prevYear: DATA.referenceYear - 1,
                pct: signedPct(DATA.latest.deltaHistoricCentrePct, locale, 2),
              })}
            </span>

            <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs sm:text-sm font-mono bg-[var(--surface)] text-[var(--ink-2)] border border-[var(--rule)]">
              {r('deltaPeak', {
                pct: signedPct(DATA.peak.deltaFromPeakPct, locale, 1),
                peakYear: DATA.peak.year,
                peak: formatInt(DATA.peak.historicCentre),
              })}
            </span>

            {AVG_10Y !== null && (
              <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs sm:text-sm font-mono bg-[var(--surface)] text-[var(--ink-2)] border border-[var(--rule)]">
                {r('avgTenYears', { delta: signedInt(AVG_10Y, locale) })}
              </span>
            )}

            <span className="inline-flex items-center px-3 py-1.5 rounded-full text-xs sm:text-sm font-mono bg-[var(--surface)] text-[var(--ink-3)] border border-[var(--rule)]">
              {r('shareOfCity', {
                pct: DATA.latest.historicCentreSharePct.toLocaleString(locale, { maximumFractionDigits: 1 }),
                total: formatInt(DATA.latest.municipality),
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

      {/* Contenuto analitico: storico 1871-2025 e andamento per sestiere */}
      <main id="storico" className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-16 flex flex-col gap-10 sm:gap-14">


        {/* Sezione 2: Grafico e dettaglio per sestiere (2001–2025) */}
        <section className="p-4 sm:p-6 rounded-2xl bg-[var(--surface)] border border-[var(--rule)] flex flex-col gap-5">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[var(--ink)] tracking-tight">
                {r('sestieriTitle', { year: DATA.referenceYear })}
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

          {/* Chip interattive per isolare un sestiere o un'isola (attive dal 2001) */}
          <div className={`flex flex-wrap gap-1.5 transition-opacity ${isMapPre2001 ? 'opacity-50' : 'opacity-100'}`}>
            {activeAreas.map((s) => {
              const color = colorForSestiere(s.id);
              const isSelected = !isMapPre2001 && selectedSestiereId === s.id;
              const isDimmed = !isMapPre2001 && selectedSestiereId !== null && !isSelected;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    if (isMapPre2001) {
                      setMapHistoryIdx(DATA.history.length - 1);
                    }
                    setSelectedSestiereId(isSelected ? null : s.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-all cursor-pointer ${isSelected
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

          {/* Visualizzazione selezionata: mappa a omini 1871–2025 o grafico a linee 2001–2025 */}
          {sestieriViewMode === 'map' ? (
            <ResidentsDotMap
              scope={mapScope}
              history={DATA.history}
              localityYears={DATA.localityYears}
              sestieri={DATA.sestieri}
              estuaryIslands={DATA.estuaryIslands}
              selectedHistoryIdx={mapHistoryIdx}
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

          {/* Slider anno: 1871–2025 in modalità mappa, 2001–2025 in modalità linee */}
          {sestieriViewMode === 'map' ? (
            <div className="flex flex-col gap-1.5">
              <input
                type="range"
                min={0}
                max={Math.max(0, DATA.history.length - 1)}
                value={mapHistoryIdx}
                onChange={(e) => setMapHistoryIdx(Number(e.target.value))}
                aria-label={r('selectedYearLabel', { year: activeMapYear })}
                className="w-full h-2 rounded-full bg-[var(--track-bg)]"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
                <span>{DATA.history[0]?.year}</span>
                <span className="text-[var(--ink)] font-semibold">
                  {r('selectedYearLabel', { year: activeMapYear })}
                </span>
                <span>{DATA.history[DATA.history.length - 1]?.year}</span>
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
              const isSelected = !isMapPre2001 && selectedSestiereId === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    if (isMapPre2001) {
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
                {r('historySubtitle', { year: DATA.referenceYear })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ['all', r('rangeAll', { year: DATA.referenceYear })],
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
                {r('selectedYearLabel', { year: activePoint.year })}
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
              <span>{filteredHistory[filteredHistory.length - 1]?.year}</span>
            </div>
          </div>
        </section>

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
              {r('faqSubtitle', { year: DATA.referenceYear })}
            </p>
          </div>

          <div className="flex flex-col divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-[var(--ground)]/50 overflow-hidden">
            {getResidentsFaq(language).map((item, idx) => (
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

        {/* Nota metodologica e fonti ufficiali */}
        <footer className="text-xs text-[var(--ink-3)] leading-relaxed flex flex-col gap-3 pt-4 border-t border-[var(--rule)]">
          <p>{r('scopeNote')}</p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 font-mono">
            <span>
              {r('sourceLabel')} {DATA.source} ({DATA.license})
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={DATA.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--c-vaporetto)] hover:underline"
              >
                <span>{r('openSource')}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={DATA.files.zones}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline"
              >
                <span>{r('downloadZones', { year: DATA.referenceYear })}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
              <a
                href={DATA.files.localities}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline"
              >
                <span>{r('downloadLocalities', { year: DATA.referenceYear })}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </footer>
      </main>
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

  const linePath = (getter: (p: ResidentsYearPoint) => number) =>
    points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(p.year).toFixed(1)} ${yOf(getter(p)).toFixed(1)}`).join(' ');

  const csPath = linePath((p) => p.historicCentre);
  const csAreaPath = `${csPath} L ${xOf(maxYear).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} L ${xOf(minYear).toFixed(1)} ${(PAD.top + plotH).toFixed(1)} Z`;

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

        {/* Area e linea principale Centro Storico */}
        <path d={csAreaPath} fill="url(#vod-cs-area)" />
        <path d={csPath} fill="none" stroke="var(--c-vaporetto)" strokeWidth="2.8" strokeLinejoin="round" />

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
