import type { Metadata } from 'next';
import { AccessFeeCalendarView } from '@/components/dame/AccessFeeCalendarView';
import {
  ACCESS_FEE_2027_TOTAL_DAYS,
  ACCESS_FEE_HOURS,
  ACCESS_FEE_OFFICIAL_URL,
  ACCESS_FEE_YEAR,
  getAccessFeeFaqs,
} from '@/lib/accessFeeCalendar';
import { SITE_NAME, SITE_UPDATED_DATE, breadcrumbJsonLd, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

const PAGE_URL = `${SITE_URL}/contributo-accesso`;
const TITLE = `Contributo di Accesso Venezia ${ACCESS_FEE_YEAR}: date e prezzi 5€–10€ | VOD`;
const DESCRIPTION = `Calendario ${ACCESS_FEE_YEAR} del Contributo di Accesso a Venezia: verifica data sulle ${ACCESS_FEE_2027_TOTAL_DAYS} giornate (${ACCESS_FEE_HOURS}), tariffe 5 € / 10 €, esenzioni e cda.ve.it.`;
const OG_IMAGE = '/contributo-accesso/opengraph-image';

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  keywords: [
    'Contributo di Accesso Venezia 2027',
    'quanto costa contributo accesso Venezia',
    'ticket ingresso Venezia 5 euro 10 euro',
    'calendario contributo accesso Venezia',
    'quando si paga il biglietto per Venezia',
    'esenzioni contributo accesso Venezia',
    'cda.ve.it',
    'Venice access fee 2027 calendar price',
    'Venice day tripper fee 5 euro 10 euro',
  ],
  alternates: { canonical: '/contributo-accesso' },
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

export default function ContributoAccessoPage() {
  const faqs = getAccessFeeFaqs('it');

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Domandime · Servizi Venezia', path: '/domandime' },
        { name: `Contributo di Accesso ${ACCESS_FEE_YEAR}`, path: '/contributo-accesso' },
      ]),
      {
        '@type': 'WebPage',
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
          name: 'Città Antica di Venezia',
          geo: { '@type': 'GeoCoordinates', latitude: 45.4371, longitude: 12.3326 },
        },
        mainEntity: { '@id': `${PAGE_URL}#dataset` },
      },
      {
        '@type': 'Dataset',
        '@id': `${PAGE_URL}#dataset`,
        name: `Calendario Contributo di Accesso a Venezia ${ACCESS_FEE_YEAR} (${ACCESS_FEE_2027_TOTAL_DAYS} giornate)`,
        description: `Elenco completo delle ${ACCESS_FEE_2027_TOTAL_DAYS} giornate di applicazione del Contributo di Accesso alla Città Antica di Venezia nel ${ACCESS_FEE_YEAR} (dal 26 marzo al 15 agosto, fascia oraria ${ACCESS_FEE_HOURS}), con festività ed evoluzione 2024–${ACCESS_FEE_YEAR}.`,
        url: PAGE_URL,
        sameAs: ACCESS_FEE_OFFICIAL_URL,
        inLanguage: 'it-IT',
        temporalCoverage: '2027-03-26/2027-08-15',
        spatialCoverage: {
          '@type': 'Place',
          name: 'Città Antica di Venezia, Italia',
        },
        creator: {
          '@type': 'Organization',
          name: 'Comune di Venezia',
          url: ACCESS_FEE_OFFICIAL_URL,
        },
        isAccessibleForFree: true,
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
      <AccessFeeCalendarView />
    </>
  );
}
