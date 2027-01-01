'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  Bot,
  Box,
  Check,
  ChevronDown,
  Clock,
  Code2,
  Compass,
  Construction,
  Copy,
  Database,
  Download,
  Droplets,
  Globe,
  Layers,
  Map as MapIcon,
  MapPin,
  Navigation,
  Package,
  Palette,
  Radio,
  Route,
  Search,
  Share2,
  ShieldCheck,
  Ship,
  Sparkles,
  Sun,
  Terminal,
  Thermometer,
  TrendingDown,
  TrendingUp,
  Users,
  Waves,
  type LucideIcon,
} from 'lucide-react';
import { VeniceLagoonCanvas } from './VeniceLagoonCanvas';
import { FEATURE_COUNT, FEATURE_GROUPS, type FeatureGroup, type FeatureIcon } from '@/lib/features';
import { getFloodedGroundPercentage, getSirenTones } from '@/lib/flood';
import { MOSE_THRESHOLD_CM } from '@/lib/tideCurve';
import { formatSignedCm } from '@/lib/time';
import { INSTAGRAM_URL, SITE_URL, SOURCE_CODE_URL } from '@/lib/site';
import { SITE_UPDATED_DATE } from '@/lib/seo';
import { GUIDE_PATHS, placePath } from '@/lib/guides/paths';
import { DAME_SERVICES } from '@/lib/dameServices';
import { usePreference, writePreference } from '@/lib/localPreference';
import type { TideResponse } from '@/lib/contracts/tide';
import type { AnprResidentsPayload } from '@/lib/anprResidents';

export interface LandingLocaleStrings {
  landing: Record<string, string>;
  featuresPage: Record<string, string>;
  footerNotice: string;
  switchLanguage: string;
}

export interface LandingI18nBundle {
  it: LandingLocaleStrings;
  en: LandingLocaleStrings;
}

export interface LandingResidentsSnapshot {
  latestYear: number;
  latestCount: number;
  peakYear: number;
  peakCount: number;
  peakDeltaPct: number;
  officialMonth: number | null;
  officialYear: number;
  officialCount: number;
  sparklinePoints: [number, number][];
}

export interface LandingExternalSource {
  name: string;
  portal: string;
  url: string;
}

export interface LandingPageProps {
  layerCount: number;
  datasetCount: number;
  residentsSnapshot: LandingResidentsSnapshot;
  externalSources: LandingExternalSource[];
  i18n: LandingI18nBundle;
}

const LANGUAGE_KEY = 'vod_language';
const MCP_ENDPOINT = `${SITE_URL}/api/mcp`;

const MONTH_NAMES_IT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
const MONTH_NAMES_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function interpolate(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  let out = template;
  for (const [k, v] of Object.entries(params)) {
    out = out.replace(new RegExp(`{${k}}`, 'g'), String(v));
  }
  return out;
}

/**
 * Card Bento in vetro scuro lagunare con spotlight radiale che segue il puntatore.
 * Cache del rect su pointerenter -> zero forced reflow durante pointermove.
 */
function BentoCard({
  children,
  className = '',
  accent = 'cyan',
}: {
  children: React.ReactNode;
  className?: string;
  accent?: 'cyan' | 'teal' | 'amber' | 'sky';
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const rectRef = useRef<{ left: number; top: number } | null>(null);

  const handlePointerEnter = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    rectRef.current = { left: r.left, top: r.top };
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    const rect = rectRef.current;
    if (!el || !rect) return;
    el.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    el.style.setProperty('--my', `${e.clientY - rect.top}px`);
  }, []);

  const handlePointerLeave = useCallback(() => {
    rectRef.current = null;
  }, []);

  const spotlightColor =
    accent === 'amber'
      ? 'rgba(245, 158, 11, 0.14)'
      : accent === 'teal'
        ? 'rgba(45, 212, 191, 0.15)'
        : accent === 'sky'
          ? 'rgba(56, 189, 248, 0.14)'
          : 'rgba(56, 189, 248, 0.16)';

  const topLineGradient =
    accent === 'amber'
      ? 'from-transparent via-amber-400/40 to-transparent'
      : accent === 'teal'
        ? 'from-transparent via-teal-400/40 to-transparent'
        : 'from-transparent via-cyan-400/45 to-transparent';

  return (
    <div
      ref={ref}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`group/bento relative overflow-hidden rounded-3xl border border-slate-300/[0.10] bg-[#091422]/80 backdrop-blur-xl shadow-[0_24px_70px_-28px_rgba(0,0,0,0.85)] transition-colors duration-300 hover:border-cyan-400/30 ${className}`}
    >
      {/* Linea speculare superiore */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r ${topLineGradient} opacity-70 group-hover/bento:opacity-100 transition-opacity`}
      />
      {/* Spotlight radiale dinamico sul puntatore */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 group-hover/bento:opacity-100 transition-opacity duration-300"
        style={{
          background: `radial-gradient(460px circle at var(--mx, 50%) var(--my, 35%), ${spotlightColor}, transparent 68%)`,
        }}
      />
      <div className="relative z-10 h-full flex flex-col">{children}</div>
    </div>
  );
}

type McpTabId = 'plan_trip' | 'flood_simulation' | 'residents_history';
type FeatureTabId = 'featured' | FeatureGroup['id'];

const FEATURE_ICONS: Record<FeatureIcon, LucideIcon> = {
  route: Route,
  radio: Radio,
  navigation: Navigation,
  anchor: Anchor,
  palette: Palette,
  ship: Ship,
  waves: Waves,
  droplets: Droplets,
  search: Search,
  mapPin: MapPin,
  clock: Clock,
  layers: Layers,
  sun: Sun,
  box: Box,
  thermometer: Thermometer,
  share: Share2,
  chart: BarChart3,
  users: Users,
  construction: Construction,
  download: Download,
  activity: Activity,
  code: Code2,
  bot: Bot,
  package: Package,
  shield: ShieldCheck,
  alert: AlertTriangle,
};

const FEATURED_FEATURE_IDS = ['planner', 'civic', 'globalSearch', 'timeline', 'view3d', 'export'] as const;

const ALL_FEATURES_WITH_GROUP = FEATURE_GROUPS.flatMap((group) =>
  group.features.map((feat) => ({ ...feat, groupId: group.id }))
);

const FEATURED_FEATURES = FEATURED_FEATURE_IDS.map((id) =>
  ALL_FEATURES_WITH_GROUP.find((f) => f.id === id)
).filter((f): f is (typeof ALL_FEATURES_WITH_GROUP)[number] => Boolean(f));

const MCP_SNIPPETS: Record<McpTabId, { tool: string; args: string; response: string }> = {
  plan_trip: {
    tool: 'plan_trip',
    args: '{ "from": "Ferrovia", "to": "San Marco", "mode": "fastest" }',
    response: `{
  "minutes": 26,
  "lines": ["ACTV Linea 2"],
  "depart": "10:12",
  "arrive": "10:38",
  "estimatedEur": 9.5,
  "vodUrl": "${SITE_URL}/map?open=planner&..."
}`,
  },
  flood_simulation: {
    tool: 'flood_simulation',
    args: '{ "levelCm": 115, "place": "Piazza San Marco" }',
    response: `{
  "levelCm": 115,
  "floodedHistoricCentrePercent": 21.8,
  "sirenTones": 2,
  "mose": "Soglia attivazione (>= +110 cm)",
  "vodUrl": "${SITE_URL}/map?open=tide&marea=115"
}`,
  },
  residents_history: {
    tool: 'get_dataset',
    args: '{ "id": "anpr_residents" }',
    response: `{
  "historicCentreEstimate": 47082,
  "uncertaintyMargin": 70,
  "latestOfficialMonthly": 47117,
  "source": "ANPR + Comune di Venezia",
  "vodUrl": "${SITE_URL}/residenti"
}`,
  },
};

export function LandingPage({
  layerCount,
  datasetCount,
  residentsSnapshot,
  externalSources,
  i18n,
}: LandingPageProps) {
  const storedLang = usePreference(LANGUAGE_KEY, 'it');
  const language: 'it' | 'en' = storedLang === 'en' ? 'en' : 'it';

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const toggleLanguage = useCallback(() => {
    writePreference(LANGUAGE_KEY, language === 'it' ? 'en' : 'it');
  }, [language]);

  const bundle = i18n[language];
  const l = useCallback(
    (key: string, params?: Record<string, string | number>) =>
      interpolate(bundle.landing[key] ?? i18n.it.landing[key] ?? key, params),
    [bundle, i18n]
  );
  const fp = useCallback(
    (key: string) => bundle.featuresPage[key] ?? i18n.it.featuresPage[key] ?? key,
    [bundle, i18n]
  );

  const locale = language === 'en' ? 'en-GB' : 'it-IT';

  // Dati live idratati in background dopo il primo paint per non allungare la catena critica
  const [tideCm, setTideCm] = useState<number | null>(null);
  const [tideTrend, setTideTrend] = useState<'IN_AUMENTO' | 'IN_CALO' | 'STABILE' | null>(null);
  const [anprData, setAnprData] = useState<AnprResidentsPayload | null>(null);

  const [simCm, setSimCm] = useState<number>(110);
  const [mcpTab, setMcpTab] = useState<McpTabId>('plan_trip');
  const [copiedMcp, setCopiedMcp] = useState(false);
  const [featureTab, setFeatureTab] = useState<FeatureTabId>('featured');

  useEffect(() => {
    const controller = new AbortController();

    const fetchLiveTelemetry = () => {
      fetch('/api/tide', { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload: TideResponse | null) => {
          if (!payload?.data?.reference) return;
          setTideCm(payload.data.reference.levelCm);
          setTideTrend(payload.data.trend);
        })
        .catch(() => { });

      fetch('/api/anpr-residenti', { signal: controller.signal })
        .then((res) => (res.ok ? res.json() : null))
        .then((payload: AnprResidentsPayload | null) => {
          if (!payload?.estimate) return;
          setAnprData(payload);
        })
        .catch(() => { });
    };

    let idleId = 0;
    let timerId = 0;
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(fetchLiveTelemetry, { timeout: 900 });
    } else {
      timerId = globalThis.setTimeout(fetchLiveTelemetry, 400) as unknown as number;
    }

    return () => {
      controller.abort();
      if (idleId && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId) {
        globalThis.clearTimeout(timerId);
      }
    };
  }, []);

  const handleCopyMcp = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(MCP_ENDPOINT);
      setCopiedMcp(true);
      window.setTimeout(() => setCopiedMcp(false), 2200);
    } catch {
      setCopiedMcp(false);
    }
  }, []);

  // Metriche residenti reali
  const liveResidentsTarget = anprData?.estimate.estimatedResidents ?? residentsSnapshot.officialCount;
  const isEstimate = Boolean(anprData?.estimate);
  const officialMonth = anprData?.latestMonthly?.month ?? residentsSnapshot.officialMonth;
  const officialYear = anprData?.latestMonthly?.year ?? residentsSnapshot.officialYear;
  const officialMonthLabel = officialMonth
    ? `${(language === 'en' ? MONTH_NAMES_EN : MONTH_NAMES_IT)[officialMonth - 1]} ${officialYear}`
    : `${residentsSnapshot.latestYear}`;
  const officialMonthlyCount = anprData?.latestMonthly?.historicCentre ?? residentsSnapshot.officialCount;
  const peakPct = Math.round(residentsSnapshot.peakDeltaPct).toLocaleString(locale);

  // Sparkline 1871–2025 dalla serie storica reale passata dal server
  const sparkline = useMemo(() => {
    const pts = residentsSnapshot.sparklinePoints;
    const minYear = pts[0][0];
    const maxYear = pts[pts.length - 1][0];
    const maxVal = 185000;
    const w = 360;
    const h = 104;
    const padTop = 10;
    const padBottom = 8;

    const coords = pts.map(([year, value]) => {
      const x = ((year - minYear) / (maxYear - minYear)) * w;
      const y = padTop + (1 - value / maxVal) * (h - padTop - padBottom);
      return { x, y, year, value };
    });

    const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const area = `${line} L${w},${h} L0,${h} Z`;
    const peakPoint = coords.reduce((best, cur) => (cur.value > best.value ? cur : best), coords[0]);
    const lastPoint = coords[coords.length - 1];
    return { w, h, line, area, peakPoint, lastPoint };
  }, [residentsSnapshot.sparklinePoints]);

  // Calcoli reali del mini-simulatore marea
  const simFloodedPct = getFloodedGroundPercentage(simCm);
  const simSirens = getSirenTones(simCm);
  const simMose = simCm >= MOSE_THRESHOLD_CM;
  const waterFillPct = Math.max(12, Math.min(86, ((simCm - 40) / 130) * 100));

  const guideLang = language === 'en' ? 'en' : 'it';
  const guideLinks = useMemo(
    () => [
      {
        href: placePath(guideLang, guideLang === 'en' ? 'marco-polo-airport' : 'aeroporto-marco-polo'),
        label: l('guideLinkAirport'),
      },
      { href: GUIDE_PATHS.vaporetti[guideLang], label: l('guideLinkVaporetti') },
      { href: GUIDE_PATHS.tide[guideLang], label: l('guideLinkTide') },
      {
        href: placePath(guideLang, guideLang === 'en' ? 'st-marks-square' : 'piazza-san-marco'),
        label: l('guideLinkSanMarco'),
      },
      { href: GUIDE_PATHS.faq[guideLang], label: l('guideLinkFaq') },
    ],
    [guideLang, l]
  );

  const guidesHubHref = GUIDE_PATHS.hub[guideLang];
  const tideGuideHref = GUIDE_PATHS.tide[guideLang];
  const vaporettiGuideHref = GUIDE_PATHS.vaporetti[guideLang];
  const gettingToHref = GUIDE_PATHS.gettingTo[guideLang];

  const activeSnippet = MCP_SNIPPETS[mcpTab];

  const visibleFeatures = useMemo(() => {
    if (featureTab === 'featured') return FEATURED_FEATURES;
    const group = FEATURE_GROUPS.find((g) => g.id === featureTab);
    return group ? group.features.map((feat) => ({ ...feat, groupId: group.id })) : FEATURED_FEATURES;
  }, [featureTab]);

  return (
    <div className="min-h-screen shrink-0 w-full bg-[#050b13] text-[#f0f6fc] select-text overflow-x-clip relative selection:bg-cyan-500/30 selection:text-cyan-100">
      {/* Atmosfera radiale lagunare fissa di sfondo */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div
          className="absolute -top-48 left-1/2 -translate-x-1/2 w-[1100px] h-[640px] rounded-full opacity-55 blur-3xl"
          style={{
            background:
              'radial-gradient(ellipse at center, rgba(14, 165, 233, 0.22) 0%, rgba(20, 184, 166, 0.09) 42%, rgba(5, 11, 19, 0) 74%)',
          }}
        />
        <div
          className="absolute top-[42%] -right-40 w-[560px] h-[560px] rounded-full opacity-35 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(45, 212, 191, 0.16) 0%, rgba(5, 11, 19, 0) 70%)',
          }}
        />
        <div
          className="absolute bottom-0 -left-40 w-[520px] h-[520px] rounded-full opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, rgba(245, 158, 11, 0.12) 0%, rgba(5, 11, 19, 0) 70%)',
          }}
        />
      </div>

      {/* NAVBAR VETRO SCURO */}
      <header className="sticky top-0 z-40 border-b border-slate-300/[0.08] bg-[#050b13]/75 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            title="VOD – Venice Open Data Home"
            className="flex items-center gap-2.5 group shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#051126] ring-1 ring-cyan-400/30 flex items-center justify-center shadow-[0_0_24px_rgba(56,189,248,0.22)] group-hover:scale-105 transition-transform overflow-hidden">
              <Image
                src="/logo-mark.png"
                alt="VOD – Venice Open Data"
                width={36}
                height={36}
                priority
                className="w-full h-full object-cover"
              />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-sm sm:text-base tracking-tight text-white block">Venice Open Data</span>
              <span className="text-[10px] font-mono text-slate-400 tracking-wide uppercase block">{l('navTagline')}</span>
            </div>
          </Link>

          <nav aria-label="Navigazione principale" className="hidden lg:flex items-center gap-1 text-xs font-mono text-slate-300">
            {[
              // { href: '/map', label: l('navMap'), title: l('heroCtaMap') },
              { href: '/features', label: l('navFeatures'), title: l('closingCtaFeatures') },
              { href: '/domandime', label: l('navDomandime'), title: l('dameBannerTitle') },
              { href: '/residenti', label: l('navResidents'), title: l('heroCtaResidents') },
              { href: tideGuideHref, label: l('navTide'), title: l('tideGuideLink') },
              { href: '/metrics', label: l('navMetrics'), title: l('metricsCardCta') },
              { href: '/sources', label: l('navSources'), title: l('trust1Link') },
              { href: '/mcp', label: l('navMcp'), title: l('mcpDocsCta') },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                title={item.title}
                className="px-3 py-1.5 rounded-lg hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLanguage}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono font-semibold text-slate-200 bg-white/[0.05] hover:bg-white/[0.10] border border-slate-300/[0.10] transition-colors cursor-pointer"
              title={bundle.switchLanguage}
            >
              <Globe className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
              <span>{language.toUpperCase()}</span>
            </button>

            <Link
              href="/map"
              title={l('heroCtaMap')}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 rounded-xl text-xs font-semibold text-[#04101a] bg-gradient-to-r from-cyan-300 via-sky-300 to-teal-300 hover:brightness-110 shadow-[0_0_28px_rgba(56,189,248,0.32)] transition-all active:scale-[0.98]"
            >
              <span>{l('navOpenMap')}</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* HERO CINEMATOGRAFICO CON ISOLE OSM REALI */}
        <section className="relative overflow-hidden">
          {/* Tela di Venezia reale sullo sfondo dell'Hero */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-75">
            <VeniceLagoonCanvas variant="hero" />
            <div className="absolute inset-0 bg-gradient-to-b from-[#050b13]/70 via-[#050b13]/45 to-[#050b13]" />
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_20%,#050b13_86%)]" />
          </div>

          {/* Fascia d'acqua ondulata animata in basso (all'altezza delle 4 card) */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 z-[2] flex flex-col">
            <div className="relative w-full h-14 sm:h-16 overflow-hidden">
              {/* Onda posteriore più lenta */}
              <svg
                viewBox="0 0 1200 64"
                preserveAspectRatio="none"
                className="vod-wave-back absolute left-0 bottom-0 w-[200%] h-full"
              >
                <path
                  d="M0 32 Q75 12 150 32 T300 32 T450 32 T600 32 T750 32 T900 32 T1050 32 T1200 32 L1200 64 L0 64 Z"
                  fill="rgba(14, 64, 104, 0.45)"
                />
                <path
                  d="M0 32 Q75 12 150 32 T300 32 T450 32 T600 32 T750 32 T900 32 T1050 32 T1200 32"
                  fill="none"
                  stroke="rgba(56, 189, 248, 0.34)"
                  strokeWidth="1.5"
                />
              </svg>
              {/* Onda anteriore con cresta luminosa ciano */}
              <svg
                viewBox="0 0 1200 64"
                preserveAspectRatio="none"
                className="vod-wave-front absolute left-0 bottom-0 w-[200%] h-full"
              >
                <path
                  d="M0 38 Q100 18 200 38 T400 38 T600 38 T800 38 T1000 38 T1200 38 L1200 64 L0 64 Z"
                  fill="#082138"
                />
                <path
                  d="M0 38 Q100 18 200 38 T400 38 T600 38 T800 38 T1000 38 T1200 38"
                  fill="none"
                  stroke="rgba(103, 232, 249, 0.55)"
                  strokeWidth="1.8"
                />
              </svg>
            </div>
            <div className="w-full h-24 sm:h-28 -mt-px bg-gradient-to-b from-[#082138] to-[#0a2d4c]" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-24 pb-12 sm:pb-16">
            <div className="max-w-4xl mx-auto text-center flex flex-col items-center">
              {/* Pill telemetria live */}
              <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full border border-cyan-400/25 bg-[#091422]/85 backdrop-blur-md text-[11px] sm:text-xs font-mono text-cyan-200 shadow-[0_0_32px_rgba(56,189,248,0.16)] mb-7">
                <span className="relative flex h-2 w-2">
                  <span className="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <span>{l('heroBadgeLive')}</span>
                {tideCm !== null && (
                  <>
                    <span className="text-slate-600">|</span>
                    <span className="text-white font-semibold tabular-nums">{formatSignedCm(tideCm)}</span>
                  </>
                )}
              </div>

              <h1 className="relative text-[3.25rem] sm:text-[5.75rem] lg:text-[5.75rem] font-bold tracking-[-0.035em] leading-[1.04] text-white mb-6">
                <span className="relative z-10 block drop-shadow-[0_6px_22px_rgba(0,0,0,0.55)]">
                  {l('heroTitleLead')}
                </span>{' '}
                <span className="relative inline-block mt-[-0.06em] px-4 sm:px-7 pt-[0.14em] pb-[0.12em]">
                  <span aria-hidden="true" className="vod-water-body pointer-events-none absolute inset-x-0 top-[0.10em] bottom-0" />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[0.28em] overflow-hidden"
                    style={{
                      maskImage: 'linear-gradient(90deg, transparent 0%, black 14%, black 86%, transparent 100%)',
                      WebkitMaskImage: 'linear-gradient(90deg, transparent 0%, black 14%, black 86%, transparent 100%)',
                    }}
                  >
                    <svg viewBox="0 0 600 40" preserveAspectRatio="none" className="vod-wave-back absolute left-0 top-0 w-[200%] h-full">
                      <path d="M0 18 Q 37.5 6 75 18 T 150 18 T 225 18 T 300 18 T 375 18 T 450 18 T 525 18 T 600 18 L 600 40 L 0 40 Z" fill="rgba(14, 165, 233, 0.22)" />
                      <path d="M0 18 Q 37.5 6 75 18 T 150 18 T 225 18 T 300 18 T 375 18 T 450 18 T 525 18 T 600 18" fill="none" stroke="rgba(125, 211, 252, 0.55)" strokeWidth="1.6" />
                    </svg>
                    <svg viewBox="0 0 600 40" preserveAspectRatio="none" className="vod-wave-front absolute left-0 top-0 w-[200%] h-full">
                      <path d="M0 22 Q 50 10 100 22 T 200 22 T 300 22 T 400 22 T 500 22 T 600 22 L 600 40 L 0 40 Z" fill="rgba(45, 212, 191, 0.16)" />
                      <path d="M0 22 Q 50 10 100 22 T 200 22 T 300 22 T 400 22 T 500 22 T 600 22" fill="none" stroke="rgba(165, 243, 252, 0.85)" strokeWidth="1.8" />
                    </svg>
                  </span>
                  <span className="vod-submerged-text relative z-10 block">
                    {l('heroTitleAccent')}
                  </span>
                  <span aria-hidden="true" className="vod-water-caustics pointer-events-none absolute inset-x-2 top-[0.14em] bottom-0 z-20" />
                </span>
              </h1>

              <p className="text-sm sm:text-lg text-slate-300/90 max-w-2xl leading-relaxed mb-9 font-normal">
                {l('heroSubtitle')}
              </p>

              {/* CTA Principali */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto mb-14">
                <Link
                  href="/map"
                  title={l('heroCtaMap')}
                  className="group w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-[#04101a] bg-gradient-to-r from-cyan-300 via-sky-300 to-teal-300 hover:brightness-110 shadow-[0_12px_40px_-8px_rgba(56,189,248,0.55)] transition-all active:scale-[0.99]"
                >
                  <Compass className="w-4 h-4 sm:w-5 sm:h-5" aria-hidden />
                  <span>{l('heroCtaMap')}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link>

                <Link
                  href="/residenti"
                  title={l('resCardCta')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm sm:text-base font-semibold text-slate-100 bg-[#0b1829]/80 hover:bg-[#102238] border border-slate-300/[0.14] hover:border-cyan-400/35 backdrop-blur-md transition-all"
                >
                  <Users className="w-4 h-4 text-cyan-300" aria-hidden />
                  <span>{l('heroCtaResidents')}</span>
                </Link>
              </div>
            </div>

            {/* Barra telemetrica a 4 colonne (semantic <dl>) */}
            <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 max-w-5xl mx-auto">
              <Link
                href={tideGuideHref}
                title={`${l('statTideLabel')} – ${l('tideGuideLink')}`}
                className="group rounded-2xl border border-slate-300/[0.10] bg-[#091422]/75 hover:border-cyan-400/35 backdrop-blur-xl px-4 py-3.5 transition-all flex flex-col gap-1"
              >
                <dt className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{l('statTideLabel')}</span>
                  <Waves className="w-3.5 h-3.5 text-cyan-400" aria-hidden />
                </dt>
                <dd className="flex items-baseline gap-2">
                  <span className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                    {tideCm !== null ? formatSignedCm(tideCm) : l('statTideFallback')}
                  </span>
                  {tideTrend === 'IN_AUMENTO' && <TrendingUp className="w-3.5 h-3.5 text-amber-400" aria-hidden />}
                  {tideTrend === 'IN_CALO' && <TrendingDown className="w-3.5 h-3.5 text-cyan-400" aria-hidden />}
                </dd>
                <dd className="text-[11px] font-mono text-slate-400/90 group-hover:text-cyan-300 transition-colors">
                  {l('statTideSub')}
                </dd>
              </Link>

              <Link
                href="/residenti"
                title={`${l('statResidentsLabel')} – ${l('resCardCta')}`}
                className="group rounded-2xl border border-slate-300/[0.10] bg-[#091422]/75 hover:border-amber-400/35 backdrop-blur-xl px-4 py-3.5 transition-all flex flex-col gap-1"
              >
                <dt className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{l('statResidentsLabel')}</span>
                  <Users className="w-3.5 h-3.5 text-amber-300" aria-hidden />
                </dt>
                <dd className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">
                  {isEstimate ? '~' : ''}
                  {liveResidentsTarget.toLocaleString(locale)}
                </dd>
                <dd className="text-[11px] font-mono text-slate-400/90 group-hover:text-amber-300 transition-colors">
                  {l('statResidentsSub')}
                </dd>
              </Link>

              <Link
                href="/layers"
                title={`${l('statLayersLabel')} – ${l('metricsLayersLink')}`}
                className="group rounded-2xl border border-slate-300/[0.10] bg-[#091422]/75 hover:border-teal-400/35 backdrop-blur-xl px-4 py-3.5 transition-all flex flex-col gap-1"
              >
                <dt className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{l('statLayersLabel')}</span>
                  <Layers className="w-3.5 h-3.5 text-teal-300" aria-hidden />
                </dt>
                <dd className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">{layerCount}</dd>
                <dd className="text-[11px] font-mono text-slate-400/90 group-hover:text-teal-300 transition-colors">
                  {l('statLayersSub')}
                </dd>
              </Link>

              <Link
                href="/mcp"
                title={`${l('statDatasetsLabel')} – ${l('mcpDocsCta')}`}
                className="group rounded-2xl border border-slate-300/[0.10] bg-[#091422]/75 hover:border-sky-400/35 backdrop-blur-xl px-4 py-3.5 transition-all flex flex-col gap-1"
              >
                <dt className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span>{l('statDatasetsLabel')}</span>
                  <Bot className="w-3.5 h-3.5 text-sky-300" aria-hidden />
                </dt>
                <dd className="text-xl sm:text-2xl font-bold font-mono tabular-nums text-white">{datasetCount}</dd>
                <dd className="text-[11px] font-mono text-slate-400/90 group-hover:text-sky-300 transition-colors">
                  {l('statDatasetsSub')}
                </dd>
              </Link>
            </dl>

            {/* Indice rapido di navigazione sezioni (Table of Contents) */}
            <nav
              aria-label={l('tocLabel')}
              className="mt-6 max-w-5xl mx-auto flex flex-wrap items-center justify-center gap-2 text-[11px] font-mono text-slate-400"
            >
              <span className="text-slate-500 mr-1">{l('tocLabel')}:</span>
              <a href="#moduli" title={l('tocModules')} className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] hover:text-cyan-300 border border-slate-300/[0.08] transition-colors">
                {l('tocModules')}
              </a>
              <a href="#features" title={l('tocFeatures')} className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] hover:text-cyan-300 border border-slate-300/[0.08] transition-colors">
                {l('tocFeatures')}
              </a>
              <a href="#about" title={l('tocSources')} className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] hover:text-cyan-300 border border-slate-300/[0.08] transition-colors">
                {l('tocSources')}
              </a>
              <a href="#faq" title={l('tocFaq')} className="px-2.5 py-1 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] hover:text-cyan-300 border border-slate-300/[0.08] transition-colors">
                {l('tocFaq')}
              </a>
            </nav>
          </div>
        </section>

        {/* BANNER FULL-WIDTH 100% PER DAME (121 SERVIZI DI VENEZIA) */}
        <section
          aria-label={l('dameBannerTitle')}
          className="relative w-full -mt-px overflow-hidden border-b border-cyan-400/30 bg-gradient-to-b from-[#0a2d4c] via-[#0d3d64] to-[#114e78]"
        >
          {/* Bagliore radiale discreto solo in basso, così non crea tagli sul bordo superiore */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-28 right-1/4 w-[480px] h-[240px] rounded-full bg-cyan-400/14 blur-3xl"
          />

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            {/* Sinistra: contatore 121 in evidenza + brand DaMe + descrizione + pillole */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7 min-w-0">
              {/* Blocco numero 121 servizi */}
              <div className="shrink-0 flex sm:flex-col items-baseline sm:items-center justify-center gap-2 sm:gap-0.5 px-5 py-3.5 rounded-2xl bg-[#22d3ee]/14 border border-[#67e8f9]/40 shadow-lg shadow-black/30 w-max">
                <span className="text-4xl sm:text-5xl font-black font-mono tabular-nums tracking-tight text-[#67e8f9] leading-none">
                  {DAME_SERVICES.length}
                </span>
                <span className="text-[11px] font-mono uppercase tracking-[0.16em] text-white/90 font-semibold">
                  {l('dameBannerCountLabel')}
                </span>
              </div>

              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex items-center gap-3 flex-wrap">
                  <span
                    className="text-4xl sm:text-5xl font-bold tracking-[-0.03em] text-white leading-none"
                    style={{ fontFamily: "'Titillium Web', 'Segoe UI', var(--font-display), sans-serif" }}
                  >
                    Doman<span className="text-[#67e8f9] font-semibold">dime</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-mono font-semibold bg-white/12 border border-white/25 text-[#e0f2fe]">
                    <Compass className="w-3 h-3 text-[#67e8f9]" aria-hidden />
                    <span>{l('dameBannerBadge')}</span>
                  </span>
                </div>

                <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white leading-snug">
                  {l('dameBannerTitle')}
                </h2>

                <p className="text-xs sm:text-sm text-white/80 leading-relaxed max-w-2xl">
                  {l('dameBannerDesc', { n: DAME_SERVICES.length })}
                </p>

                <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                  {[
                    l('dameBannerTag1'),
                    l('dameBannerTag2'),
                    l('dameBannerTag3'),
                    l('dameBannerTag4'),
                  ].map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full text-[11px] font-mono bg-white/10 border border-white/20 text-white/90"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Destra: CTA principale */}
            <div className="flex items-center shrink-0">
              <Link
                href="/domandime"
                title={l('dameBannerCta', { n: DAME_SERVICES.length })}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#22d3ee] hover:bg-[#67e8f9] text-[#051529] text-sm font-bold shadow-lg shadow-black/25 transition-all whitespace-nowrap"
              >
                <Search className="w-4 h-4 stroke-[2.2]" aria-hidden />
                <span>{l('dameBannerCta', { n: DAME_SERVICES.length })}</span>
                <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
            </div>
          </div>
        </section>

        {/* BENTO GRID ASIMMETRICA */}
        <section id="moduli" className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24 scroll-mt-20">
          <div className="max-w-2xl mb-10 sm:mb-12">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-cyan-300 mb-3">
              <Sparkles className="w-3.5 h-3.5" aria-hidden />
              {l('bentoEyebrow')}
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white mb-3">{l('bentoTitle')}</h2>
            <p className="text-sm sm:text-base text-slate-400 leading-relaxed">{l('bentoSubtitle')}</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            {/* CARD 1 (7 col): MAPPA INTERATTIVA LIVE CON TELA OSM REALE */}
            <BentoCard accent="cyan" className="lg:col-span-7 p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-400/25">
                  <MapIcon className="w-3.5 h-3.5" aria-hidden />
                  {l('mapCardBadge')}
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-emerald-300">
                  <Radio className="w-3.5 h-3.5 motion-safe:animate-pulse" aria-hidden />
                  ACTV · AIS · VCE
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">
                {l('mapCardTitle', { n: layerCount })}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed mb-5 max-w-xl">
                {l('mapCardDesc')}
              </p>

              {/* Radar live autentico con le 121 isole OSM di Venezia */}
              <div className="relative rounded-2xl border border-cyan-400/15 bg-[#050d18] overflow-hidden h-56 sm:h-64 mb-5">
                <VeniceLagoonCanvas variant="card" />
                <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#050b13]/80 border border-slate-300/10 backdrop-blur-md text-[10px] font-mono text-slate-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
                  <span>45.4371° N · 12.3326° E</span>
                </div>
                <Link
                  href="/map"
                  title={l('mapCardCta')}
                  aria-label={l('mapCardCta')}
                  className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-cyan-400/15 hover:bg-cyan-400/25 text-cyan-200 border border-cyan-400/35 backdrop-blur-md text-xs font-mono font-semibold transition-all"
                >
                  <span>{l('mapCardCta')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden />
                </Link>
              </div>

              {/* Ricerca rapida sulla mappa + WebMCP Declarative API */}
              <form
                action="/map"
                method="get"
                toolname="search_venice_map"
                tooldescription="Search a Venice ACTV waterbus stop, street (calle), historic house number (civico), or landmark on the interactive VOD map"
                toolautosubmit="true"
                className="mb-4 flex items-center gap-2"
              >
                <input type="hidden" name="open" value="search" />
                <label htmlFor="vod-map-search" className="sr-only">
                  {l('mapSearchLabel')}
                </label>
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400"
                    aria-hidden
                  />
                  <input
                    id="vod-map-search"
                    type="search"
                    name="q"
                    required
                    placeholder={l('mapSearchPlaceholder')}
                    toolparamdescription="Place name, ACTV stop, street (calle) or Venetian house number to search on the map"
                    className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#050d18] border border-slate-300/[0.12] focus:border-cyan-400/50 focus:outline-none text-xs sm:text-sm text-white placeholder:text-slate-500"
                  />
                </div>
                <button
                  type="submit"
                  className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold text-cyan-200 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-400/35 transition-colors cursor-pointer"
                >
                  <span>{l('mapSearchSubmit')}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                </button>
              </form>

              {/* Preset rapidi con deep link diretto su /map */}
              <div className="mt-auto flex flex-wrap gap-2">
                {[
                  { href: '/map?layers=vaporetti_realtime,vaporetti_live,rotte_actv', label: l('mapPresetTransit') },
                  { href: '/map?preset=acqua-alta', label: l('mapPresetTide') },
                  { href: '/map?open=planner', label: l('mapPresetPlanner') },
                  { href: '/map?preset=citta', label: l('mapPresetCity') },
                ].map((preset) => (
                  <Link
                    key={preset.href}
                    href={preset.href}
                    title={`${l('mapCardBadge')}: ${preset.label}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono text-slate-200 bg-white/[0.04] hover:bg-cyan-500/15 hover:text-cyan-200 border border-slate-300/[0.10] hover:border-cyan-400/35 transition-all"
                  >
                    <span>{preset.label}</span>
                    <ArrowRight className="w-3 h-3 opacity-60" aria-hidden />
                  </Link>
                ))}
              </div>
            </BentoCard>

            {/* CARD 2 (5 col): CONTATORE RESIDENTI 1871–2026 + SPARKLINE REALE */}
            <BentoCard accent="amber" className="lg:col-span-5 p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-amber-300 bg-amber-500/10 border border-amber-400/25">
                  <Users className="w-3.5 h-3.5" aria-hidden />
                  {l('resCardBadge')}
                </span>
                <span className="text-[11px] font-mono text-slate-400 tabular-nums">ANPR + Comune</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">{l('resCardTitle')}</h3>
              <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed mb-5">{l('resCardDesc')}</p>

              {/* Display stile contatore San Bortolo */}
              <div className="rounded-2xl border border-amber-400/20 bg-[#050c16] p-4 sm:p-5 mb-4">
                <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-1.5">
                  <span>{l('resCardEstimateTag')}</span>
                  {anprData?.estimate && (
                    <span className="text-amber-300/90 tabular-nums">±{anprData.estimate.uncertaintyMargin}</span>
                  )}
                </div>
                <div className="text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight text-amber-300 drop-shadow-[0_0_24px_rgba(245,158,11,0.32)]">
                  {isEstimate ? '~' : ''}
                  {liveResidentsTarget.toLocaleString(locale)}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-400">
                  <span>
                    {l('resCardOfficialTag', {
                      month: officialMonthLabel,
                      n: officialMonthlyCount.toLocaleString(locale),
                    })}
                  </span>
                  <span className="text-rose-300/90">
                    {l('resCardPeakTag', {
                      pct: peakPct,
                      peak: residentsSnapshot.peakCount.toLocaleString(locale),
                    })}
                  </span>
                </div>

                {/* Curva storica reale 1871–2025 */}
                <div className="mt-4 pt-3 border-t border-slate-300/[0.08]">
                  <svg
                    viewBox={`0 0 ${sparkline.w} ${sparkline.h}`}
                    className="w-full h-24 overflow-visible"
                    role="img"
                    aria-label="Serie storica residenti Centro Storico 1871–2025"
                  >
                    <defs>
                      <linearGradient id="landingResArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.34" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>
                    <path d={sparkline.area} fill="url(#landingResArea)" />
                    <path
                      d={sparkline.line}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx={sparkline.peakPoint.x}
                      cy={sparkline.peakPoint.y}
                      r="3.2"
                      fill="#f8fafc"
                      stroke="#fbbf24"
                      strokeWidth="1.5"
                    />
                    <text
                      x={sparkline.peakPoint.x + 6}
                      y={sparkline.peakPoint.y + 4}
                      fill="#cbd5e1"
                      fontSize="9.5"
                      fontFamily="DM Mono, monospace"
                    >
                      1951 · 174.808
                    </text>
                    <circle
                      cx={sparkline.lastPoint.x}
                      cy={sparkline.lastPoint.y}
                      r="3.6"
                      fill="#fbbf24"
                      stroke="#050c16"
                      strokeWidth="1.5"
                    />
                  </svg>
                  <div className="flex justify-between text-[10px] font-mono text-slate-500 mt-1">
                    <span>1871</span>
                    <span>1951</span>
                    <span>{residentsSnapshot.latestYear}</span>
                  </div>
                </div>
              </div>

              <div className="mt-auto pt-1">
                <Link
                  href="/residenti"
                  title={l('resCardCta')}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-amber-300 hover:text-amber-200 transition-colors"
                >
                  <span>{l('resCardCta')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
              </div>
            </BentoCard>

            {/* CARD 3 (5 col): MAREA LIVE + MINI SIMULATORE ACQUA ALTA INTERATTIVO */}
            <BentoCard accent="teal" className="lg:col-span-5 p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-teal-300 bg-teal-500/10 border border-teal-400/25">
                  <Waves className="w-3.5 h-3.5" aria-hidden />
                  {l('tideCardBadge')}
                </span>
                {tideCm !== null && (
                  <span className="text-[11px] font-mono text-teal-200 tabular-nums">
                    Live: {formatSignedCm(tideCm)}
                  </span>
                )}
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">{l('tideCardTitle')}</h3>
              <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed mb-5">{l('tideCardDesc')}</p>

              {/* Mini-simulatore interattivo con onda dinamica */}
              <div className="relative rounded-2xl border border-teal-400/20 bg-[#050d17] p-4 overflow-hidden mb-5">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 transition-all duration-300 ease-out"
                  style={{
                    height: `${waterFillPct}%`,
                    background: simMose
                      ? 'linear-gradient(180deg, rgba(244, 63, 94, 0.24) 0%, rgba(14, 116, 144, 0.22) 100%)'
                      : 'linear-gradient(180deg, rgba(45, 212, 191, 0.22) 0%, rgba(14, 165, 233, 0.14) 100%)',
                    borderTop: simMose ? '1px solid rgba(251, 113, 133, 0.45)' : '1px solid rgba(45, 212, 191, 0.45)',
                  }}
                />

                <div className="relative z-10 flex flex-col gap-3">
                  <div className="flex items-end justify-between gap-3">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                        {l('tideSimLabel')}
                      </span>
                      <span className="text-3xl sm:text-4xl font-bold font-mono tabular-nums text-white">
                        +{simCm} <span className="text-base font-normal text-slate-300">cm</span>
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 block">
                        {l('tideSimFlooded')}
                      </span>
                      <span
                        className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums ${simFloodedPct >= 12 ? 'text-rose-300' : simFloodedPct > 0 ? 'text-amber-300' : 'text-teal-300'
                          }`}
                      >
                        {simFloodedPct.toLocaleString(locale, { maximumFractionDigits: 1 })}%
                      </span>
                    </div>
                  </div>

                  <input
                    type="range"
                    min={60}
                    max={150}
                    step={5}
                    value={simCm}
                    onChange={(e) => setSimCm(Number(e.target.value))}
                    aria-label={l('tideSimLabel')}
                    className="w-full accent-teal-300"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                    <span
                      className={`px-2 py-0.5 rounded-md border ${simMose
                        ? 'bg-rose-500/20 text-rose-200 border-rose-400/35'
                        : 'bg-teal-500/15 text-teal-200 border-teal-400/30'
                        }`}
                    >
                      {simMose ? l('tideSimMoseActive') : l('tideSimMoseStandby')}
                    </span>
                    <span className="text-slate-300">
                      {simSirens > 0 ? l('tideSimSirensTones', { n: simSirens }) : l('tideSimSirensNone')}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
                <Link
                  href={`/map?open=tide&marea=${simCm}`}
                  title={l('tideCardCta', { cm: simCm })}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#04101a] bg-teal-300 hover:bg-teal-200 transition-colors"
                >
                  <span>{l('tideCardCta', { cm: simCm })}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                </Link>
                <Link
                  href={tideGuideHref}
                  title={l('tideGuideLink')}
                  className="text-xs font-mono text-slate-300 hover:text-teal-300 transition-colors"
                >
                  {l('tideGuideLink')}
                </Link>
              </div>
            </BentoCard>

            {/* CARD 4 (7 col): SERVER MCP & API PER AGENTI AI */}
            <BentoCard accent="sky" className="lg:col-span-7 p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-sky-300 bg-sky-500/10 border border-sky-400/25">
                  <Terminal className="w-3.5 h-3.5" aria-hidden />
                  {l('mcpCardBadge')}
                </span>
                <span className="text-[11px] font-mono text-slate-400">JSON-RPC · HTTP · Open</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">{l('mcpCardTitle')}</h3>
              <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed mb-5 max-w-2xl">
                {l('mcpCardDesc', { n: datasetCount })}
              </p>

              {/* Terminale interattivo con 3 esempi reali */}
              <div className="rounded-2xl border border-slate-300/[0.11] bg-[#040a12] overflow-hidden mb-5">
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 border-b border-slate-300/[0.08] bg-[#07111e]">
                  <div className="flex items-center gap-1.5">
                    {(['plan_trip', 'flood_simulation', 'residents_history'] as McpTabId[]).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setMcpTab(tab)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-mono transition-colors cursor-pointer ${mcpTab === tab
                          ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                          : 'text-slate-400 hover:text-slate-200 border border-transparent'
                          }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyMcp}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono text-slate-300 hover:text-white bg-white/[0.05] hover:bg-white/[0.10] border border-slate-300/[0.10] transition-colors cursor-pointer"
                  >
                    {copiedMcp ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" aria-hidden />
                        <span className="text-emerald-300">{l('mcpCopiedBtn')}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 text-sky-300" aria-hidden />
                        <span>{l('mcpCopyBtn')}</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="p-4 font-mono text-[11px] sm:text-xs leading-relaxed overflow-x-auto">
                  <div className="text-slate-400 mb-2">
                    <span className="text-emerald-400">POST</span> <span className="text-slate-200">/api/mcp</span>{' '}
                    <span className="text-slate-500">→</span>{' '}
                    <span className="text-sky-300">{activeSnippet.tool}</span>
                    <span className="text-slate-400">({activeSnippet.args})</span>
                  </div>
                  <pre className="text-cyan-100/90 whitespace-pre">{activeSnippet.response}</pre>
                </div>
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-4">
                <Link
                  href="/mcp"
                  title={l('mcpDocsCta')}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-sky-300 hover:text-sky-200 transition-colors"
                >
                  <span>{l('mcpDocsCta')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
                <a
                  href="/llms.txt"
                  title="llms.txt – VOD Venice Open Data"
                  className="inline-flex items-center gap-1 text-xs font-mono text-slate-400 hover:text-slate-200 transition-colors"
                >
                  <span>{l('mcpLlmsCta')}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" aria-hidden />
                </a>
              </div>
            </BentoCard>

            {/* CARD 5 (6 col): METRICHE, TURISMO & AMBIENTE */}
            <BentoCard accent="cyan" className="lg:col-span-6 p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-cyan-300 bg-cyan-500/10 border border-cyan-400/25">
                  <BarChart3 className="w-3.5 h-3.5" aria-hidden />
                  {l('metricsCardBadge')}
                </span>
                <span className="text-[11px] font-mono text-slate-400">ISTAT · ARPAV · BDSR</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">{l('metricsCardTitle')}</h3>
              <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed mb-5">{l('metricsCardDesc')}</p>

              <div className="grid grid-cols-2 gap-2.5 mb-6">
                {[
                  { label: l('metricsPill1'), href: '/residenti' },
                  { label: l('metricsPill2'), href: '/metrics' },
                  { label: l('metricsPill3'), href: '/metrics' },
                  { label: l('metricsPill4'), href: '/map?layers=velocita_orario' },
                ].map((pill) => (
                  <Link
                    key={pill.label}
                    href={pill.href}
                    title={pill.label}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-cyan-500/10 border border-slate-300/[0.09] hover:border-cyan-400/30 text-xs text-slate-200 transition-all"
                  >
                    <span className="truncate">{pill.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-cyan-400 shrink-0" aria-hidden />
                  </Link>
                ))}
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-4">
                <Link
                  href="/metrics"
                  title={l('metricsCardCta')}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
                >
                  <span>{l('metricsCardCta')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
                <Link
                  href="/layers"
                  title={l('metricsLayersLink')}
                  className="text-xs font-mono text-slate-400 hover:text-slate-200 transition-colors"
                >
                  {l('metricsLayersLink')}
                </Link>
              </div>
            </BentoCard>

            {/* CARD 6 (6 col): GUIDE PRATICHE & COME ARRIVARE */}
            <BentoCard accent="teal" className="lg:col-span-6 p-6 sm:p-7">
              <div className="flex items-center justify-between gap-2 mb-4">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-mono text-teal-300 bg-teal-500/10 border border-teal-400/25">
                  <Route className="w-3.5 h-3.5" aria-hidden />
                  {l('guidesCardBadge')}
                </span>
                <span className="text-[11px] font-mono text-slate-400">IT / EN</span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">{l('guidesCardTitle')}</h3>
              <p className="text-xs sm:text-sm text-slate-300/85 leading-relaxed mb-5">{l('guidesCardDesc')}</p>

              <ul className="divide-y divide-slate-300/[0.08] border-y border-slate-300/[0.08] mb-5">
                {guideLinks.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={item.label}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs sm:text-sm text-slate-200 hover:text-teal-300 transition-colors group"
                    >
                      <span>{item.label}</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 text-slate-500 group-hover:text-teal-300 group-hover:translate-x-0.5 transition-all shrink-0"
                        aria-hidden
                      />
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="mt-auto">
                <Link
                  href={guidesHubHref}
                  title={l('guidesCardCta')}
                  className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-teal-300 hover:text-teal-200 transition-colors"
                >
                  <span>{l('guidesCardCta')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
              </div>
            </BentoCard>
          </div>
        </section>

        {/* VETRINA FUNZIONALITÀ (26 STRUMENTI FILTRABILI PER CATEGORIA) */}
        <section id="features" className="border-t border-slate-300/[0.08] bg-[#060f1b]/65">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8 sm:mb-10">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-teal-300 mb-3">
                  <Sparkles className="w-3.5 h-3.5" aria-hidden />
                  {l('featuresEyebrow', { n: FEATURE_COUNT })}
                </span>
                <h2 className="text-2xl sm:text-4xl font-bold tracking-tight text-white mb-3">
                  {l('featuresTitle')}
                </h2>
                <p className="text-sm sm:text-base text-slate-400 leading-relaxed">{l('featuresSubtitle')}</p>
              </div>

              <Link
                href="/features"
                title={l('featuresViewAll', { n: FEATURE_COUNT })}
                className="inline-flex items-center gap-2 self-start lg:self-end px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-cyan-200 bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-400/25 hover:border-cyan-400/45 transition-all shrink-0"
              >
                <span>{l('featuresViewAll', { n: FEATURE_COUNT })}</span>
                <ArrowRight className="w-4 h-4" aria-hidden />
              </Link>
            </div>

            {/* Filtro categorie */}
            <div
              role="tablist"
              aria-label={l('navFeatures')}
              className="flex items-center gap-2 overflow-x-auto pb-2 mb-6 sm:mb-8 no-scrollbar"
            >
              <button
                type="button"
                role="tab"
                aria-selected={featureTab === 'featured'}
                onClick={() => setFeatureTab('featured')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono whitespace-nowrap transition-all cursor-pointer border ${featureTab === 'featured'
                  ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/40 shadow-[0_0_20px_rgba(56,189,248,0.16)]'
                  : 'bg-white/[0.03] text-slate-300 hover:text-white hover:bg-white/[0.07] border-slate-300/[0.09]'
                  }`}
              >
                <span>{l('featuresTabHighlights')}</span>
                <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.07] text-slate-300 tabular-nums">
                  {FEATURED_FEATURES.length}
                </span>
              </button>

              {FEATURE_GROUPS.map((group) => {
                const active = featureTab === group.id;
                return (
                  <button
                    key={group.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setFeatureTab(group.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono whitespace-nowrap transition-all cursor-pointer border ${active
                      ? 'bg-cyan-400/15 text-cyan-200 border-cyan-400/40 shadow-[0_0_20px_rgba(56,189,248,0.16)]'
                      : 'bg-white/[0.03] text-slate-300 hover:text-white hover:bg-white/[0.07] border-slate-300/[0.09]'
                      }`}
                  >
                    <span>{fp(`group_${group.id}`)}</span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-white/[0.07] text-slate-300 tabular-nums">
                      {group.features.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Griglia funzionalità */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleFeatures.map((feat) => {
                const Icon = FEATURE_ICONS[feat.icon];
                const external =
                  feat.href.startsWith('/api') || feat.href.startsWith('/downloads') || feat.href.endsWith('.txt');
                const isMapAction = feat.href.startsWith('/map');
                const actionLabel = isMapAction ? l('featuresTryCta') : l('featuresOpenCta');
                const featTitle = fp(`${feat.id}_title`);

                return (
                  <article
                    key={feat.id}
                    className="group rounded-2xl border border-slate-300/[0.10] bg-[#091422]/80 hover:border-cyan-400/35 backdrop-blur-xl p-5 flex flex-col gap-3 transition-all"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-500/10 border border-cyan-400/25 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Icon className="w-4.5 h-4.5 text-cyan-300" aria-hidden />
                      </div>
                      {featureTab === 'featured' && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-mono text-slate-300 bg-white/[0.05] border border-slate-300/[0.09]">
                          {fp(`group_${feat.groupId}`)}
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-white leading-snug">{featTitle}</h3>

                    <p className="text-xs sm:text-sm text-slate-300/80 leading-relaxed line-clamp-3 flex-1">
                      {fp(`${feat.id}_desc`)}
                    </p>

                    <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
                      {external ? (
                        <a
                          href={feat.href}
                          title={`${actionLabel}: ${featTitle}`}
                          className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
                        >
                          <span>{actionLabel}</span>
                          <ArrowUpRight className="w-3.5 h-3.5" aria-hidden />
                        </a>
                      ) : (
                        <Link
                          href={feat.href}
                          title={`${actionLabel}: ${featTitle}`}
                          className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-cyan-300 hover:text-cyan-200 transition-colors"
                        >
                          <span>{actionLabel}</span>
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                        </Link>
                      )}

                      {feat.more && (
                        <Link
                          href={feat.more}
                          title={`${l('featuresMoreCta')}: ${featTitle}`}
                          className="text-[11px] font-mono text-slate-400 hover:text-slate-200 transition-colors"
                        >
                          {l('featuresMoreCta')}
                        </Link>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* STRISCIA DI FIDUCIA OPEN DATA ("ZERO SCATOLE NERE") */}
        <section id="about" className="border-y border-slate-300/[0.08] bg-[#07111e]/60 scroll-mt-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
            <div className="max-w-2xl mb-10">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-emerald-300 mb-3">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden />
                {l('trustEyebrow')}
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">{l('trustTitle')}</h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[
                {
                  icon: Activity,
                  tone: 'text-emerald-300',
                  title: l('trust1Title'),
                  desc: l('trust1Desc'),
                  href: '/sources',
                  cta: l('trust1Link'),
                },
                {
                  icon: Database,
                  tone: 'text-cyan-300',
                  title: l('trust2Title'),
                  desc: l('trust2Desc'),
                  href: '/layers',
                  cta: l('trust2Link', { n: layerCount }),
                },
                {
                  icon: ShieldCheck,
                  tone: 'text-sky-300',
                  title: l('trust3Title'),
                  desc: l('trust3Desc'),
                  href: '/privacy',
                  cta: l('trust3Link'),
                },
              ].map((pillar) => {
                const Icon = pillar.icon;
                return (
                  <div
                    key={pillar.title}
                    className="rounded-2xl border border-slate-300/[0.09] bg-[#091422]/75 p-6 flex flex-col gap-3"
                  >
                    <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-slate-300/[0.10] flex items-center justify-center">
                      <Icon className={`w-5 h-5 ${pillar.tone}`} aria-hidden />
                    </div>
                    <h3 className="text-base font-bold text-white">{pillar.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{pillar.desc}</p>
                    <Link
                      href={pillar.href}
                      title={`${pillar.cta} – ${pillar.title}`}
                      className="mt-auto pt-2 inline-flex items-center gap-1.5 text-xs font-mono text-cyan-300 hover:text-cyan-200 transition-colors"
                    >
                      <span>{pillar.cta}</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden />
                    </Link>
                  </div>
                );
              })}
            </div>

            {/* Tabella sintetica flussi open data + avvio rapido in 3 passaggi */}
            <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 rounded-2xl border border-slate-300/[0.09] bg-[#091422]/75 p-5 sm:p-6 overflow-x-auto">
                <h3 className="text-sm sm:text-base font-bold text-white mb-3">{l('sourcesTableTitle')}</h3>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-300/[0.10] text-slate-400 font-mono text-[11px]">
                      <th className="py-2 pr-3 font-semibold">{l('sourcesColModule')}</th>
                      <th className="py-2 pr-3 font-semibold">{l('sourcesColSource')}</th>
                      <th className="py-2 pr-3 font-semibold">{l('sourcesColFreq')}</th>
                      <th className="py-2 font-semibold">{l('sourcesColLicense')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300/[0.06] text-slate-300">
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-white">{l('sourcesRow1Mod')}</td>
                      <td className="py-2.5 pr-3">{l('sourcesRow1Src')}</td>
                      <td className="py-2.5 pr-3 font-mono text-emerald-300">{l('sourcesRow1Freq')}</td>
                      <td className="py-2.5 font-mono text-slate-400">{l('sourcesRow1Lic')}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-white">{l('sourcesRow2Mod')}</td>
                      <td className="py-2.5 pr-3">{l('sourcesRow2Src')}</td>
                      <td className="py-2.5 pr-3 font-mono text-cyan-300">{l('sourcesRow2Freq')}</td>
                      <td className="py-2.5 font-mono text-slate-400">{l('sourcesRow2Lic')}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-white">{l('sourcesRow3Mod')}</td>
                      <td className="py-2.5 pr-3">{l('sourcesRow3Src')}</td>
                      <td className="py-2.5 pr-3 font-mono text-amber-300">{l('sourcesRow3Freq')}</td>
                      <td className="py-2.5 font-mono text-slate-400">{l('sourcesRow3Lic')}</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-semibold text-white">{l('sourcesRow4Mod')}</td>
                      <td className="py-2.5 pr-3">{l('sourcesRow4Src')}</td>
                      <td className="py-2.5 pr-3 font-mono text-sky-300">{l('sourcesRow4Freq')}</td>
                      <td className="py-2.5 font-mono text-slate-400">{l('sourcesRow4Lic')}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="lg:col-span-5 rounded-2xl border border-slate-300/[0.09] bg-[#091422]/75 p-5 sm:p-6 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white mb-3">{l('quickStartTitle')}</h3>
                  <ol className="list-decimal list-inside space-y-2.5 text-xs sm:text-sm text-slate-300 leading-relaxed">
                    <li>{l('quickStartStep1')}</li>
                    <li>{l('quickStartStep2')}</li>
                    <li>{l('quickStartStep3')}</li>
                  </ol>
                </div>
              </div>
            </div>

            {/* Citazioni dirette alle fonti istituzionali ufficiali */}
            <div className="mt-8 pt-6 border-t border-slate-300/[0.08] flex flex-wrap items-center gap-2.5 text-xs font-mono">
              <span className="text-slate-400 mr-1">{l('trustSourcesLabel')}</span>
              {externalSources.map((src) => (
                <a
                  key={src.url}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`${src.name} (${src.portal})`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-emerald-500/15 text-slate-200 hover:text-emerald-200 border border-slate-300/[0.10] hover:border-emerald-400/35 transition-colors"
                >
                  <span>{src.name}</span>
                  <ArrowUpRight className="w-3 h-3 text-emerald-300" aria-hidden />
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* DOMANDE FREQUENTI (FAQ VISIBILI + FAQPAGE JSON-LD) */}
        <section id="faq" className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 sm:pt-20 scroll-mt-20">
          <div className="max-w-2xl mb-8 sm:mb-10">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.16em] text-cyan-300 mb-3">
              <Sparkles className="w-3.5 h-3.5" aria-hidden />
              {l('faqEyebrow')}
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white mb-2">{l('faqTitle')}</h2>
            <p className="text-sm text-slate-400 leading-relaxed">{l('faqSubtitle')}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              { q: l('faq1Q'), a: l('faq1A') },
              { q: l('faq2Q'), a: l('faq2A') },
              { q: l('faq3Q'), a: l('faq3A') },
              { q: l('faq4Q'), a: l('faq4A') },
              { q: l('faq5Q'), a: l('faq5A') },
            ].map((item, idx) => (
              <details
                key={item.q}
                open
                className={`group rounded-2xl border border-slate-300/[0.09] bg-[#091422]/75 p-5 sm:p-6 ${idx === 4 ? 'md:col-span-2' : ''
                  }`}
              >
                <summary className="cursor-pointer list-none flex items-start justify-between gap-3 [&::-webkit-details-marker]:hidden">
                  <h3 className="text-sm sm:text-base font-bold text-white leading-snug">{item.q}</h3>
                  <ChevronDown
                    className="w-4 h-4 text-slate-400 shrink-0 mt-0.5 transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-2.5 text-xs sm:text-sm text-slate-300/90 leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* BANNER CTA DI CHIUSURA */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="relative overflow-hidden rounded-[2rem] border border-cyan-400/25 bg-gradient-to-br from-[#0b1b2e] via-[#091525] to-[#06111c] p-8 sm:p-14 text-center shadow-[0_32px_90px_-30px_rgba(14,165,233,0.32)]">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[560px] h-[260px] rounded-full blur-3xl opacity-55"
              style={{
                background: 'radial-gradient(ellipse, rgba(56, 189, 248, 0.35), rgba(45, 212, 191, 0.08), transparent 72%)',
              }}
            />

            <div className="relative z-10 max-w-2xl mx-auto flex flex-col items-center">
              <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-cyan-300 mb-3">
                {l('closingEyebrow')}
              </span>
              <h2 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4">{l('closingTitle')}</h2>
              <p className="text-sm sm:text-base text-slate-300/90 leading-relaxed mb-8">{l('closingDesc')}</p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
                <Link
                  href="/map"
                  title={l('closingCtaMap')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm sm:text-base font-bold text-[#04101a] bg-gradient-to-r from-cyan-300 via-sky-300 to-teal-300 hover:brightness-110 shadow-[0_12px_40px_-8px_rgba(56,189,248,0.5)] transition-all"
                >
                  <span>{l('closingCtaMap')}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden />
                </Link>
                <Link
                  href="/features"
                  title={l('closingCtaFeatures')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-semibold text-slate-100 bg-white/[0.05] hover:bg-white/[0.10] border border-slate-300/[0.14] transition-all"
                >
                  <span>{l('closingCtaFeatures')}</span>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER STRUTTURATO SEO */}
      <footer className="relative z-10 border-t border-slate-300/[0.08] bg-[#040910]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 pb-10 border-b border-slate-300/[0.08]">
            <div className="md:col-span-4 flex flex-col gap-3">
              <Link href="/" title="VOD – Venice Open Data Home" className="flex items-center gap-2.5 w-max">
                <div className="w-8 h-8 rounded-xl bg-[#051126] ring-1 ring-cyan-400/25 flex items-center justify-center overflow-hidden">
                  <Image
                    src="/logo-mark.png"
                    alt="VOD – Venice Open Data"
                    width={32}
                    height={32}
                    className="w-full h-full object-cover"
                  />
                </div>
                <span className="font-bold text-base tracking-tight text-white">VOD – Venice Open Data</span>
              </Link>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed max-w-sm">{l('footerTagline')}</p>
              <span className="text-[11px] font-mono text-slate-500 mt-1">{l('footerCoords')}</span>
            </div>

            <div className="md:col-span-2 flex flex-col gap-2.5 text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                {l('footerColExplore')}
              </span>
              <Link href="/map" title={l('footerLinkMap')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkMap')}
              </Link>
              <Link href="/features" title={l('footerLinkFeatures')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkFeatures')}
              </Link>
              <Link href="/residenti" title={l('footerLinkResidents')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkResidents')}
              </Link>
              <Link href="/mose" title={l('footerLinkMose')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkMose')}
              </Link>
              <Link href="/domandime" title={l('footerLinkDame')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkDame')}
              </Link>
              <Link href="/contributo-accesso" title={l('footerLinkAccessFee')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkAccessFee')}
              </Link>
              <Link href="/indicators" title={l('footerLinkIndicators')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkIndicators')}
              </Link>
              <Link href="/metrics" title={l('footerLinkMetrics')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkMetrics')}
              </Link>
            </div>

            <div className="md:col-span-2 flex flex-col gap-2.5 text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                {l('footerColGuides')}
              </span>
              <Link href={guidesHubHref} title={l('footerLinkGuides')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkGuides')}
              </Link>
              <Link href={tideGuideHref} title={l('footerLinkTide')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkTide')}
              </Link>
              <Link href={vaporettiGuideHref} title={l('footerLinkVaporetti')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkVaporetti')}
              </Link>
              <Link href={gettingToHref} title={l('footerLinkGettingTo')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkGettingTo')}
              </Link>
            </div>

            <div className="md:col-span-2 flex flex-col gap-2.5 text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                {l('footerColData')}
              </span>
              <Link href="/layers" title={l('footerLinkLayers')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkLayers')}
              </Link>
              <Link href="/sources" title={l('footerLinkSources')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkSources')}
              </Link>
              <Link href="/mcp" title={l('footerLinkMcp')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkMcp')}
              </Link>
              <Link href="/ecosistema" title={l('footerLinkEcosystem')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkEcosystem')}
              </Link>
              <Link href="/privacy" title={l('footerLinkPrivacy')} className="text-slate-300 hover:text-cyan-300 transition-colors">
                {l('footerLinkPrivacy')}
              </Link>
            </div>

            <div className="md:col-span-2 flex flex-col gap-2.5 text-xs">
              <span className="font-mono text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                {l('footerColDev')}
              </span>
              <a
                href={`${SOURCE_CODE_URL}/issues`}
                target="_blank"
                rel="noopener noreferrer"
                title={l('footerLinkContact')}
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                {l('footerLinkContact')}
              </a>
              <a
                href={SOURCE_CODE_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={`${l('footerLinkGithub')} – GitHub VOD`}
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                {l('footerLinkGithub')}
              </a>
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                title="Instagram – @veniceopendata"
                className="text-slate-300 hover:text-cyan-300 transition-colors"
              >
                Instagram (@veniceopendata)
              </a>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] font-mono text-slate-500">
            <p>
              {bundle.footerNotice} ·{' '}
              <time dateTime={SITE_UPDATED_DATE}>{SITE_UPDATED_DATE}</time>
            </p>
            <div className="flex items-center gap-4">
              <a href="/llms.txt" title="llms.txt – Indice AI VOD" className="hover:text-cyan-300 transition-colors">
                llms.txt
              </a>
              <a href="/llms-full.txt" title="llms-full.txt – Riferimento completo AI VOD" className="hover:text-cyan-300 transition-colors">
                llms-full.txt
              </a>
              <a href="/sitemap.xml" title="Sitemap XML di VOD – Venice Open Data" className="hover:text-cyan-300 transition-colors">
                sitemap.xml
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
