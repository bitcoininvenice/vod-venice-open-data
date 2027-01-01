import type { Metadata } from 'next';
import { DameDirectoryView } from '@/components/dame/DameDirectoryView';
import { DAME_SERVICES, getDameFaqs } from '@/lib/dameServices';
import { SITE_NAME, SITE_UPDATED_DATE, breadcrumbJsonLd, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

const PAGE_URL = `${SITE_URL}/domandime`;
const TITLE = `Domandime Venezia: ${DAME_SERVICES.length} servizi comunali DiMe e Veritas | VOD`;
const DESCRIPTION = `Domandime ("chiedimi" in veneziano): guida rapida ai ${DAME_SERVICES.length} servizi pubblici di Venezia — DiMe, Veritas, AVM/ACTV, ANPR, Questura e ULSS 3.`;
const OG_IMAGE = '/domandime/opengraph-image';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: [
    'Domandime Venezia',
    'DiMe Comune di Venezia',
    'servizi online Comune di Venezia',
    'sportello cittadino Venezia',
    'appuntamento anagrafe Venezia',
    'rifiuti ingombranti Venezia Veritas',
    'dove lo butto Venezia',
    'multe Polizia Locale Venezia',
    '041 041 Comune di Venezia',
  ],
  alternates: { canonical: '/domandime' },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: PAGE_URL,
    siteName: SITE_NAME,
    locale: 'it_IT',
    type: 'website',
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 630,
        alt: TITLE,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
    images: [OG_IMAGE],
  },
  robots: {
    index: true,
    follow: true,
    'max-video-preview': -1,
    'max-image-preview': 'large',
    'max-snippet': -1,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function DamePage() {
  const featured = DAME_SERVICES.filter((s) => s.featured);
  const faqs = getDameFaqs('it');

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Domandime · Servizi Venezia', path: '/domandime' },
      ]),
      {
        '@type': 'CollectionPage',
        '@id': `${PAGE_URL}#webpage`,
        url: PAGE_URL,
        name: TITLE,
        description: DESCRIPTION,
        inLanguage: 'it-IT',
        datePublished: '2027-01-01',
        dateModified: SITE_UPDATED_DATE,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${SITE_URL}${OG_IMAGE}`,
          width: 1200,
          height: 630,
        },
        about: {
          '@type': 'Place',
          name: 'Comune di Venezia',
          geo: { '@type': 'GeoCoordinates', latitude: 45.4371, longitude: 12.3326 },
        },
        mainEntity: { '@id': `${PAGE_URL}#services` },
      },
      {
        '@type': 'ItemList',
        '@id': `${PAGE_URL}#services`,
        name: 'Servizi civici più cercati a Venezia (Domandime)',
        numberOfItems: DAME_SERVICES.length,
        itemListElement: featured.map((svc, idx) => ({
          '@type': 'ListItem',
          position: idx + 1,
          name: svc.titleIt,
          description: svc.summaryIt,
          url: svc.url,
        })),
      },
      {
        '@type': 'FAQPage',
        '@id': `${PAGE_URL}#faq`,
        mainEntity: faqs.map((item) => ({
          '@type': 'Question',
          name: item.q,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.a,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <DameDirectoryView />
    </>
  );
}
