import { ImageResponse } from 'next/og';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DAME_CATEGORIES, DAME_SERVICES } from '@/lib/dameServices';

export const revalidate = 86400;

const LOGO = `data:image/png;base64,${readFileSync(join(process.cwd(), 'public', 'logo-mark.png')).toString('base64')}`;

export const alt = `Domandime Venezia: guida rapida ai ${DAME_SERVICES.length} servizi comunali DiMe, Veritas, AVM/ACTV, ANPR e ULSS 3`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function DameOpengraphImage() {
  const total = DAME_SERVICES.length;
  const categories = DAME_CATEGORIES.length;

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
              color: '#67e8f9',
              border: '1px solid rgba(103,232,249,0.4)',
              background: 'rgba(103,232,249,0.12)',
              padding: '8px 20px',
              borderRadius: 999,
            }}
          >
            {`${total} servizi · ${categories} categorie`}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', fontSize: 102, fontWeight: 700, lineHeight: 0.95, letterSpacing: -3, color: '#ffffff' }}>
            <span>Doman</span>
            <span style={{ color: '#67e8f9' }}>dime</span>
          </div>
          <div style={{ display: 'flex', fontSize: 40, fontWeight: 700, color: '#d8eef4', letterSpacing: -0.5 }}>
            Al servizio di residenti e visitatori a Venezia
          </div>
          <div style={{ display: 'flex', fontSize: 24, color: '#9ad8ea', marginTop: 4 }}>
            Tutti gli sportelli DiMe, Veritas (Dove lo butto e ingombranti), AVM/ACTV, ANPR e ULSS 3.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderTop: '1px solid rgba(255,255,255,0.14)', paddingTop: 22 }}>
          <div style={{ display: 'flex', gap: 14, fontSize: 21, color: '#cbd5e1' }}>
            <span>Ricerca in italiano semplice</span>
            <span style={{ color: '#67e8f9' }}>·</span>
            <span>Link diretti ai portali ufficiali</span>
          </div>
          <div style={{ display: 'flex', fontSize: 22, fontWeight: 700, color: '#ffffff' }}>
            Call Center DiMe · 041 041
          </div>
        </div>
      </div>
    ),
    size,
  );
}
