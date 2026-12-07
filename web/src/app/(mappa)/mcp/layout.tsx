import type { Metadata } from 'next';
import { jsonLd, pageMetadata, subpageGraphJsonLd } from '@/lib/seo';

const TITLE = 'Collega la tua AI ai dati di Venezia (MCP)';
const DESCRIPTION =
  'Server MCP gratuito e in sola lettura: collega Claude, ChatGPT o un altro assistente ai dataset di VOD su Venezia, con fonte e licenza di ogni dato.';

export const metadata: Metadata = {
  ...pageMetadata({
    path: '/mcp',
    title: TITLE,
    description: DESCRIPTION,
  }),
  title: { absolute: `${TITLE} | VOD` },
};

const schema = subpageGraphJsonLd({
  path: '/mcp',
  name: TITLE,
  description: DESCRIPTION,
  breadcrumbName: 'Server MCP',
});

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(schema)} />
      {children}
    </>
  );
}
