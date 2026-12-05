import type { Metadata } from 'next';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { SITE_URL } from '@/lib/site';
import { ResidentsCounterView } from '@/components/ResidentsCounterView';

const LATEST = RESIDENTS_HISTORY.latest;
const FORMATTED_LATEST = LATEST.historicCentre.toLocaleString('it-IT');

export const metadata: Metadata = {
  title: `Residenti a Venezia Centro Storico: ${FORMATTED_LATEST} (${LATEST.year})`,
  description: `Numero ufficiale dei residenti a Venezia Centro Storico (${FORMATTED_LATEST} al 31 dicembre ${LATEST.year}), serie storica dal 1871 al ${LATEST.year} e andamento per sestiere dal 2001. Fonte: Anagrafe Comune di Venezia.`,
  alternates: {
    canonical: '/residenti',
  },
  openGraph: {
    title: `Residenti a Venezia Centro Storico: ${FORMATTED_LATEST}`,
    description: `Dato ufficiale al 31 dicembre ${LATEST.year} (${LATEST.deltaHistoricCentre} rispetto al ${LATEST.year - 1}) con serie storica dal 1871 e grafico per sestiere.`,
    url: `${SITE_URL}/residenti`,
    siteName: 'VOD - Venice Open Data',
    locale: 'it_IT',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: `Residenti a Venezia Centro Storico: ${FORMATTED_LATEST}`,
    description: `Serie storica ufficiale 1871–${LATEST.year} e andamento per sestiere (Anagrafe Comune di Venezia).`,
  },
};

export default function ResidentiPage() {
  return <ResidentsCounterView />;
}
