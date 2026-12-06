import type { Metadata } from 'next';
import InteractiveMapApp from '@/components/InteractiveMapApp';
import { SITE_DESCRIPTION, SITE_NAME, breadcrumbJsonLd, jsonLd, pageMetadata } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

const MAP_TITLE = 'Mappa interattiva di Venezia: vaporetti live, marea e open data';

export const metadata: Metadata = pageMetadata({
  path: '/map',
  title: MAP_TITLE,
  description: SITE_DESCRIPTION,
});

export default function MapPage() {
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Mappa interattiva', path: '/map' },
      ]),
      {
        '@type': 'WebApplication',
        '@id': `${SITE_URL}/map#app`,
        publisher: { '@id': `${SITE_URL}/#organization` },
        name: `${SITE_NAME} – Mappa interattiva`,
        url: `${SITE_URL}/map`,
        description: SITE_DESCRIPTION,
        applicationCategory: 'TravelApplication',
        operatingSystem: 'Web',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
        inLanguage: ['it', 'en'],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <InteractiveMapApp />
    </>
  );
}
