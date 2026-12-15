import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const TITLE = 'Indicatori civici di Venezia: società, turismo, mobilità e servizi';
const DESCRIPTION =
  'Indicatori open data su Venezia: residenti e censimento ISTAT, posti letto turistici per residente, affitti brevi, emissioni mobilità, opere BDAP, rifiuti e accessibilità.';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/indicators',
    title: TITLE,
    description: DESCRIPTION,
  }),
  title: { absolute: `${TITLE} | VOD` },
};

const schema = subpageGraphJsonLd({
  path: '/indicators',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'Indicatori',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
