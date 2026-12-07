import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const TITLE = 'Metriche urbane, turismo e ambiente di Venezia';
const DESCRIPTION =
  'Indicatori open data su Venezia: turismo e affitti brevi, qualità dell’aria e laguna ARPAV, rifiuti, opere pubbliche, defibrillatori e censimento ISTAT.';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/metrics',
    title: TITLE,
    description: DESCRIPTION,
  }),
  title: { absolute: `${TITLE} | VOD` },
};

const schema = subpageGraphJsonLd({
  path: '/metrics',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'Metriche',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
