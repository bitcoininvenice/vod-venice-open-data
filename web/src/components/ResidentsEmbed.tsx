import React from 'react';
import { getAnprResidents } from '@/server/sources/anprResidents';
import { formatIsoDateShort, formatYearMonth } from '@/lib/anprResidents';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { buildLedMatrix } from '@/lib/ledDotMatrix';
import { SITE_URL } from '@/lib/site';
import { EmbedAutoRefresh } from './EmbedAutoRefresh';

export type ResidentsEmbedTheme = 'dark' | 'led' | 'light';
export type ResidentsEmbedMode = 'card' | 'compact' | 'board';
export type ResidentsEmbedShow = 'estimate' | 'official';
export type ResidentsEmbedLang = 'it' | 'en';

export interface ResidentsEmbedProps {
  theme: ResidentsEmbedTheme;
  mode: ResidentsEmbedMode;
  show: ResidentsEmbedShow;
  lang: ResidentsEmbedLang;
}

/**
 * Display a matrice di LED rossi rotondi (stile tabellone della farmacia in Campo San Bortolo):
 * ogni punto spento resta leggermente visibile sullo sfondo scuro, mentre i LED accesi emettono
 * bagliore rosso acceso con nucleo caldo.
 */
function LedDotMatrixDisplay({
  value,
  variant,
}: {
  value: string;
  variant: 'compact' | 'card' | 'board';
}) {
  const padX = variant === 'compact' ? 1 : 2;
  const padY = 1;
  const matrix = buildLedMatrix(value, padX, padY);
  const pitch = 10;
  const vbWidth = matrix.cols * pitch;
  const vbHeight = matrix.rows * pitch;

  const containerCls =
    variant === 'board'
      ? 'w-full max-w-4xl rounded-2xl border-2 border-[#3b1216] bg-[#070203] px-3 py-3 sm:px-6 sm:py-5 shadow-[inset_0_0_40px_rgba(0,0,0,0.95),0_0_55px_rgba(255,24,24,0.22)]'
      : variant === 'compact'
        ? 'inline-flex rounded-lg border border-[#3a1216] bg-[#070203] px-2 py-1 shadow-[inset_0_0_12px_rgba(0,0,0,0.95),0_0_18px_rgba(255,24,24,0.22)]'
        : 'inline-flex rounded-xl border border-[#3d1317] bg-[#070203] px-3 py-2 shadow-[inset_0_0_24px_rgba(0,0,0,0.95),0_0_28px_rgba(255,24,24,0.20)]';

  const svgCls =
    variant === 'board'
      ? 'w-full h-auto block'
      : variant === 'compact'
        ? 'h-8 sm:h-9 w-auto block'
        : 'h-12 sm:h-14 w-auto max-w-full block';

  return (
    <div className={containerCls} role="img" aria-label={value}>
      <svg
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        className={svgCls}
        preserveAspectRatio="xMidYMid meet"
      >
        {matrix.cells.map((cell) => {
          const cx = cell.col * pitch + pitch / 2;
          const cy = cell.row * pitch + pitch / 2;
          if (!cell.on) {
            return (
              <circle
                key={`${cell.col}-${cell.row}`}
                cx={cx}
                cy={cy}
                r={3.1}
                fill="#1d090b"
              />
            );
          }
          return (
            <g key={`${cell.col}-${cell.row}`}>
              <circle cx={cx} cy={cy} r={5.4} fill="#ff1e1e" fillOpacity={0.28} />
              <circle cx={cx} cy={cy} r={3.5} fill="#ff2424" />
              <circle cx={cx} cy={cy} r={1.55} fill="#ff9c9c" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const COPY = {
  it: {
    eyebrow: 'Venezia · Centro Storico',
    titleEstimate: 'Residenti stimati oggi',
    titleOfficial: 'Residenti ufficiali',
    estimatePill: 'Stima giornaliera VOD',
    officialPill: 'Bilancio ufficiale Comune',
    officialRef: (m: string, n: string) => `Ufficiale ${m}: ${n}`,
    estimateRef: (n: string, margin: string) => `Stima ANPR oggi: ~${n} (±${margin})`,
    peakDiff: (pct: string) => `${pct}% dal picco 1951`,
    updated: (d: string) => `Aggiornato al ${d}`,
    source: 'Fonte: ANPR (Ministero dell\'Interno) + Anagrafe Comune di Venezia',
    cta: 'Serie 1871–2026 e flussi su VOD',
    ctaShort: 'Dettagli su VOD',
  },
  en: {
    eyebrow: 'Venice · Historic Centre',
    titleEstimate: 'Estimated residents today',
    titleOfficial: 'Official residents',
    estimatePill: 'VOD daily estimate',
    officialPill: 'Official City balance',
    officialRef: (m: string, n: string) => `Official ${m}: ${n}`,
    estimateRef: (n: string, margin: string) => `ANPR estimate today: ~${n} (±${margin})`,
    peakDiff: (pct: string) => `${pct}% from 1951 peak`,
    updated: (d: string) => `Updated ${d}`,
    source: 'Source: ANPR (Italian Ministry of Interior) + City of Venice Registry',
    cta: '1871–2026 series & flows on VOD',
    ctaShort: 'Details on VOD',
  },
} as const;

const THEME_STYLES: Record<
  ResidentsEmbedTheme,
  {
    root: string;
    eyebrow: string;
    number: string;
    margin: string;
    sub: string;
    muted: string;
    pill: string;
    divider: string;
    link: string;
    dot: string;
  }
> = {
  dark: {
    root: 'bg-[#07111e] text-[#eef4fa]',
    eyebrow: 'text-cyan-300',
    number: 'text-white',
    margin: 'text-amber-300 bg-amber-400/15 border-amber-400/30',
    sub: 'text-slate-300',
    muted: 'text-slate-400',
    pill: 'text-cyan-200 bg-cyan-500/15 border-cyan-400/30',
    divider: 'border-slate-300/[0.10]',
    link: 'text-cyan-300 hover:text-cyan-200',
    dot: 'bg-emerald-400',
  },
  led: {
    root: 'bg-[#050304] text-[#fff1f1]',
    eyebrow: 'text-red-400',
    number: 'text-[#ff2626]',
    margin: 'text-red-300 bg-red-500/15 border-red-500/35',
    sub: 'text-red-100/85',
    muted: 'text-zinc-400',
    pill: 'text-red-300 bg-red-500/10 border-red-500/30',
    divider: 'border-red-500/20',
    link: 'text-red-400 hover:text-red-300',
    dot: 'bg-[#ff2626] shadow-[0_0_8px_#ff2626]',
  },
  light: {
    root: 'bg-[#f8fafc] text-[#0f172a]',
    eyebrow: 'text-sky-700',
    number: 'text-slate-950',
    margin: 'text-amber-800 bg-amber-100 border-amber-300',
    sub: 'text-slate-700',
    muted: 'text-slate-500',
    pill: 'text-sky-800 bg-sky-50 border-sky-200',
    divider: 'border-slate-200',
    link: 'text-sky-700 hover:text-sky-900',
    dot: 'bg-emerald-500',
  },
};

export async function ResidentsEmbed({ theme, mode, show, lang }: ResidentsEmbedProps) {
  const anpr = await getAnprResidents();
  const est = anpr.estimate;
  const locale = lang === 'en' ? 'en-GB' : 'it-IT';
  const c = COPY[lang];
  const st = THEME_STYLES[theme];

  const estFormatted = est.estimatedResidents.toLocaleString(locale);
  const officialFormatted = est.anchorHistoricCentre.toLocaleString(locale);
  const marginFormatted = est.uncertaintyMargin.toLocaleString(locale);
  const anchorMonth = formatYearMonth(est.anchorYear, est.anchorMonth, locale);
  const anprDate = formatIsoDateShort(anpr.date, locale);

  const displayValue = show === 'official' ? officialFormatted : `~${estFormatted}`;
  const activeCount = show === 'official' ? est.anchorHistoricCentre : est.estimatedResidents;
  const peakDeltaPct = Math.round(
    ((activeCount - RESIDENTS_HISTORY.peak.historicCentre) / RESIDENTS_HISTORY.peak.historicCentre) * 100
  ).toLocaleString(locale);

  const vodHref = `${SITE_URL}/residenti`;

  if (mode === 'compact') {
    return (
      <div
        lang={lang}
        className={`min-h-screen w-full flex items-center justify-between gap-3 px-4 py-2 select-text ${st.root}`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={`w-2 h-2 rounded-full shrink-0 ${st.dot}`} aria-hidden />
          <div className="min-w-0 flex flex-col gap-1">
            <p className={`text-[10px] font-mono uppercase tracking-wider truncate ${st.eyebrow}`}>
              {c.eyebrow} · {show === 'official' ? anchorMonth : anprDate}
            </p>
            <div className="flex items-center gap-2">
              {theme === 'led' ? (
                <LedDotMatrixDisplay value={displayValue} variant="compact" />
              ) : (
                <span className={`text-2xl sm:text-3xl font-bold font-mono tabular-nums tracking-tight ${st.number}`}>
                  {displayValue}
                </span>
              )}
              {show === 'estimate' && (
                <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border shrink-0 ${st.margin}`}>
                  ±{marginFormatted}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="text-right shrink-0 flex flex-col items-end gap-0.5">
          <span className={`text-[10px] font-mono ${st.muted}`}>
            {show === 'official' ? c.officialPill : c.officialRef(anchorMonth, officialFormatted)}
          </span>
          <a href={vodHref} target="_blank" rel="noopener noreferrer" className={`text-[11px] font-semibold underline ${st.link}`}>
            {c.ctaShort}
          </a>
        </div>
      </div>
    );
  }

  if (mode === 'board') {
    return (
      <div
        lang={lang}
        className={`min-h-screen w-full flex flex-col items-center justify-between p-6 sm:p-12 text-center select-text ${st.root}`}
      >
        <EmbedAutoRefresh intervalMs={3600000} />

        <div className="flex items-center gap-2.5 text-xs sm:text-sm font-mono uppercase tracking-[0.2em]">
          <span className={`w-2.5 h-2.5 rounded-full motion-safe:animate-pulse ${st.dot}`} aria-hidden />
          <span className={st.eyebrow}>{c.eyebrow}</span>
        </div>

        <div className="flex flex-col items-center gap-5 my-auto py-6 w-full">
          <span className={`text-xs sm:text-sm font-mono px-3 py-1 rounded-full border ${st.pill}`}>
            {show === 'official' ? `${c.officialPill} · ${anchorMonth}` : `${c.estimatePill} · ${anprDate}`}
          </span>

          {theme === 'led' ? (
            <div className="w-full flex flex-col items-center gap-3">
              <LedDotMatrixDisplay value={displayValue} variant="board" />
              {show === 'estimate' && (
                <span className={`text-sm sm:text-xl font-mono font-bold px-3 py-1 rounded-xl border ${st.margin}`}>
                  ±{marginFormatted}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-baseline justify-center gap-3 sm:gap-5 flex-wrap">
              <span
                className={`text-[clamp(4.2rem,18vw,11rem)] font-bold font-mono tabular-nums leading-none tracking-[-0.04em] ${st.number}`}
              >
                {displayValue}
              </span>
              {show === 'estimate' && (
                <span className={`text-lg sm:text-3xl font-mono font-bold px-3 py-1 rounded-xl border ${st.margin}`}>
                  ±{marginFormatted}
                </span>
              )}
            </div>
          )}

          <p className={`text-base sm:text-2xl font-semibold tracking-tight ${st.sub}`}>
            {show === 'official' ? c.titleOfficial : c.titleEstimate}
          </p>

          <div className={`flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs sm:text-base font-mono ${st.muted}`}>
            <span>
              {show === 'official'
                ? c.estimateRef(estFormatted, marginFormatted)
                : c.officialRef(anchorMonth, officialFormatted)}
            </span>
            <span>·</span>
            <span>{c.peakDiff(peakDeltaPct)}</span>
          </div>
        </div>

        <div className={`w-full max-w-3xl pt-4 border-t flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] font-mono ${st.divider} ${st.muted}`}>
          <span>{c.source}</span>
          <a href={vodHref} target="_blank" rel="noopener noreferrer" className={`font-semibold hover:underline ${st.link}`}>
            VOD – Venice Open Data
          </a>
        </div>
      </div>
    );
  }

  // Modalita 'card' (default per articoli giornalistici, sidebar e Web Widget Android)
  return (
    <div lang={lang} className={`min-h-screen w-full p-4 flex flex-col justify-between gap-2.5 select-text ${st.root}`}>
      <div className="flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider font-semibold ${st.eyebrow}`}>
          <span className={`w-2 h-2 rounded-full ${st.dot}`} aria-hidden />
          {c.eyebrow}
        </span>
        <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full border ${st.pill}`}>
          {show === 'official' ? c.officialPill : c.estimatePill}
        </span>
      </div>

      <div className="flex flex-col gap-1.5 my-auto">
        <div className="flex items-center gap-2.5 flex-wrap">
          {theme === 'led' ? (
            <LedDotMatrixDisplay value={displayValue} variant="card" />
          ) : (
            <span className={`text-4xl sm:text-5xl font-bold font-mono tabular-nums tracking-tight leading-none ${st.number}`}>
              {displayValue}
            </span>
          )}
          {show === 'estimate' && (
            <span className={`text-xs font-mono font-semibold px-2 py-0.5 rounded-lg border ${st.margin}`}>
              ±{marginFormatted}
            </span>
          )}
        </div>
        <p className={`text-xs sm:text-sm font-medium ${st.sub}`}>
          {show === 'official' ? c.titleOfficial : c.titleEstimate}
        </p>
        <p className={`text-[11px] font-mono ${st.muted}`}>
          {show === 'official'
            ? c.estimateRef(estFormatted, marginFormatted)
            : c.officialRef(anchorMonth, officialFormatted)}{' '}
          · {c.peakDiff(peakDeltaPct)}
        </p>
      </div>

      <div className={`pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono ${st.divider} ${st.muted}`}>
        <span>{c.updated(show === 'official' ? anchorMonth : anprDate)} · ANPR / Comune VE</span>
        <a href={vodHref} target="_blank" rel="noopener noreferrer" className={`font-semibold hover:underline ${st.link}`}>
          {c.cta}
        </a>
      </div>
    </div>
  );
}
