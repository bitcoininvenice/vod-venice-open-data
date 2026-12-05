import type { Metadata } from 'next';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { getResidentsFaq } from '@/lib/residentsFaq';
import { SITE_NAME, breadcrumbJsonLd, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { ResidentsCounterView } from '@/components/ResidentsCounterView';

const DATA = RESIDENTS_HISTORY;
const LATEST = DATA.latest;
const FORMATTED_LATEST = LATEST.historicCentre.toLocaleString('it-IT');
const FORMATTED_PEAK = DATA.peak.historicCentre.toLocaleString('it-IT');
const FORMATTED_ESTUARY = LATEST.estuary.toLocaleString('it-IT');
const FORMATTED_CITY = LATEST.municipality.toLocaleString('it-IT');

const PAGE_TITLE = `Quanti residenti ha Venezia? ${FORMATTED_LATEST} nel Centro Storico (${LATEST.year}) – Storico 1871–${LATEST.year}`;
const PAGE_DESCRIPTION = `Residenti ufficiali di Venezia Centro Storico al 31 dicembre ${LATEST.year}: ${FORMATTED_LATEST} abitanti (${LATEST.deltaHistoricCentre} in un anno, ${DATA.peak.deltaFromPeakPct}% dal picco del ${DATA.peak.year} con ${FORMATTED_PEAK}). Mappa interattiva animata 1871–${LATEST.year}, sestieri e isole della laguna (Lido, Murano, Burano, Pellestrina: ${FORMATTED_ESTUARY} residenti; totale Comune ${FORMATTED_CITY}). Fonte Anagrafe Comune di Venezia.`;
const OG_IMAGE = {
  url: '/residenti/opengraph-image',
  width: 1200,
  height: 630,
  alt: `Residenti a Venezia Centro Storico: ${FORMATTED_LATEST} al 31 dicembre ${LATEST.year}`,
};

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESCRIPTION,
  keywords: [
    'residenti Venezia',
    'abitanti Venezia centro storico',
    'quanti abitanti ha Venezia',
    `residenti Venezia ${LATEST.year}`,
    'popolazione Venezia centro storico',
    'spopolamento Venezia',
    'serie storica abitanti Venezia 1871',
    'residenti sestieri Venezia',
    'abitanti Cannaregio',
    'abitanti Castello Venezia',
    'abitanti San Marco',
    'abitanti Giudecca',
    'abitanti Murano',
    'abitanti Burano',
    'abitanti Lido di Venezia',
    'abitanti Pellestrina',
    'Venice population',
    'Venice historic centre residents',
  ],
  alternates: {
    canonical: '/residenti',
  },
  openGraph: {
    title: `${PAGE_TITLE} | ${SITE_NAME}`,
    description: PAGE_DESCRIPTION,
    url: `${SITE_URL}/residenti`,
    siteName: SITE_NAME,
    locale: 'it_IT',
    type: 'article',
    modifiedTime: DATA.referenceDate,
    images: [OG_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: `Residenti a Venezia Centro Storico: ${FORMATTED_LATEST} (${LATEST.year})`,
    description: `Mappa animata 1871–${LATEST.year}, sestieri e isole della laguna (Murano, Burano, Lido, Pellestrina). Dati ufficiali Anagrafe Comune di Venezia.`,
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function ResidentiPage() {
  const faqIt = getResidentsFaq('it');
  const pageUrl = `${SITE_URL}/residenti`;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Metriche', path: '/metrics' },
        { name: 'Residenti a Venezia', path: '/residenti' },
      ]),
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: PAGE_TITLE,
        description: PAGE_DESCRIPTION,
        inLanguage: 'it-IT',
        dateModified: DATA.referenceDate,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: {
          '@type': 'Place',
          name: 'Venezia Centro Storico e Laguna di Venezia',
          geo: { '@type': 'GeoCoordinates', latitude: 45.4383, longitude: 12.3358 },
        },
        mainEntity: { '@id': `${pageUrl}#dataset` },
      },
      {
        '@type': 'Dataset',
        '@id': `${pageUrl}#dataset`,
        name: `Serie storica popolazione residente a Venezia (1871–${DATA.referenceYear})`,
        description: `Popolazione residente ufficiale di Venezia Centro Storico (${FORMATTED_LATEST} nel ${DATA.referenceYear}), Estuario (${FORMATTED_ESTUARY}), Terraferma (${LATEST.mainland.toLocaleString('it-IT')}) e Totale Comune (${FORMATTED_CITY}) dal 1871 al ${DATA.referenceYear}, con dettaglio per sestiere e isola dal 2001.`,
        url: pageUrl,
        inLanguage: 'it-IT',
        temporalCoverage: `1871/${DATA.referenceYear}`,
        spatialCoverage: {
          '@type': 'Place',
          name: 'Comune di Venezia (Centro Storico, Estuario, Terraferma)',
        },
        variableMeasured: 'Popolazione residente al 31 dicembre',
        creator: {
          '@type': 'GovernmentOrganization',
          name: DATA.source,
          url: DATA.sourceUrl,
        },
        isAccessibleForFree: true,
        dateModified: DATA.referenceDate,
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_URL}/api/datasets/residents_history`,
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/vnd.oasis.opendocument.spreadsheet',
            contentUrl: DATA.files.zones,
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/vnd.oasis.opendocument.spreadsheet',
            contentUrl: DATA.files.localities,
          },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${pageUrl}#faq`,
        mainEntity: faqIt.map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: {
            '@type': 'Answer',
            text: item.answer,
          },
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <ResidentsCounterView />
    </>
  );
}
