import type { Metadata } from 'next';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { formatIsoDateShort, formatYearMonth, type AnprResidentsPayload } from '@/lib/anprResidents';
import { getAnprResidents } from '@/server/sources/anprResidents';
import { getResidentsFaq } from '@/lib/residentsFaq';
import { SITE_NAME, breadcrumbJsonLd, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { licenseUrl } from '@/lib/provenance/licenses';
import { ResidentsCounterView } from '@/components/ResidentsCounterView';

export const revalidate = 3600;

const DATA = RESIDENTS_HISTORY;
const LATEST = DATA.latest;
const FORMATTED_ESTUARY = LATEST.estuary.toLocaleString('it-IT');
const FORMATTED_MAINLAND = LATEST.mainland.toLocaleString('it-IT');
const FORMATTED_OFFICIAL_CS = LATEST.historicCentre.toLocaleString('it-IT');
const FORMATTED_OFFICIAL_CITY = LATEST.municipality.toLocaleString('it-IT');

function buildSeoCopy(anpr: AnprResidentsPayload) {
  const est = anpr.estimate;
  const estYear = Number(anpr.date.slice(0, 4)) || LATEST.year;
  const estDateShort = formatIsoDateShort(anpr.date, 'it-IT');
  const estCount = est.estimatedResidents.toLocaleString('it-IT');
  const estMargin = est.uncertaintyMargin.toLocaleString('it-IT');
  const anchorMonth = formatYearMonth(est.anchorYear, est.anchorMonth, 'it-IT');
  const anchorCs = est.anchorHistoricCentre.toLocaleString('it-IT');
  const anprCity = anpr.venice.residents.toLocaleString('it-IT');
  const peakPct = Math.abs(
    ((est.estimatedResidents - DATA.peak.historicCentre) / DATA.peak.historicCentre) * 100,
  ).toLocaleString('it-IT', { maximumFractionDigits: 1 });

  const pageTitle = `Quanti residenti ha Venezia oggi? ~${estCount} (stima ${estYear}) | VOD`;
  const pageDescription = `Contatore residenti Venezia Centro Storico (${estDateShort}): ~${estCount} (±${estMargin}, stima VOD su ANPR e bilancio ${anchorMonth}: ${anchorCs}). Serie 1871–${estYear}, sestieri e isole.`;
  const ogTitle = `Residenti a Venezia oggi: ~${estCount} (±${estMargin}) · Stima VOD ${estYear}`;
  const twitterDesc = `Stima giornaliera VOD (${estDateShort}) ancorata al bilancio ufficiale ${anchorMonth} (${anchorCs}) e ANPR (${anprCity} Comune). Mappa animata 1871–${estYear}, sestieri e isole.`;
  const ogImageUrl = '/residenti/opengraph-image';

  return {
    estYear,
    estDateShort,
    estCount,
    estMargin,
    anchorMonth,
    anchorCs,
    anprCity,
    peakPct,
    pageTitle,
    pageDescription,
    ogTitle,
    twitterDesc,
    ogImageUrl,
  };
}

export async function generateMetadata(): Promise<Metadata> {
  const anpr = await getAnprResidents();
  const seo = buildSeoCopy(anpr);

  return {
    title: { absolute: seo.pageTitle },
    description: seo.pageDescription,
    keywords: [
      'residenti Venezia',
      'residenti Venezia oggi',
      `residenti Venezia ${seo.estYear}`,
      'contatore residenti Venezia',
      'stima residenti Venezia VOD',
      'ANPR Venezia residenti',
      'contatore Campo San Bortolo Venezia',
      'abitanti Venezia centro storico',
      'quanti abitanti ha Venezia',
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
      `Venice population ${seo.estYear}`,
      'Venice historic centre residents',
    ],
    alternates: {
      canonical: '/residenti',
    },
    openGraph: {
      title: `${seo.ogTitle} | ${SITE_NAME}`,
      description: seo.pageDescription,
      url: `${SITE_URL}/residenti`,
      siteName: SITE_NAME,
      locale: 'it_IT',
      type: 'article',
      publishedTime: '2026-04-01T00:00:00Z',
      modifiedTime: anpr.date,
      images: [
        {
          url: seo.ogImageUrl,
          width: 1200,
          height: 630,
          alt: seo.ogTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: seo.ogTitle,
      description: seo.twitterDesc,
      images: [seo.ogImageUrl],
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
}

export default async function ResidentiPage() {
  const anpr = await getAnprResidents();
  const seo = buildSeoCopy(anpr);
  const faqIt = getResidentsFaq('it', anpr);
  const pageUrl = `${SITE_URL}/residenti`;
  const ogImageAbs = `${SITE_URL}${seo.ogImageUrl}`;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Residenti a Venezia', path: '/residenti' },
      ]),
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: seo.pageTitle,
        description: seo.pageDescription,
        inLanguage: 'it-IT',
        datePublished: '2026-04-01',
        dateModified: anpr.date,
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: ogImageAbs,
          width: 1200,
          height: 630,
        },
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
        name: `Contatore residenti Venezia: stima giornaliera VOD e serie storica 1871–${seo.estYear}`,
        description: `Stima giornaliera VOD dei residenti di Venezia Centro Storico al ${seo.estDateShort}: ~${seo.estCount} abitanti (±${seo.estMargin}), ancorata al bilancio mensile ufficiale del Comune di Venezia (${seo.anchorMonth}: ${seo.anchorCs}) e al dato giornaliero ANPR (${seo.anprCity} residenti nel Comune). Serie storica ufficiale 1871–${DATA.referenceYear}: Centro Storico ${FORMATTED_OFFICIAL_CS}, Estuario ${FORMATTED_ESTUARY}, Terraferma ${FORMATTED_MAINLAND}, Totale Comune ${FORMATTED_OFFICIAL_CITY}, con dettaglio per sestiere e isola dal 2001.`,
        url: pageUrl,
        image: ogImageAbs,
        inLanguage: 'it-IT',
        license: licenseUrl('cc0-1.0'),
        temporalCoverage: `1871/${anpr.date}`,
        spatialCoverage: {
          '@type': 'Place',
          name: 'Comune di Venezia (Centro Storico, Estuario, Terraferma)',
        },
        measurementTechnique:
          'Ancoraggio all’ultimo bilancio mensile ufficiale dell’Anagrafe del Comune di Venezia con riallineamento statistico del totale giornaliero ANPR e deriva strutturale post-2001',
        keywords: [
          'residenti Venezia',
          'popolazione Venezia Centro Storico',
          'ANPR Venezia',
          'Anagrafe Comune di Venezia',
          'spopolamento Venezia',
        ],
        variableMeasured: [
          'Stima giornaliera VOD della popolazione residente nel Centro Storico di Venezia',
          'Popolazione residente giornaliera del Comune di Venezia (ANPR)',
          'Popolazione residente ufficiale da bilanci mensili e serie storica al 31 dicembre',
        ],
        creator: [
          {
            '@type': 'GovernmentOrganization',
            name: DATA.source,
            url: DATA.sourceUrl,
          },
          {
            '@type': 'GovernmentOrganization',
            name: anpr.meta.source,
            url: anpr.meta.sourceUrl,
          },
        ],
        isAccessibleForFree: true,
        datePublished: '2026-04-01',
        dateModified: anpr.date,
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_URL}/api/anpr-residenti`,
          },
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_URL}/api/datasets/anpr_residents`,
          },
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
      <ResidentsCounterView initialAnpr={anpr} />
    </>
  );
}
