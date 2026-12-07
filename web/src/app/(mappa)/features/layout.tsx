import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const DESCRIPTION =
  'Tutte le funzionalità di VOD: percorsi a piedi e in vaporetto, ritardi ACTV live, simulatore acqua alta, numeri civici, residenti e open data di Venezia.';

export const metadata: Metadata = pageMetadata({
  path: '/features',
  title: 'Funzionalità di VOD',
  description: DESCRIPTION,
});

const schema = subpageGraphJsonLd({
  path: '/features',
  name: 'Funzionalità di VOD – Venice Open Data',
  description: DESCRIPTION,
  breadcrumbName: 'Funzionalità',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
