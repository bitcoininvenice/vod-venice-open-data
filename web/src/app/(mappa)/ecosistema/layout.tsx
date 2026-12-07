import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';
import { VENICE_OPEN_DATA_ECOSYSTEM } from '@/lib/ecosystem';

const TITLE = 'Ecosistema Open Data Venezia: altre app e progetti';
const DESCRIPTION =
  'Elenco di app e progetti indipendenti basati su open data di Venezia: mobilità, percorsi accessibili, bilanci pubblici, investimenti e dati civici.';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/ecosistema',
    title: TITLE,
    description: DESCRIPTION,
  }),
  title: { absolute: `${TITLE} | VOD` },
};

const itemList = {
  '@type': 'ItemList',
  name: 'Progetti e applicazioni open data su Venezia',
  numberOfItems: VENICE_OPEN_DATA_ECOSYSTEM.length,
  itemListElement: VENICE_OPEN_DATA_ECOSYSTEM.map((p, idx) => ({
    '@type': 'ListItem',
    position: idx + 1,
    name: p.name,
    url: p.url,
    description: p.descriptionIt,
  })),
};

const schema = subpageGraphJsonLd({
  path: '/ecosistema',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'Ecosistema Open Data',
  extra: [itemList],
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
