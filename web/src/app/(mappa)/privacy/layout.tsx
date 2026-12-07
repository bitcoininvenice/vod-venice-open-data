import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const DESCRIPTION =
  'Come VOD tratta i dati: nessun cookie e nessun account, statistiche d\'uso aggregate senza cookie (Vercel Web Analytics), preferenze salvate solo nel browser.';

export const metadata: Metadata = pageMetadata({
  path: '/privacy',
  title: 'Privacy',
  description: DESCRIPTION,
});

const schema = subpageGraphJsonLd({
  path: '/privacy',
  name: 'Privacy – VOD – Venice Open Data',
  description: DESCRIPTION,
  breadcrumbName: 'Privacy',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
