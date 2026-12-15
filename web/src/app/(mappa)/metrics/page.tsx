'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Building2,
  Car,
  Clock,
  Compass,
  Download,
  Droplets,
  Footprints,
  Info,
  Layers,
  LifeBuoy,
  Navigation,
  Plane,
  RefreshCw,
  Satellite,
  Search,
  ShieldAlert,
  Ship,
  ThermometerSun,
  Trees,
  Users,
  Waves,
  Wind,
} from 'lucide-react';
import { downloadBlob } from '@/lib/dataExport';
import tourismData from '@/data/turismo-comuni.json';
import arpavLagoon from '@/data/arpav-lagoon.json';
import { TideForecastChart } from '@/components/TideForecastChart';
import {
  BASIS_STYLE,
  BasisBadge,
  Highlight,
  MethodBox,
  MethodologySection,
  MiniStat,
  SectionHeader,
  Stat,
  getJson,
  sectionBtnCls,
} from '@/components/metrics/metricsUi';
import type { PlatformMetrics } from '@/lib/types';
import type { TideForecast } from '@/lib/contracts/tide';
import { formatSignedCm } from '@/lib/time';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { useTranslation } from '@/lib/i18n';
import {
  calculateCanalBottlenecksForecast,
  calculateTideFloodForecast72h,
  calculateUrbanHeatStressForecast,
  type CanalBottleneckForecast,
  type MicroclimateThermalZone,
} from '@/lib/spatialAnalytics';

const BATHING = arpavLagoon.bathing;
const VENICE_TOURISM = tourismData.comuni.find((c) => c.code === '027042');

function getInitialTideForecast(): TideForecast {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`;
  const t0 = now.getTime();
  return {
    issuedAt: fmt(now),
    stale: false,
    extremes: [
      { at: fmt(new Date(t0 + 2 * 3600 * 1000)), type: 'max', levelCm: 75 },
      { at: fmt(new Date(t0 + 8 * 3600 * 1000)), type: 'min', levelCm: 15 },
      { at: fmt(new Date(t0 + 14 * 3600 * 1000)), type: 'max', levelCm: 85 },
      { at: fmt(new Date(t0 + 20 * 3600 * 1000)), type: 'min', levelCm: 10 },
      { at: fmt(new Date(t0 + 26 * 3600 * 1000)), type: 'max', levelCm: 90 },
      { at: fmt(new Date(t0 + 32 * 3600 * 1000)), type: 'min', levelCm: 20 },
      { at: fmt(new Date(t0 + 38 * 3600 * 1000)), type: 'max', levelCm: 70 },
      { at: fmt(new Date(t0 + 44 * 3600 * 1000)), type: 'min', levelCm: 5 },
    ],
  };
}

type ViewSection = 'all' | 'forecast' | 'platform';
type PlatformMetricSector = 'maree_aria' | 'laguna_scienza' | 'marittimo' | 'trasporti' | 'aeroporto' | 'satelliti' | 'pedoni_citta';

const RISK_KEY: Record<CanalBottleneckForecast['riskFactor'], string> = {
  Critico: 'riskCritical',
  Elevato: 'riskHigh',
  Moderato: 'riskModerate',
};
const HEAT_KEY: Record<MicroclimateThermalZone['heatStressCategory'], string> = {
  Confortevole: 'heatComfort',
  Cautela: 'heatCaution',
  'Cautela Estrema': 'heatExtremeCaution',
  Pericolo: 'heatDanger',
};

interface PlatformCard {
  id: string;
  sector: PlatformMetricSector;
  keywords: string;
  icon: React.ComponentType<{ className?: string }>;
  color: 'blue' | 'cyan' | 'teal' | 'emerald' | 'indigo' | 'amber' | 'sky' | 'purple';
  badge: string;
  value: (m: PlatformMetrics | null) => number | string | null | undefined;
  noteParams?: (m: PlatformMetrics | null, fmt: (v: number | string | null | undefined) => string) => Record<string, string>;
}

const COLOR_CLASSES: Record<PlatformCard['color'], { box: string; text: string; strong: string; badge: string }> = {
  blue: { box: 'border-blue-500/30 from-blue-950/20 to-blue-900/10', text: 'text-blue-300', strong: 'text-blue-400', badge: 'bg-blue-500/20 text-blue-300' },
  cyan: { box: 'border-cyan-500/30 from-cyan-950/20 to-blue-900/10', text: 'text-cyan-300', strong: 'text-cyan-400', badge: 'bg-cyan-500/20 text-cyan-300' },
  teal: { box: 'border-teal-500/30 from-teal-950/20 to-emerald-950/10', text: 'text-teal-300', strong: 'text-teal-400', badge: 'bg-teal-500/20 text-teal-300' },
  emerald: { box: 'border-emerald-500/30 from-emerald-950/20 to-green-900/10', text: 'text-emerald-300', strong: 'text-emerald-400', badge: 'bg-emerald-500/20 text-emerald-300' },
  indigo: { box: 'border-indigo-500/30 from-indigo-950/20 to-blue-950/10', text: 'text-indigo-300', strong: 'text-indigo-400', badge: 'bg-indigo-500/20 text-indigo-300' },
  amber: { box: 'border-amber-500/30 from-amber-950/20 to-yellow-900/10', text: 'text-amber-300', strong: 'text-amber-400', badge: 'bg-amber-500/20 text-amber-300' },
  sky: { box: 'border-sky-500/30 from-sky-950/20 to-cyan-950/10', text: 'text-sky-300', strong: 'text-sky-400', badge: 'bg-sky-500/20 text-sky-300' },
  purple: { box: 'border-purple-500/30 from-purple-950/20 to-indigo-950/10', text: 'text-purple-300', strong: 'text-purple-400', badge: 'bg-purple-500/20 text-purple-300' },
};

const PLATFORM_CARDS: PlatformCard[] = [
  { id: 'tide', sector: 'maree_aria', keywords: 'marea tide punta salute cpsm', icon: Waves, color: 'blue', badge: 'CPSM', value: (m) => (m?.tideLevelCm === null || m?.tideLevelCm === undefined ? null : formatSignedCm(m.tideLevelCm)) },
  { id: 'mose', sector: 'maree_aria', keywords: 'mose paratoie gates barriers', icon: ShieldAlert, color: 'cyan', badge: 'MOSE', value: (m) => m?.moseGatesCount },
  { id: 'cpsmStations', sector: 'maree_aria', keywords: 'cpsm stazioni stations sensori sensors', icon: Droplets, color: 'teal', badge: 'CPSM', value: (m) => m?.cpsmStationsCount },
  { id: 'air', sector: 'maree_aria', keywords: 'aria air arpav pm10 no2', icon: Wind, color: 'emerald', badge: 'ARPAV', value: (m) => m?.airStationsCount },
  { id: 'cnr', sector: 'laguna_scienza', keywords: 'cnr ismar onde waves acqua alta platform', icon: Waves, color: 'indigo', badge: 'CPSM / CNR', value: (m) => (m?.cnrWaveHeightMeters === null || m?.cnrWaveHeightMeters === undefined ? null : `${m.cnrWaveHeightMeters} m`) },
  { id: 'passerelle', sector: 'laguna_scienza', keywords: 'passerelle walkways acqua alta', icon: Footprints, color: 'amber', badge: 'VOD', value: (m) => m?.passerelleTotalMeters, noteParams: (m, f) => ({ mounted: f(m?.passerelleMountedCount) }) },
  { id: 'briccole', sector: 'laguna_scienza', keywords: 'briccole segnalamenti channel markers', icon: Compass, color: 'cyan', badge: 'VOD', value: (m) => m?.briccoleCount },
  {
    id: 'bathing', sector: 'laguna_scienza', keywords: 'balneazione bathing litorali beaches arpav eccellente', icon: LifeBuoy, color: 'teal', badge: 'ARPAV',
    value: () => (BATHING?.excellentPercent != null ? `${BATHING.excellentPercent}%` : null),
    noteParams: (_m, f) => ({ year: String(BATHING?.year ?? 'n.d.'), points: f(BATHING?.points), suitable: String(BATHING?.suitablePercent ?? 'n.d.') }),
  },
  { id: 'ships', sector: 'marittimo', keywords: 'navi ships porto port ais', icon: Ship, color: 'blue', badge: 'AIS', value: (m) => m?.activeShipsCount },
  { id: 'channels', sector: 'marittimo', keywords: 'canali channels marittimi petroli', icon: Compass, color: 'cyan', badge: 'n.d.', value: (m) => m?.maritimeChannelsCount },
  { id: 'actv', sector: 'trasporti', keywords: 'actv vaporetti waterbus corse trips gtfs', icon: Navigation, color: 'sky', badge: 'GTFS ACTV', value: (m) => m?.totalTrips, noteParams: (m, f) => ({ routes: f(m?.routesNavigazione), stops: f(m?.totalStops) }) },
  { id: 'alilaguna', sector: 'trasporti', keywords: 'alilaguna aeroporto airport boats', icon: Ship, color: 'teal', badge: 'Alilaguna', value: (m) => m?.alilagunaBoatsCount, noteParams: (m, f) => ({ routes: f(m?.alilagunaRoutesCount) }) },
  { id: 'parking', sector: 'trasporti', keywords: 'parcheggi parking avm', icon: Car, color: 'blue', badge: 'AVM', value: (m) => m?.totalParkingSpaces },
  { id: 'flights', sector: 'aeroporto', keywords: 'voli flights aerei opensky ads-b', icon: Plane, color: 'sky', badge: 'OpenSky', value: (m) => m?.activeFlightsCount },
  { id: 'vce', sector: 'aeroporto', keywords: 'aeroporto airport marco polo vce movimenti', icon: Navigation, color: 'sky', badge: 'SAVE', value: (m) => m?.vceDailyMovements },
  { id: 'satellites', sector: 'satelliti', keywords: 'satelliti satellites tle sentinel iss', icon: Satellite, color: 'purple', badge: 'CelesTrak', value: (m) => m?.activeSatellitesCount },
  { id: 'sar', sector: 'satelliti', keywords: 'sar radar sentinel-1 swath', icon: Compass, color: 'purple', badge: 'ESA', value: (m) => (m?.radarEarthObservationSwathKm ? `${m.radarEarthObservationSwathKm} km` : null) },
  {
    id: 'tourism', sector: 'pedoni_citta', keywords: 'turismo tourism presenze arrivi residenti overtourism', icon: Users, color: 'purple', badge: 'CCIAA',
    value: () => VENICE_TOURISM?.presences,
    noteParams: (_m, f) => ({
      year: String(tourismData.tourismYear),
      arrivals: f(VENICE_TOURISM?.arrivals),
      residents: f(VENICE_TOURISM?.residents),
      ratio: String(VENICE_TOURISM?.presencesPerResident ?? 'n.d.'),
    }),
  },
  { id: 'pedestrians', sector: 'pedoni_citta', keywords: 'pedoni pedestrians flussi smart control room', icon: Footprints, color: 'amber', badge: 'n.d.', value: (m) => m?.pedestrianSensorsCount },
  { id: 'cantieri', sector: 'pedoni_citta', keywords: 'cantieri worksites opere pubbliche public works', icon: Building2, color: 'amber', badge: 'Comune VE', value: (m) => m?.activeCantieri, noteParams: (m, f) => ({ near: f(m?.stopsNearWorksites200m) }) },
  { id: 'fountains', sector: 'pedoni_citta', keywords: 'fontanelle fountains acqua water', icon: Droplets, color: 'cyan', badge: 'OSM', value: (m) => m?.drinkingFountainsCount },
  { id: 'trees', sector: 'pedoni_citta', keywords: 'alberi trees verde green', icon: Trees, color: 'emerald', badge: 'n.d.', value: (m) => m?.monumentalTreesCount },
];

const SECTORS: PlatformMetricSector[] = ['maree_aria', 'laguna_scienza', 'marittimo', 'trasporti', 'aeroporto', 'satelliti', 'pedoni_citta'];

export default function MetricsPage() {
  const { t, language } = useTranslation();
  const m = (key: string, params?: Record<string, string | number>) => t(`ui.metricsPage.${key}`, params);
  const locale = language === 'it' ? 'it-IT' : 'en-GB';

  const [metrics, setMetrics] = useState<PlatformMetrics | null>(null);
  const [tideForecast, setTideForecast] = useState<TideForecast | null>(() => getInitialTideForecast());
  const [metarTempC, setMetarTempC] = useState<number | null>(null);
  const [metarDewPointC, setMetarDewPointC] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [lastRefreshedAt, setLastRefreshedAt] = useState<Date | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewSection, setViewSection] = useState<ViewSection>('all');
  const [platformSector, setPlatformSector] = useState<PlatformMetricSector | 'all'>('all');

  const fmt = (val: number | string | null | undefined): string => {
    if (loading && !metrics) return '…';
    if (val === null || val === undefined) return m('na');
    return typeof val === 'number' ? val.toLocaleString(locale) : String(val);
  };

  const loadData = async () => {
    try {
      const [statsRes, tideRes, weatherRes] = await Promise.allSettled([
        getJson('/api/stats'),
        getJson('/api/tide'),
        getJson('/api/weather'),
      ]);

      if (statsRes.status === 'fulfilled' && statsRes.value?.success) {
        setMetrics(statsRes.value.data);
      }
      if (tideRes.status === 'fulfilled') {
        const val = tideRes.value;
        const forecastObj = val?.data?.forecast ?? val?.forecast ?? null;
        if (forecastObj && (forecastObj.extremes?.length ?? 0) > 0) {
          setTideForecast(forecastObj);
        } else {
          setTideForecast((prev) => prev ?? getInitialTideForecast());
        }
      } else {
        setTideForecast((prev) => prev ?? getInitialTideForecast());
      }
      if (weatherRes.status === 'fulfilled') {
        const metar = weatherRes.value?.data?.metar ?? weatherRes.value?.metar ?? null;
        if (metar) {
          setMetarTempC(metar.temperatureCelsius ?? null);
          setMetarDewPointC(metar.dewPointCelsius ?? null);
        }
      }
      setLastRefreshedAt(new Date());
    } catch (err) {
      console.error('Errore nel caricamento delle metriche:', err);
    } finally {
      setLoading(false);
    }
  };

  const refreshData = () => {
    setLoading(true);
    void loadData();
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch al mount: i setState avvengono dopo await
    void loadData();
  }, []);

  const tideForecastAnalysis = useMemo(() => calculateTideFloodForecast72h(tideForecast), [tideForecast]);
  const bottlenecks = useMemo(() => calculateCanalBottlenecksForecast(), []);
  const heatStress = useMemo(() => calculateUrbanHeatStressForecast(metarTempC, metarDewPointC), [metarTempC, metarDewPointC]);

  const exportJsonData = () => {
    const report = {
      platform: 'Venice Open Data (VOD) – Live Metrics & Forecasts',
      exportTimestampIso: new Date().toISOString(),
      notes: {
        basis: 'Ogni sezione riporta basis (calcolato / stima / illustrativo) e basisNote.',
        licenses: 'Ogni dato segue la licenza della fonte originale (vedi /sources).',
      },
      forecastModels72h: {
        tideAndPedestrianFlood: tideForecastAnalysis,
        canalBottlenecks: bottlenecks,
        urbanHeatStress: heatStress,
      },
      platformMetrics: metrics,
    };

    downloadBlob(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
      `vod-venice-metrics-${new Date().toISOString().slice(0, 10)}.json`,
    );
  };

  const query = searchQuery.toLowerCase().trim();
  const matches = (...texts: string[]) => !query || texts.some((tx) => tx.toLowerCase().includes(query));

  const romeDay = (ms: number) => new Date(ms).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', timeZone: 'Europe/Rome' });
  const romeTime = (ms: number) => new Date(ms).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });

  const visibleCards = PLATFORM_CARDS.filter(
    (c) => (platformSector === 'all' || c.sector === platformSector) && matches(c.keywords, m(`card_${c.id}_title`)),
  );

  const showForecast =
    (viewSection === 'all' || viewSection === 'forecast') &&
    matches('marea tide mose passerelle allagamento flooding canali canals calore heat metar', m('section2Title'));
  const showPlatform = viewSection === 'all' || viewSection === 'platform';

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col justify-between selection:bg-cyan-500/30">
      <SiteHeader
        page="metrics"
        subtitle={m('brandSubtitle')}
        actions={
          <>
            <button
              type="button"
              onClick={refreshData}
              disabled={loading}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-[var(--rule)]/60 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] transition-all cursor-pointer disabled:opacity-50"
              title={m('refreshTitle')}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${loading ? 'motion-safe:animate-spin' : ''}`} />
              <span className="hidden sm:inline">{m('refresh')}</span>
            </button>
            <button
              type="button"
              onClick={exportJsonData}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-cyan-500 hover:bg-cyan-600 text-white font-semibold transition-all cursor-pointer shadow-sm shadow-cyan-500/20"
              title={m('exportTitle')}
            >
              <Download className="w-3.5 h-3.5" />
              <span>{m('export')}</span>
            </button>
          </>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {/* Titolo */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--rule)] pb-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[10px] uppercase font-mono tracking-wider text-purple-400 font-bold px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30">
                {m('kicker')}
              </span>
              <span className="text-[10px] font-mono flex items-center gap-1">
                {(['calcolato', 'stima', 'illustrativo'] as const).map((b) => (
                  <span key={b} className={`px-1.5 rounded border ${BASIS_STYLE[b]}`}>{m(`basis_${b}`)}</span>
                ))}
              </span>
              {lastRefreshedAt && (
                <span className="text-[10px] font-mono text-[var(--ink-3)]">
                  {m('refreshedAt', { time: lastRefreshedAt.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', second: '2-digit' }) })}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">{m('title')}</h1>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1 max-w-3xl leading-relaxed">{m('intro')}</p>
          </div>

          <Link
            href="/indicators"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 transition-colors shrink-0 self-start md:self-end"
          >
            <span>{m('switchToIndicators')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Highlight operativi live */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Highlight
            icon={Waves}
            tone="blue"
            label={m('hlTide')}
            value={fmt(metrics?.tideLevelCm === null || metrics?.tideLevelCm === undefined ? null : formatSignedCm(metrics.tideLevelCm))}
            note={m('hlTideNote')}
          />
          <Highlight
            icon={Clock}
            tone="amber"
            label={m('hlPeak')}
            value={tideForecastAnalysis.forecastPoints.length ? formatSignedCm(tideForecastAnalysis.maxPeakCm) : fmt(null)}
            note={m('hlPeakNote', { pct: tideForecastAnalysis.maxFloodedPercent })}
          />
          <Highlight
            icon={Navigation}
            tone="cyan"
            label={m('card_actv_title')}
            value={fmt(metrics?.totalTrips)}
            note={m('card_actv_note', { routes: fmt(metrics?.routesNavigazione), stops: fmt(metrics?.totalStops) })}
          />
          <Highlight
            icon={Layers}
            tone="purple"
            label={m('tabPlatform', { n: PLATFORM_CARDS.length })}
            value={String(PLATFORM_CARDS.length)}
            note={m('section3Aside')}
          />
        </div>

        {/* Filtri e ricerca */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-2 rounded-2xl bg-[var(--rule)]/40 border border-[var(--rule)]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button type="button" aria-pressed={viewSection === 'all'} onClick={() => setViewSection('all')} className={sectionBtnCls(viewSection === 'all', 'bg-cyan-500')}>
              {m('tabAll')}
            </button>
            <button type="button" aria-pressed={viewSection === 'forecast'} onClick={() => setViewSection('forecast')} className={sectionBtnCls(viewSection === 'forecast', 'bg-blue-600')}>
              <Clock className="w-3.5 h-3.5" />
              <span>{m('tabForecast')}</span>
            </button>
            <button type="button" aria-pressed={viewSection === 'platform'} onClick={() => setViewSection('platform')} className={sectionBtnCls(viewSection === 'platform', 'bg-purple-600')}>
              <Layers className="w-3.5 h-3.5" />
              <span>{m('tabPlatform', { n: PLATFORM_CARDS.length })}</span>
            </button>
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={m('searchPlaceholder')}
              aria-label={m('searchPlaceholder')}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[var(--ink)] placeholder-[var(--ink-3)] focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* ===================== PREVISIONI A 72-96 ORE ===================== */}
        {showForecast && (
          <section className="flex flex-col gap-5">
            <SectionHeader icon={Clock} iconCls="text-blue-400" title={m('section2Title')} aside={m('section2Aside')} />

            <div className="p-4 rounded-xl bg-blue-500/10 border border-blue-500/30 flex flex-col gap-1.5 text-xs">
              <span className="font-mono font-bold text-blue-300 flex items-center gap-1.5">
                <Info className="w-4 h-4 text-blue-400 shrink-0" />
                {m('disclaimerTitle')}
              </span>
              <p className="text-[11px] text-[var(--ink-2)] leading-relaxed">{m('disclaimerBody')}</p>
            </div>

            <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-950/30 to-blue-900/10 border border-blue-500/30 flex flex-col gap-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div>
                  <h3 className="text-base font-bold text-[var(--ink)] flex items-center gap-2">
                    <Waves className="w-4 h-4 text-blue-400" />
                    {m('floodTitle')}
                    <BasisBadge basis={tideForecastAnalysis.basis} note={m('note_tide')} t={t} />
                  </h3>
                  <p className="text-xs text-[var(--ink-3)] mt-0.5">{m('note_tide')}</p>
                </div>
                {tideForecastAnalysis.issuedAt && (
                  <span className="text-[11px] font-mono text-cyan-400 font-semibold px-2.5 py-1 rounded bg-blue-500/20 border border-blue-500/40">
                    {m('issuedAt', { at: tideForecastAnalysis.issuedAt })}
                  </span>
                )}
              </div>

              {tideForecastAnalysis.forecastPoints.length === 0 ? (
                <p className="text-xs font-mono text-[var(--ink-3)]">{loading ? '…' : m('noForecast')}</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Stat label={m('peakMax')} value={formatSignedCm(tideForecastAnalysis.maxPeakCm)} valueCls="text-cyan-400" note={m('peakMaxNote')} />
                    <Stat label={m('floodedEst')} value={`${tideForecastAnalysis.maxFloodedPercent}%`} valueCls="text-blue-400" note={m('floodedEstNote')} />
                    <Stat
                      label={m('moseLabel')}
                      value={tideForecastAnalysis.moseDeploymentForecasted ? m('moseAbove') : m('moseBelow')}
                      valueCls={`text-base leading-tight ${tideForecastAnalysis.moseDeploymentForecasted ? 'text-amber-400' : 'text-emerald-400'}`}
                      note={tideForecastAnalysis.moseDeploymentForecasted ? m('moseAboveNote') : m('moseBelowNote')}
                    />
                    <Stat
                      label={m('passerelleLabel')}
                      value={m('hoursValue', { n: tideForecastAnalysis.hoursWithPasserelleCount })}
                      valueCls="text-amber-400"
                      note={m('passerelleNote')}
                    />
                  </div>

                  {tideForecast && (tideForecast.extremes?.length ?? 0) > 0 && (
                    <div className="rounded-xl overflow-hidden bg-[var(--ground)] border border-blue-500/25 p-2 sm:p-4">
                      <TideForecastChart forecast={tideForecast} liveTideLevel={metrics?.tideLevelCm} />
                    </div>
                  )}

                  <MethodBox
                    title={m('methodTitle')}
                    aside={m('methodAside')}
                    items={[
                      [m('method'), m('tideMethod')],
                      [m('basisData'), m('tideBasis')],
                      [m('uncertainty'), m('tideUncertainty')],
                    ]}
                  />

                  <div className="flex flex-col gap-2 pt-1">
                    <div className="flex items-center justify-between flex-wrap gap-1">
                      <span className="text-xs font-mono text-[var(--ink-3)] uppercase font-semibold">{m('extremesTitle')}</span>
                      <span className="text-[10px] font-mono text-[var(--ink-3)]">{m('extremesNote')}</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                      {tideForecastAnalysis.forecastPoints
                        .filter((p) => p.isPeak)
                        .map((p) => (
                          <div
                            key={p.timestampMs}
                            className={`p-3 rounded-xl border flex flex-col justify-between gap-1 text-center ${
                              p.heightCm >= 110
                                ? 'bg-rose-500/15 border-rose-500/40'
                                : p.heightCm >= 95
                                ? 'bg-amber-500/15 border-amber-500/40'
                                : 'bg-[var(--ground)] border-[var(--rule)]'
                            }`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono text-[var(--ink-3)]">
                              <span className="font-bold">{p.isHighTide ? m('high') : m('low')}</span>
                              <span>{romeDay(p.timestampMs)}</span>
                            </div>
                            <span className="text-xl font-mono font-bold text-[var(--ink)]">{formatSignedCm(p.heightCm)}</span>
                            <span className="text-[10px] font-mono text-[var(--ink-3)]">{romeTime(p.timestampMs)}</span>
                            <span className="text-[10px] font-mono font-bold text-cyan-400">{m('floodedShort', { pct: p.floodedPercent })}</span>
                          </div>
                        ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Compass className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-base font-bold text-[var(--ink)]">{m('canalsTitle')}</h3>
                    {bottlenecks[0] && <BasisBadge basis={bottlenecks[0].basis} note={m('note_canals')} t={t} />}
                  </div>
                  <p className="text-xs text-[var(--ink-3)]">{m('note_canals')}</p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {bottlenecks.map((b) => {
                    const tone = b.riskFactor === 'Critico' ? 'rose' : b.riskFactor === 'Elevato' ? 'amber' : 'cyan';
                    return (
                      <div
                        key={b.canalName}
                        className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                          tone === 'rose'
                            ? 'bg-rose-500/10 border-rose-500/30'
                            : tone === 'amber'
                            ? 'bg-amber-500/10 border-amber-500/30'
                            : 'bg-[var(--ground)] border-[var(--rule)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs font-bold text-[var(--ink)]">{b.canalName}</strong>
                          <span
                            className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                              tone === 'rose' ? 'bg-rose-500/20 text-rose-300' : tone === 'amber' ? 'bg-amber-500/20 text-amber-300' : 'bg-cyan-500/20 text-cyan-300'
                            }`}
                          >
                            {m(RISK_KEY[b.riskFactor])}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-xs font-mono">
                          <MiniStat label={m('peakTransits')} value={`${b.peakHourlyTransits}/h`} />
                          <MiniStat label={m('saturationShort')} value={`${b.capacitySaturationPercent}%`} valueCls="text-cyan-400" />
                          <MiniStat label={m('speedLimit')} value={`${b.speedLimitKmh} km/h`} />
                        </div>
                        <p className="text-[10px] text-[var(--ink-2)] font-mono leading-tight bg-[var(--ground)]/60 p-2 rounded-lg border border-[var(--rule)]">
                          <strong>{m('tideSensitivity')}</strong> {b.tideSensitivity}
                        </p>
                      </div>
                    );
                  })}
                </div>
                <MethodBox
                  title={m('methodShortTitle')}
                  aside={m('exampleScenario')}
                  items={[
                    [m('method'), m('canalsMethod')],
                    [m('basisData'), m('canalsBasis')],
                  ]}
                />
              </div>

              <div className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <ThermometerSun className="w-4 h-4 text-amber-400" />
                    <h3 className="text-base font-bold text-[var(--ink)]">{m('heatTitle')}</h3>
                    <BasisBadge basis={heatStress.basis} note={m('note_heat')} t={t} />
                  </div>
                  <p className="text-xs text-[var(--ink-3)]">
                    {heatStress.baseAirTempC === null
                      ? loading
                        ? '…'
                        : m('heatNoMetar')
                      : m('heatBase', { temp: heatStress.baseAirTempC, rh: heatStress.baseHumidityPercent ?? '–', at: heatStress.baseHeatIndexC ?? '–' })}
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {heatStress.zones.map((z) => (
                    <div key={z.zoneName} className="p-3.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex flex-col justify-between gap-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-xs font-bold text-[var(--ink)]">{z.zoneName}</strong>
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold ${
                            z.heatStressCategory === 'Pericolo'
                              ? 'bg-rose-500/20 text-rose-300'
                              : z.heatStressCategory === 'Cautela Estrema'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/20 text-emerald-300'
                          }`}
                        >
                          {m(HEAT_KEY[z.heatStressCategory])}
                        </span>
                      </div>
                      <div className="flex items-baseline gap-2 font-mono">
                        <span className="text-xl font-bold text-amber-400">{z.perceivedPeakTempC}°C</span>
                        <span className="text-[10px] text-[var(--ink-3)]">
                          {m('heatZoneDelta', { d: z.satelliteLstArrayAnomalyC > 0 ? `+${z.satelliteLstArrayAnomalyC}` : z.satelliteLstArrayAnomalyC })}
                        </span>
                      </div>
                      <span className="text-[11px] text-[var(--ink-3)] font-sans">
                        {z.satelliteLstArrayAnomalyC < 0 ? m('heatCooler') : m('heatWarmer')}
                      </span>
                    </div>
                  ))}
                </div>
                <MethodBox
                  title={m('methodShortTitle')}
                  aside={m('heatUncertainty')}
                  items={[
                    [m('method'), m('heatMethod')],
                    [m('basisData'), m('heatBasis')],
                  ]}
                />
              </div>
            </div>
          </section>
        )}

        {/* ===================== METRICHE DI PIATTAFORMA & FEED ===================== */}
        {showPlatform && (
          <section className="flex flex-col gap-5">
            <SectionHeader icon={Layers} iconCls="text-purple-400" title={m('section3Title', { n: PLATFORM_CARDS.length })} aside={m('section3Aside')} />

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 text-xs">
              {(['all', ...SECTORS] as const).map((id) => {
                const count = id === 'all' ? PLATFORM_CARDS.length : PLATFORM_CARDS.filter((c) => c.sector === id).length;
                const active = platformSector === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPlatformSector(id)}
                    className={`px-3 py-1.5 rounded-xl font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-purple-600 text-white font-semibold shadow-md shadow-purple-600/20'
                        : 'bg-[var(--rule)]/40 text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]'
                    }`}
                  >
                    <span>{m(`sector_${id}`)}</span>
                    <span className={`text-[10px] font-mono px-1.5 rounded-full ${active ? 'bg-white/20 text-white' : 'bg-[var(--rule)] text-[var(--ink-3)]'}`}>{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {visibleCards.map((c) => {
                const cls = COLOR_CLASSES[c.color];
                const Icon = c.icon;
                const params = c.noteParams?.(metrics, fmt) ?? {};
                return (
                  <div key={c.id} className={`p-4 rounded-xl border bg-gradient-to-br ${cls.box} flex flex-col justify-between gap-2`}>
                    <div className={`flex items-center justify-between text-xs gap-2 ${cls.text}`}>
                      <span className="font-semibold flex items-center gap-1.5">
                        <Icon className={`w-4 h-4 ${cls.strong}`} />
                        {m(`card_${c.id}_title`)}
                      </span>
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${cls.badge}`}>{c.badge}</span>
                    </div>
                    <div className="flex items-baseline gap-2 flex-wrap">
                      <span className={`text-3xl font-mono font-extrabold ${cls.strong}`}>{fmt(c.value(metrics))}</span>
                      <span className={`text-xs font-mono ${cls.text}`}>{m(`card_${c.id}_unit`)}</span>
                    </div>
                    <p className="text-[11px] text-[var(--ink-2)] font-mono leading-tight">{m(`card_${c.id}_note`, params)}</p>
                  </div>
                );
              })}
              {visibleCards.length === 0 && <p className="text-xs font-mono text-[var(--ink-3)]">{m('noResults')}</p>}
            </div>
          </section>
        )}

        <MethodologySection m={m} />
      </main>

      <SiteFooter />
    </div>
  );
}
