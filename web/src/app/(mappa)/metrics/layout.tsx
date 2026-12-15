import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const TITLE = 'Metriche live, sensori e previsioni 72h di Venezia';
const DESCRIPTION =
  'Telemetria live della piattaforma Venice Open Data: previsione marea 72h e passerelle, stress termico, flussi canali e stato dei feed aperti in tempo reale.';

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
