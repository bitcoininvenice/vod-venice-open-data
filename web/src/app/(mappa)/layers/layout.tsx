import type { Metadata } from 'next';
import { SITE_NAME, jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';
import { LAYER_CATALOG } from '@/lib/layerCatalog';

const TITLE = 'Catalogo dei livelli e dei dati aperti';
const DESCRIPTION =
  'Catalogo dei 74 livelli della mappa di Venezia con fonte e licenza: trasporti ACTV, marea, ambiente, servizi e patrimonio da Comune, ARPAV, ISTAT e OSM.';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/layers',
    title: TITLE,
    description: DESCRIPTION,
  }),
  title: { absolute: `${TITLE} | VOD` },
};

/** Catalogo dei dataset in schema.org (DataCatalog / Dataset): leggibile da Google Dataset Search. */
const catalog = {
  '@type': 'DataCatalog',
  '@id': `${SITE_URL}/layers#catalog`,
  name: `${SITE_NAME} – catalogo dei livelli`,
  url: `${SITE_URL}/layers`,
  inLanguage: 'it',
  dataset: LAYER_CATALOG.filter((l) => l.regime !== 'curated').map((l) => ({
    '@type': 'Dataset',
    name: l.nameIt,
    description: l.descriptionIt.slice(0, 320),
    url: `${SITE_URL}/layers#${l.id}`,
    isAccessibleForFree: true,
    creator: { '@type': 'Organization', name: l.institution, url: l.portalUrl },
    spatialCoverage: { '@type': 'Place', name: 'Venezia e laguna di Venezia' },
  })),
};

const schema = subpageGraphJsonLd({
  path: '/layers',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'Catalogo livelli',
  extra: [catalog],
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
