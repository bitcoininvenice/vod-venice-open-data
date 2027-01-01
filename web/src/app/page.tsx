import type { Metadata } from 'next';
import {
  LandingPage,
  type LandingExternalSource,
  type LandingI18nBundle,
  type LandingResidentsSnapshot,
} from '@/components/landing/LandingPage';
import { SITE_NAME, SITE_PUBLISHED_DATE, SITE_UPDATED_DATE, jsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { GUIDE_PATHS } from '@/lib/guides/paths';
import { LAYER_CATALOG } from '@/lib/layerCatalog';
import { MCP_DATASETS } from '@/lib/mcp/catalog';
import { LATEST_MONTHLY_OFFICIAL, RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { PROVIDERS } from '@/lib/provenance/providers';
import { itUi } from '@/lib/i18n/ui.it';
import { enUi } from '@/lib/i18n/ui.en';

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

function buildLandingI18n(): LandingI18nBundle {
  return {
    it: {
      landing: itUi.landing,
      featuresPage: itUi.featuresPage,
      footerNotice: itUi.metricsPage.footer,
      switchLanguage: itUi.layersPage.switchLanguage,
    },
    en: {
      landing: enUi.landing,
      featuresPage: enUi.featuresPage,
      footerNotice: enUi.metricsPage.footer,
      switchLanguage: enUi.layersPage.switchLanguage,
    },
  };
}

function buildResidentsSnapshot(): LandingResidentsSnapshot {
  return {
    latestYear: RESIDENTS_HISTORY.latest.year,
    latestCount: RESIDENTS_HISTORY.latest.historicCentre,
    peakYear: RESIDENTS_HISTORY.peak.year,
    peakCount: RESIDENTS_HISTORY.peak.historicCentre,
    peakDeltaPct: RESIDENTS_HISTORY.peak.deltaFromPeakPct,
    officialMonth: LATEST_MONTHLY_OFFICIAL?.month ?? null,
    officialYear: LATEST_MONTHLY_OFFICIAL?.year ?? RESIDENTS_HISTORY.latest.year,
    officialCount: LATEST_MONTHLY_OFFICIAL?.historicCentre ?? RESIDENTS_HISTORY.latest.historicCentre,
    sparklinePoints: RESIDENTS_HISTORY.history.map((p) => [p.year, p.historicCentre]),
  };
}

function buildExternalSources(): LandingExternalSource[] {
  return [
    { name: 'Comune di Venezia Open Data', portal: PROVIDERS.comuneOpenData.portalName, url: PROVIDERS.comuneOpenData.url },
    { name: 'ANPR – Ministero dell’Interno', portal: PROVIDERS.anpr.portalName, url: PROVIDERS.anpr.url },
    { name: 'ACTV / AVM Open Data', portal: PROVIDERS.actvGtfs.portalName, url: PROVIDERS.actvGtfs.url },
    { name: 'ARPAV Open Data', portal: PROVIDERS.arpav.portalName, url: PROVIDERS.arpav.url },
    { name: 'OpenStreetMap', portal: PROVIDERS.osm.portalName, url: PROVIDERS.osm.url },
  ];
}

export default function HomeLandingPage() {
  const faqItems = [
    { q: itUi.landing.faq1Q, a: itUi.landing.faq1A },
    { q: itUi.landing.faq2Q, a: itUi.landing.faq2A },
    { q: itUi.landing.faq3Q, a: itUi.landing.faq3A },
    { q: itUi.landing.faq4Q, a: itUi.landing.faq4A },
    { q: itUi.landing.faq5Q, a: itUi.landing.faq5A },
  ];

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
        datePublished: SITE_PUBLISHED_DATE,
        dateModified: SITE_UPDATED_DATE,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        about: {
          '@type': 'Place',
          name: 'Venezia e Laguna di Venezia',
          geo: { '@type': 'GeoCoordinates', latitude: 45.4371, longitude: 12.3326 },
        },
        mainEntity: { '@id': `${SITE_URL}/#app` },
        breadcrumb: { '@id': `${SITE_URL}/#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${SITE_URL}/#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
        ],
      },
      {
        '@type': 'ItemList',
        name: 'Moduli principali di VOD – Venice Open Data',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Mappa interattiva di Venezia', url: `${SITE_URL}/map` },
          { '@type': 'ListItem', position: 2, name: 'Contatore residenti Venezia 1871–2026', url: `${SITE_URL}/residenti` },
          { '@type': 'ListItem', position: 3, name: 'Operatività MOSE in tempo reale e storico chiusure', url: `${SITE_URL}/mose` },
          { '@type': 'ListItem', position: 4, name: 'Marea a Venezia oggi e simulatore acqua alta', url: `${SITE_URL}${GUIDE_PATHS.tide.it}` },
          { '@type': 'ListItem', position: 5, name: 'Vaporetti ACTV in tempo reale', url: `${SITE_URL}${GUIDE_PATHS.vaporetti.it}` },
          { '@type': 'ListItem', position: 6, name: 'Indicatori civici di Venezia', url: `${SITE_URL}/indicators` },
          { '@type': 'ListItem', position: 7, name: 'Metriche urbane, turismo e ambiente', url: `${SITE_URL}/metrics` },
          { '@type': 'ListItem', position: 8, name: 'Domandime – Guida ai 121 servizi pubblici di Venezia', url: `${SITE_URL}/domandime` },
          { '@type': 'ListItem', position: 9, name: 'Contributo di Accesso Venezia 2027 (calendario 72 giornate)', url: `${SITE_URL}/contributo-accesso` },
          { '@type': 'ListItem', position: 10, name: 'Server MCP e API open data di Venezia', url: `${SITE_URL}/mcp` },
        ],
      },
      {
        '@type': 'SiteNavigationElement',
        '@id': `${SITE_URL}/#navigation`,
        name: 'Navigazione principale VOD',
        hasPart: [
          { '@type': 'SiteNavigationElement', name: 'Mappa interattiva', url: `${SITE_URL}/map` },
          { '@type': 'SiteNavigationElement', name: 'Domandime · 121 servizi Venezia', url: `${SITE_URL}/domandime` },
          { '@type': 'SiteNavigationElement', name: 'Contributo di Accesso 2027', url: `${SITE_URL}/contributo-accesso` },
          { '@type': 'SiteNavigationElement', name: 'Residenti 1871–2026', url: `${SITE_URL}/residenti` },
          { '@type': 'SiteNavigationElement', name: 'Operatività MOSE', url: `${SITE_URL}/mose` },
          { '@type': 'SiteNavigationElement', name: 'Marea a Venezia oggi', url: `${SITE_URL}${GUIDE_PATHS.tide.it}` },
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${SITE_URL}/#faq`,
        mainEntity: faqItems.map((item) => ({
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
      <LandingPage
        layerCount={LAYER_CATALOG.length}
        datasetCount={MCP_DATASETS.length}
        residentsSnapshot={buildResidentsSnapshot()}
        externalSources={buildExternalSources()}
        i18n={buildLandingI18n()}
      />
    </>
  );
}
