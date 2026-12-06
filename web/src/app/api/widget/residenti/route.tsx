import { ImageResponse } from 'next/og';
import type { NextRequest } from 'next/server';
import { getAnprResidents } from '@/server/sources/anprResidents';
import { formatIsoDateShort, formatYearMonth } from '@/lib/anprResidents';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { buildLedMatrix } from '@/lib/ledDotMatrix';

export const dynamic = 'force-dynamic';

type WidgetTheme = 'led' | 'dark' | 'light';
type WidgetSize = 'square' | 'wide' | 'badge';
type WidgetShow = 'estimate' | 'official';
type WidgetLang = 'it' | 'en';

const DIMENSIONS: Record<WidgetSize, { width: number; height: number }> = {
  square: { width: 600, height: 600 },
  wide: { width: 800, height: 400 },
  badge: { width: 640, height: 180 },
};

const PALETTES: Record<
  WidgetTheme,
  {
    bg: string;
    border: string;
    eyebrow: string;
    number: string;
    badgeBg: string;
    badgeBorder: string;
    badgeText: string;
    sub: string;
    muted: string;
    line: string;
    dot: string;
  }
> = {
  led: {
    bg: 'linear-gradient(155deg, #050203 0%, #0b0506 60%, #120608 100%)',
    border: 'rgba(255, 38, 38, 0.36)',
    eyebrow: '#ff4d4d',
    number: '#ff2424',
    badgeBg: 'rgba(255, 36, 36, 0.14)',
    badgeBorder: 'rgba(255, 64, 64, 0.42)',
    badgeText: '#fca5a5',
    sub: '#fee2e2',
    muted: '#a1a1aa',
    line: '#ff3030',
    dot: '#ff2424',
  },
  dark: {
    bg: 'linear-gradient(145deg, #060f1a 0%, #0b1d30 58%, #0f2c40 100%)',
    border: 'rgba(56, 189, 248, 0.30)',
    eyebrow: '#38bdf8',
    number: '#ffffff',
    badgeBg: 'rgba(56, 189, 248, 0.14)',
    badgeBorder: 'rgba(56, 189, 248, 0.38)',
    badgeText: '#bae6fd',
    sub: '#e2e8f0',
    muted: '#94a3b8',
    line: '#38bdf8',
    dot: '#34d399',
  },
  light: {
    bg: 'linear-gradient(145deg, #ffffff 0%, #f8fafc 60%, #f1f5f9 100%)',
    border: 'rgba(15, 23, 42, 0.14)',
    eyebrow: '#0369a1',
    number: '#0f172a',
    badgeBg: 'rgba(14, 165, 233, 0.10)',
    badgeBorder: 'rgba(3, 105, 161, 0.25)',
    badgeText: '#0369a1',
    sub: '#334155',
    muted: '#64748b',
    line: '#0284c7',
    dot: '#10b981',
  },
};

function buildSparkline(width: number, height: number): string {
  const pts = RESIDENTS_HISTORY.history;
  const minY = pts[0].year;
  const maxY = pts[pts.length - 1].year;
  const spanY = Math.max(1, maxY - minY);
  const maxVal = RESIDENTS_HISTORY.peak.historicCentre;
  return pts
    .map((p) => {
      const x = ((p.year - minY) / spanY) * width;
      const y = height - 4 - (p.historicCentre / maxVal) * (height - 10);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

/**
 * Matrice SVG a pallini rossi compatibile con Satori (ImageResponse):
 * pallini spenti scuri su tutta la griglia + pallini rossi accesi con doppio alone.
 */
function SatoriLedPanel({
  value,
  svgWidth,
  padX = 2,
}: {
  value: string;
  svgWidth: number;
  padX?: number;
}) {
  const matrix = buildLedMatrix(value, padX, 1);
  const pitch = 10;
  const vbWidth = matrix.cols * pitch;
  const vbHeight = matrix.rows * pitch;
  const svgHeight = Math.round((svgWidth * vbHeight) / vbWidth);

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#060203',
        border: '2px solid #3f1317',
        borderRadius: 16,
        padding: '10px 14px',
      }}
    >
      <svg width={svgWidth} height={svgHeight} viewBox={`0 0 ${vbWidth} ${vbHeight}`}>
        {matrix.cells.map((cell) => {
          const cx = cell.col * pitch + pitch / 2;
          const cy = cell.row * pitch + pitch / 2;
          if (!cell.on) {
            return (
              <circle
                key={`off-${cell.col}-${cell.row}`}
                cx={cx}
                cy={cy}
                r={3.1}
                fill="#1d090b"
              />
            );
          }
          return (
            <g key={`on-${cell.col}-${cell.row}`}>
              <circle cx={cx} cy={cy} r={5.3} fill="rgba(255, 28, 28, 0.30)" />
              <circle cx={cx} cy={cy} r={3.5} fill="#ff2222" />
              <circle cx={cx} cy={cy} r={1.55} fill="#ff9e9e" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const rawTheme = sp.get('theme');
  const rawSize = sp.get('size');
  const rawShow = sp.get('show');
  const rawLang = sp.get('lang');

  const theme: WidgetTheme = rawTheme === 'dark' || rawTheme === 'light' ? rawTheme : 'led';
  const sizeKey: WidgetSize = rawSize === 'wide' || rawSize === 'badge' ? rawSize : 'square';
  const show: WidgetShow = rawShow === 'official' ? 'official' : 'estimate';
  const lang: WidgetLang = rawLang === 'en' ? 'en' : 'it';

  const dims = DIMENSIONS[sizeKey];
  const pal = PALETTES[theme];
  const locale = lang === 'en' ? 'en-GB' : 'it-IT';

  const anpr = await getAnprResidents();
  const est = anpr.estimate;
  const estStr = est.estimatedResidents.toLocaleString(locale);
  const offStr = est.anchorHistoricCentre.toLocaleString(locale);
  const marginStr = `±${est.uncertaintyMargin.toLocaleString(locale)}`;
  const anchorMonth = formatYearMonth(est.anchorYear, est.anchorMonth, locale);
  const anprDate = formatIsoDateShort(anpr.date, locale);

  const mainNumber = show === 'official' ? offStr : `~${estStr}`;
  const activeCount = show === 'official' ? est.anchorHistoricCentre : est.estimatedResidents;
  const peakPct = Math.round(
    ((activeCount - RESIDENTS_HISTORY.peak.historicCentre) / RESIDENTS_HISTORY.peak.historicCentre) * 100
  ).toLocaleString(locale);

  const eyebrowText = lang === 'en' ? 'VENICE · HISTORIC CENTRE' : 'VENEZIA · CENTRO STORICO';
  const subtitleText =
    show === 'official'
      ? lang === 'en'
        ? `Official residents (${anchorMonth})`
        : `Residenti ufficiali (${anchorMonth})`
      : lang === 'en'
        ? `Estimated residents today (${anprDate})`
        : `Residenti stimati oggi (${anprDate})`;
  const secondaryText =
    show === 'official'
      ? lang === 'en'
        ? `ANPR today: ~${estStr} · ${peakPct}% vs 1951`
        : `Stima ANPR oggi: ~${estStr} · ${peakPct}% dal 1951`
      : lang === 'en'
        ? `Official ${anchorMonth}: ${offStr} · ${peakPct}% vs 1951`
        : `Ufficiale ${anchorMonth}: ${offStr} · ${peakPct}% dal 1951`;
  const footerSource =
    lang === 'en'
      ? 'ANPR + City of Venice · venice-open-data.vercel.app'
      : 'ANPR + Comune di Venezia · venice-open-data.vercel.app';

  const element =
    sizeKey === 'badge' ? (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '18px 28px',
          background: pal.bg,
          border: `2px solid ${pal.border}`,
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 10, height: 10, borderRadius: 99, background: pal.dot }} />
            <div style={{ display: 'flex', fontSize: 15, fontWeight: 700, letterSpacing: 1.5, color: pal.eyebrow }}>
              {eyebrowText}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {theme === 'led' ? (
              <SatoriLedPanel value={mainNumber} svgWidth={250} padX={1} />
            ) : (
              <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, letterSpacing: -2.5, lineHeight: 1, color: pal.number }}>
                {mainNumber}
              </div>
            )}
            {show === 'estimate' && (
              <div
                style={{
                  display: 'flex',
                  fontSize: 18,
                  fontWeight: 700,
                  color: pal.badgeText,
                  background: pal.badgeBg,
                  border: `1px solid ${pal.badgeBorder}`,
                  padding: '4px 10px',
                  borderRadius: 999,
                }}
              >
                {marginStr}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
          <div style={{ display: 'flex', fontSize: 17, fontWeight: 600, color: pal.sub }}>{subtitleText}</div>
          <div style={{ display: 'flex', fontSize: 14, color: pal.muted }}>{secondaryText}</div>
          <div style={{ display: 'flex', fontSize: 13, color: pal.eyebrow }}>VOD – Venice Open Data</div>
        </div>
      </div>
    ) : sizeKey === 'wide' ? (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '30px 42px',
          background: pal.bg,
          border: `2px solid ${pal.border}`,
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 12, height: 12, borderRadius: 99, background: pal.dot }} />
            <div style={{ display: 'flex', fontSize: 19, fontWeight: 700, letterSpacing: 1.8, color: pal.eyebrow }}>
              {eyebrowText}
            </div>
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 17,
              fontWeight: 700,
              color: pal.badgeText,
              background: pal.badgeBg,
              border: `1px solid ${pal.badgeBorder}`,
              padding: '6px 16px',
              borderRadius: 999,
            }}
          >
            {show === 'official' ? anchorMonth : anprDate}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            {theme === 'led' ? (
              <SatoriLedPanel value={mainNumber} svgWidth={500} padX={2} />
            ) : (
              <div style={{ display: 'flex', fontSize: 110, fontWeight: 800, letterSpacing: -4, lineHeight: 0.95, color: pal.number }}>
                {mainNumber}
              </div>
            )}
            {show === 'estimate' && (
              <div
                style={{
                  display: 'flex',
                  fontSize: 26,
                  fontWeight: 700,
                  color: pal.badgeText,
                  background: pal.badgeBg,
                  border: `1px solid ${pal.badgeBorder}`,
                  padding: '6px 16px',
                  borderRadius: 999,
                }}
              >
                {marginStr}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, color: pal.sub }}>{subtitleText}</div>
          <div style={{ display: 'flex', fontSize: 18, color: pal.muted }}>{secondaryText}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <svg width="716" height="44" viewBox="0 0 716 44">
            <polyline fill="none" stroke={pal.line} strokeWidth="3.5" strokeLinejoin="round" points={buildSparkline(716, 44)} />
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, color: pal.muted }}>
            <span>1871 – 2026</span>
            <span>{footerSource}</span>
          </div>
        </div>
      </div>
    ) : (
      // square (600x600) ideale per widget 2x2 smartphone
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '40px 40px',
          background: pal.bg,
          border: `2px solid ${pal.border}`,
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 14, height: 14, borderRadius: 99, background: pal.dot }} />
            <div style={{ display: 'flex', fontSize: 19, fontWeight: 700, letterSpacing: 1.8, color: pal.eyebrow }}>
              {eyebrowText}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            {theme === 'led' ? (
              <SatoriLedPanel value={mainNumber} svgWidth={486} padX={2} />
            ) : (
              <div style={{ display: 'flex', fontSize: 112, fontWeight: 800, letterSpacing: -4.5, lineHeight: 0.95, color: pal.number }}>
                {mainNumber}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {show === 'estimate' && (
              <div
                style={{
                  display: 'flex',
                  fontSize: 22,
                  fontWeight: 700,
                  color: pal.badgeText,
                  background: pal.badgeBg,
                  border: `1px solid ${pal.badgeBorder}`,
                  padding: '4px 14px',
                  borderRadius: 999,
                }}
              >
                {marginStr}
              </div>
            )}
            <div style={{ display: 'flex', fontSize: 23, fontWeight: 600, color: pal.sub }}>{subtitleText}</div>
          </div>
          <div style={{ display: 'flex', fontSize: 19, color: pal.muted }}>{secondaryText}</div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <svg width="520" height="66" viewBox="0 0 520 66">
            <polyline fill="none" stroke={pal.line} strokeWidth="4" strokeLinejoin="round" points={buildSparkline(520, 66)} />
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 16, color: pal.muted }}>
            <span>VOD · ANPR + Comune VE</span>
            <span>{show === 'official' ? anchorMonth : anprDate}</span>
          </div>
        </div>
      </div>
    );

  return new ImageResponse(element, {
    width: dims.width,
    height: dims.height,
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
