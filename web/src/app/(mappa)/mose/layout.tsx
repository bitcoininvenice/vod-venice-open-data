import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const TITLE = 'Stato MOSE in tempo reale, sollevamenti e marea a Venezia';
const DESCRIPTION =
  'Cruscotto operativo del MOSE di Venezia: stato reale delle 4 barriere (Autorità per la Laguna), prossima chiusura, storico dei sollevamenti dal 2020 e previsione marea CPSM.';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/mose',
    title: TITLE,
    description: DESCRIPTION,
  }),
  title: { absolute: `${TITLE} | VOD` },
};

const schema = subpageGraphJsonLd({
  path: '/mose',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'MOSE',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
