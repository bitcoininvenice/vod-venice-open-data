import type { Metadata } from 'next';
import type { MoseGateItem } from '@/lib/types';
import type { TideResponse, TideStation } from '@/lib/contracts/tide';
import { MOSE_GATES } from '@/lib/moseGates';
import { fetchUpstream } from '@/server/upstream';
import { MOSE_OPERATIONS_URL, parseMoseOperationsHtml } from '@/server/sources/moseOperations';
import {
  REFERENCE_STATION_ID,
  TIDE_FORECAST_URL,
  TIDE_LEVELS_URL,
  parseTideForecast,
  parseTideLevels,
  tideCategory,
  trendFromForecast,
} from '@/server/sources/tide';
import { getMoseFaq } from '@/lib/moseFaq';
import { SITE_NAME, SITE_UPDATED_DATE, breadcrumbJsonLd, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { PROVIDERS } from '@/lib/provenance/providers';
import { licenseUrl } from '@/lib/provenance/licenses';
import { MoseDashboardView } from '@/components/mose/MoseDashboardView';

export const revalidate = 300;

async function getInitialMoseTideData(): Promise<TideResponse['data'] | null> {
  const now = new Date();
  const [levels, forecast, moseOpsRes] = await Promise.all([
    fetchUpstream(TIDE_LEVELS_URL, parseTideLevels, { revalidate: 60, timeoutMs: 5000 }),
    fetchUpstream(TIDE_FORECAST_URL, (raw) => parseTideForecast(raw, now), { revalidate: 600, timeoutMs: 5000 }),
    fetchUpstream(MOSE_OPERATIONS_URL, parseMoseOperationsHtml, { responseType: 'text', revalidate: 300, timeoutMs: 7000 }),
  ]);

  const stations: TideStation[] = levels.ok ? levels.data : [];
  const byId = new Map(stations.map((s) => [s.id, s]));
  const reference = byId.get(REFERENCE_STATION_ID) ?? null;
  const forecastData = forecast.ok ? forecast.data : null;
  const moseOps = moseOpsRes.ok && moseOpsRes.data.barriers.length > 0 ? moseOpsRes.data : null;
  const barrierById = new Map((moseOps?.barriers ?? []).map((b) => [b.gateId, b]));

  const moseGates: MoseGateItem[] = MOSE_GATES.map(({ seaStationId, lagoonStationId, ...gate }) => {
    const live = barrierById.get(gate.id);
    return {
      ...gate,
      status: live ? live.status : gate.status,
      tideSeaCm: byId.get(seaStationId)?.levelCm ?? null,
      tideLagoonCm: byId.get(lagoonStationId)?.levelCm ?? null,
    };
  });

  if (!reference && !moseOps) return null;

  return {
    reference,
    category: reference ? tideCategory(reference.levelCm) : null,
    trend: trendFromForecast(forecastData, now),
    stations,
    forecast: forecastData,
    moseGates,
    moseOperations: moseOps,
  };
}

function buildSeoCopy(data: TideResponse['data'] | null) {
  const ops = data?.moseOperations ?? null;
  const total = ops?.totalClosures ?? 166;
  const pageTitle = `MOSE Venezia oggi: stato paratoie live e ${total} chiusure | VOD`;
  const pageDescription = `Stato reale del MOSE di Venezia (Autorità per la Laguna): 4 barriere a Lido, Malamocco e Chioggia, ${total} chiusure dal 2020, costi, danni evitati e marea CPSM.`;
  const ogTitle = `MOSE Venezia live: 4 barriere, ${total} chiusure e marea CPSM`;
  const ogImageUrl = '/opengraph-image';
  return { total, pageTitle, pageDescription, ogTitle, ogImageUrl };
}

export async function generateMetadata(): Promise<Metadata> {
  const data = await getInitialMoseTideData();
  const seo = buildSeoCopy(data);

  return {
    title: { absolute: seo.pageTitle },
    description: seo.pageDescription,
    alternates: {
      canonical: '/mose',
    },
    openGraph: {
      title: `${seo.ogTitle} | ${SITE_NAME}`,
      description: seo.pageDescription,
      url: `${SITE_URL}/mose`,
      siteName: SITE_NAME,
      locale: 'it_IT',
      type: 'article',
      publishedTime: '2026-12-17T00:00:00Z',
      modifiedTime: SITE_UPDATED_DATE,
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
      description: seo.pageDescription,
      images: [seo.ogImageUrl],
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
}

export default async function MoseDashboardPage() {
  const initialData = await getInitialMoseTideData();
  const seo = buildSeoCopy(initialData);
  const faqIt = getMoseFaq('it', initialData?.moseOperations ?? null);
  const pageUrl = `${SITE_URL}/mose`;
  const ogImageAbs = `${SITE_URL}${seo.ogImageUrl}`;

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'MOSE Venezia', path: '/mose' },
      ]),
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: seo.pageTitle,
        description: seo.pageDescription,
        inLanguage: 'it-IT',
        datePublished: '2026-12-17',
        dateModified: SITE_UPDATED_DATE,
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: ogImageAbs,
          width: 1200,
          height: 630,
        },
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: {
          '@type': 'Place',
          name: 'Bocche di Porto della Laguna di Venezia (Lido, Malamocco, Chioggia)',
          geo: { '@type': 'GeoCoordinates', latitude: 45.4293, longitude: 12.4126 },
        },
        mainEntity: { '@id': `${pageUrl}#dataset` },
      },
      {
        '@type': 'Dataset',
        '@id': `${pageUrl}#dataset`,
        name: `Operatività MOSE Venezia: stato paratoie live e registro ${seo.total} chiusure (2020–2026)`,
        description: seo.pageDescription,
        url: pageUrl,
        image: ogImageAbs,
        inLanguage: 'it-IT',
        license: licenseUrl(PROVIDERS.autoritaLaguna.license),
        temporalCoverage: '2020-10-03/..',
        spatialCoverage: {
          '@type': 'Place',
          name: 'Laguna di Venezia – Bocche di Porto di Lido, Malamocco e Chioggia',
        },
        variableMeasured: [
          'Stato operativo delle 4 barriere mobili MOSE (78 paratoie)',
          'Registro cronologico dei sollevamenti MOSE con durata e picco massimo in mare ZMPS',
          'Livello di marea live e previsione 48h CPSM a Punta della Salute',
        ],
        creator: [
          {
            '@type': 'GovernmentOrganization',
            name: PROVIDERS.autoritaLaguna.name,
            url: PROVIDERS.autoritaLaguna.url,
          },
          {
            '@type': 'GovernmentOrganization',
            name: PROVIDERS.cpsm.name,
            url: PROVIDERS.cpsm.url,
          },
        ],
        isAccessibleForFree: true,
        datePublished: '2026-12-17',
        dateModified: SITE_UPDATED_DATE,
        distribution: [
          {
            '@type': 'DataDownload',
            encodingFormat: 'application/json',
            contentUrl: `${SITE_URL}/api/tide`,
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
      <MoseDashboardView initialTideData={initialData} />
    </>
  );
}
