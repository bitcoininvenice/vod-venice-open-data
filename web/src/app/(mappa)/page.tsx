import type { Metadata } from 'next';
import { LandingPage } from '@/components/landing/LandingPage';
import { SITE_NAME, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { GUIDE_PATHS } from '@/lib/guides/paths';

const HOME_TITLE = 'VOD – Venice Open Data | Mappa di Venezia, marea e residenti';
const HOME_DESCRIPTION =
  'Mappa open data di Venezia: trasporti live, marea e simulatore acqua alta, contatore residenti 1871–2026, 26 strumenti e server MCP. Gratuito, fonte e licenza.';

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description: HOME_DESCRIPTION,
  alternates: { canonical: '/' },
  openGraph: {
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: 'it_IT',
    type: 'website',
    images: [
      {
        url: '/opengraph-image',
        width: 1200,
        height: 630,
        alt: `${SITE_NAME}: piattaforma open data di Venezia con mappa live, vaporetti, marea e residenti`,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOME_TITLE,
    description: HOME_DESCRIPTION,
    images: ['/opengraph-image'],
  },
};

export default function HomeLandingPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: HOME_TITLE,
        description: HOME_DESCRIPTION,
        inLanguage: 'it-IT',
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: {
          '@type': 'Place',
          name: 'Venezia e Laguna di Venezia',
          geo: { '@type': 'GeoCoordinates', latitude: 45.4371, longitude: 12.3326 },
        },
        mainEntity: { '@id': `${SITE_URL}/#app` },
      },
      {
        '@type': 'ItemList',
        name: 'Moduli principali di VOD – Venice Open Data',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Mappa interattiva di Venezia', url: `${SITE_URL}/map` },
          { '@type': 'ListItem', position: 2, name: 'Contatore residenti Venezia 1871–2026', url: `${SITE_URL}/residenti` },
          { '@type': 'ListItem', position: 3, name: 'Marea a Venezia oggi e simulatore acqua alta', url: `${SITE_URL}${GUIDE_PATHS.tide.it}` },
          { '@type': 'ListItem', position: 4, name: 'Vaporetti ACTV in tempo reale', url: `${SITE_URL}${GUIDE_PATHS.vaporetti.it}` },
          { '@type': 'ListItem', position: 5, name: 'Metriche urbane, turismo e ambiente', url: `${SITE_URL}/metrics` },
          { '@type': 'ListItem', position: 6, name: 'Server MCP e API open data di Venezia', url: `${SITE_URL}/mcp` },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <LandingPage />
    </>
  );
}
