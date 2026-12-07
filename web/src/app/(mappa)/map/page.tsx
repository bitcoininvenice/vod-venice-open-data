import type { Metadata } from 'next';
import InteractiveMapApp from '@/components/InteractiveMapApp';
import { SITE_NAME, jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const MAP_TITLE = 'Mappa di Venezia: vaporetti live, marea e open data';
const MAP_DESCRIPTION =
  'Mappa interattiva gratuita di Venezia: vaporetti ACTV live con ritardi, marea e simulatore acqua alta, percorsi, numeri civici e 74 livelli open data.';

const baseMeta = pageMetadata({
  path: '/map',
  title: MAP_TITLE,
  description: MAP_DESCRIPTION,
});

export const metadata: Metadata = {
  ...baseMeta,
  title: { absolute: `${MAP_TITLE} | VOD` },
  openGraph: {
    ...baseMeta.openGraph,
    title: `${MAP_TITLE} | ${SITE_NAME}`,
  },
  twitter: {
    ...baseMeta.twitter,
    title: `${MAP_TITLE} | VOD`,
  },
};

export default function MapPage() {
  const structuredData = subpageGraphJsonLd({
    path: '/map',
    name: MAP_TITLE,
    description: MAP_DESCRIPTION,
    breadcrumbName: 'Mappa interattiva',
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <InteractiveMapApp />
    </>
  );
}
