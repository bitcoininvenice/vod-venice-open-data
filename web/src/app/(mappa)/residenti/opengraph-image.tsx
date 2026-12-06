import { ImageResponse } from 'next/og';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { formatIsoDateShort, formatYearMonth } from '@/lib/anprResidents';
import { getAnprResidents } from '@/server/sources/anprResidents';

export const revalidate = 3600;

const LOGO = `data:image/png;base64,${readFileSync(join(process.cwd(), 'public', 'logo-mark.png')).toString('base64')}`;

const DATA = RESIDENTS_HISTORY;
const PEAK_STR = DATA.peak.historicCentre.toLocaleString('it-IT');

export const alt = 'Contatore residenti a Venezia Centro Storico: stima giornaliera VOD su ANPR e serie storica 1871–2026';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

function sparklinePoints(): string {
  const pts = DATA.history;
  const minY = pts[0].year;
  const maxY = pts[pts.length - 1].year;
  const spanY = Math.max(1, maxY - minY);
  const maxVal = DATA.peak.historicCentre;
  return pts
    .map((p) => {
      const x = ((p.year - minY) / spanY) * 1056;
      const y = 94 - (p.historicCentre / maxVal) * 86;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export default async function ResidentiOpengraphImage() {
  const anpr = await getAnprResidents();
  const est = anpr.estimate;
  const estYear = Number(anpr.date.slice(0, 4)) || DATA.referenceYear;
  const estStr = `~${est.estimatedResidents.toLocaleString('it-IT')}`;
  const marginStr = `±${est.uncertaintyMargin.toLocaleString('it-IT')}`;
  const dateStr = formatIsoDateShort(anpr.date, 'it-IT');
  const anchorMonth = formatYearMonth(est.anchorYear, est.anchorMonth, 'it-IT');
  const anchorCs = est.anchorHistoricCentre.toLocaleString('it-IT');
  const peakPct = `−${Math.abs(
    ((est.estimatedResidents - DATA.peak.historicCentre) / DATA.peak.historicCentre) * 100,
  ).toLocaleString('it-IT', { maximumFractionDigits: 1 })}%`;

  const line = sparklinePoints();
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '54px 72px',
          background: 'linear-gradient(135deg, #091118 0%, #0f2433 58%, #103b4a 100%)',
          color: '#eef2f1',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <div
              style={{
                width: 60,
                height: 60,
                borderRadius: 16,
                background: '#0a0f1d',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img src={LOGO} width={50} height={50} alt="" />
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.4 }}>VOD – Venice Open Data</div>
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 22,
              color: '#fcd34d',
              border: '1px solid rgba(251,191,36,0.4)',
              background: 'rgba(251,191,36,0.12)',
              padding: '8px 18px',
              borderRadius: 999,
            }}
          >
            {`Stima giornaliera VOD · ${dateStr}`}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 22 }}>
            <div style={{ display: 'flex', fontSize: 138, fontWeight: 800, lineHeight: 0.92, letterSpacing: -4, color: '#ffffff' }}>
              {estStr}
            </div>
            <div
              style={{
                display: 'flex',
                fontSize: 34,
                fontWeight: 700,
                color: '#fcd34d',
                background: 'rgba(251,191,36,0.14)',
                border: '1px solid rgba(251,191,36,0.35)',
                padding: '6px 18px',
                borderRadius: 999,
              }}
            >
              {marginStr}
            </div>
          </div>
          <div style={{ display: 'flex', fontSize: 38, fontWeight: 700, color: '#d8eef4', letterSpacing: -0.5 }}>
            Residenti stimati a Venezia Centro Storico
          </div>
          <div style={{ display: 'flex', gap: 20, marginTop: 8, fontSize: 24 }}>
            <span style={{ color: '#8fd2e8', fontWeight: 700 }}>
              {`Ufficiale ${anchorMonth}: ${anchorCs}`}
            </span>
            <span style={{ color: '#9ab3bd' }}>·</span>
            <span style={{ color: '#fb7185', fontWeight: 700 }}>
              {`${peakPct} dal picco ${DATA.peak.year} (${PEAK_STR})`}
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <svg width="1056" height="98" viewBox="0 0 1056 98">
            <polyline fill="none" stroke="#5cc8ff" strokeWidth="4.5" strokeLinejoin="round" points={line} />
          </svg>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, color: '#8b989c' }}>
            <span>1871</span>
            <span>{`Serie storica 1871–${estYear} · ANPR + Anagrafe Comune di Venezia`}</span>
            <span>{String(estYear)}</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
