import type { Metadata } from 'next';
import {
  ResidentsEmbed,
  type ResidentsEmbedLang,
  type ResidentsEmbedMode,
  type ResidentsEmbedShow,
  type ResidentsEmbedTheme,
} from '@/components/ResidentsEmbed';

// Riquadro da incorporare: non indicizzato autonomamente (la pagina canonica e /residenti)
export const metadata: Metadata = {
  title: 'Residenti a Venezia – riquadro incorporabile',
  robots: { index: false, follow: true },
  alternates: { canonical: '/residenti' },
};

export const dynamic = 'force-dynamic';

type RawSearchParams = Promise<Record<string, string | string[] | undefined>>;

function pickParam(sp: Record<string, string | string[] | undefined>, key: string): string | undefined {
  const v = sp[key];
  return Array.isArray(v) ? v[0] : v;
}

export default async function ResidentsEmbedPage({ searchParams }: { searchParams: RawSearchParams }) {
  const sp = await searchParams;
  const rawTheme = pickParam(sp, 'theme');
  const rawMode = pickParam(sp, 'mode');
  const rawShow = pickParam(sp, 'show');
  const rawLang = pickParam(sp, 'lang');

  const theme: ResidentsEmbedTheme = rawTheme === 'led' || rawTheme === 'light' ? rawTheme : 'dark';
  const mode: ResidentsEmbedMode = rawMode === 'compact' || rawMode === 'board' ? rawMode : 'card';
  const show: ResidentsEmbedShow = rawShow === 'official' ? 'official' : 'estimate';
  const lang: ResidentsEmbedLang = rawLang === 'en' ? 'en' : 'it';

  return <ResidentsEmbed theme={theme} mode={mode} show={show} lang={lang} />;
}
