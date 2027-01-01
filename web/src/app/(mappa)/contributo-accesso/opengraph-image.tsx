import { ImageResponse } from 'next/og';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ACCESS_FEE_2027_TOTAL_DAYS,
  ACCESS_FEE_HOURS,
  ACCESS_FEE_PRICE_EARLY_EUR,
  ACCESS_FEE_PRICE_LATE_EUR,
  ACCESS_FEE_YEAR,
} from '@/lib/accessFeeCalendar';

export const revalidate = 86400;

const LOGO = `data:image/png;base64,${readFileSync(join(process.cwd(), 'public', 'logo-mark.png')).toString('base64')}`;

export const alt = `Contributo di Accesso Venezia ${ACCESS_FEE_YEAR}: calendario ${ACCESS_FEE_2027_TOTAL_DAYS} giornate, orari ${ACCESS_FEE_HOURS} e prezzi ${ACCESS_FEE_PRICE_EARLY_EUR} € – ${ACCESS_FEE_PRICE_LATE_EUR} €`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function ContributoAccessoOpengraphImage() {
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
          background: 'linear-gradient(135deg, #06182c 0%, #0a2a4a 56%, #0c3b5e 100%)',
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
                background: '#051126',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <img src={LOGO} width={60} height={60} alt="" />
            </div>
            <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: -0.4 }}>VOD – Venice Open Data</div>
          </div>
          <div
            style={{
              display: 'flex',
              fontSize: 22,
              fontWeight: 700,
              color: '#fcd34d',
              border: '1px solid rgba(251,191,36,0.42)',
              background: 'rgba(251,191,36,0.14)',
              padding: '8px 20px',
              borderRadius: 999,
            }}
          >
            {`Calendario ufficiale ${ACCESS_FEE_YEAR}`}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.8, color: '#ffffff' }}>
            {`Contributo di Accesso Venezia ${ACCESS_FEE_YEAR}`}
          </div>
          <div style={{ display: 'flex', fontSize: 28, color: '#b7e4f2' }}>
            Verifica subito la data, le festività, le tariffe e le esenzioni per la Città Antica.
          </div>

          <div style={{ display: 'flex', gap: 18, marginTop: 10 }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '16px 24px',
                borderRadius: 16,
                background: 'rgba(34,211,238,0.14)',
                border: '1px solid rgba(34,211,238,0.38)',
              }}
            >
              <span style={{ fontSize: 18, color: '#67e8f9', fontWeight: 700 }}>GIORNATE 2027</span>
              <span style={{ fontSize: 42, fontWeight: 800, color: '#ffffff' }}>{`${ACCESS_FEE_2027_TOTAL_DAYS} giorni`}</span>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '16px 24px',
                borderRadius: 16,
                background: 'rgba(251,191,36,0.14)',
                border: '1px solid rgba(251,191,36,0.38)',
              }}
            >
              <span style={{ fontSize: 18, color: '#fcd34d', fontWeight: 700 }}>TARIFFE</span>
              <span style={{ fontSize: 42, fontWeight: 800, color: '#ffffff' }}>{`${ACCESS_FEE_PRICE_EARLY_EUR} € / ${ACCESS_FEE_PRICE_LATE_EUR} €`}</span>
            </div>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                padding: '16px 24px',
                borderRadius: 16,
                background: 'rgba(255,255,255,0.09)',
                border: '1px solid rgba(255,255,255,0.22)',
              }}
            >
              <span style={{ fontSize: 18, color: '#cbd5e1', fontWeight: 700 }}>FASCIA ORARIA</span>
              <span style={{ fontSize: 42, fontWeight: 800, color: '#ffffff' }}>{ACCESS_FEE_HOURS}</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 22 }}>
          <div style={{ display: 'flex', gap: 14, fontSize: 21, color: '#cbd5e1' }}>
            <span>26 marzo – 15 agosto 2027</span>
            <span style={{ color: '#67e8f9' }}>·</span>
            <span>Under 14 gratis</span>
            <span style={{ color: '#67e8f9' }}>·</span>
            <span>Fonte: cda.ve.it</span>
          </div>
          <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, color: '#67e8f9' }}>
            /contributo-accesso
          </div>
        </div>
      </div>
    ),
    size,
  );
}
