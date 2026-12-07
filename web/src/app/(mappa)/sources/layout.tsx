import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const TITLE = 'Stato delle fonti dati';
const DESCRIPTION =
  'Le fonti di VOD in tempo reale: ente, licenza, frequenza di aggiornamento e stato di ogni dataset su Venezia (Comune, ACTV, ARPAV, ISTAT, OpenStreetMap…).';

export const metadata: Metadata = pageMetadata({
  path: '/sources',
  title: TITLE,
  description: DESCRIPTION,
});

const schema = subpageGraphJsonLd({
  path: '/sources',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'Stato delle fonti',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
