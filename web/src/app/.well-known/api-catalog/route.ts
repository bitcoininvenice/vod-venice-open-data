import { SITE_URL } from '@/lib/site';

// RFC 9727 (API Catalog) + RFC 9264 (application/linkset+json)
export const dynamic = 'force-static';

export function GET() {
  const payload = {
    linkset: [
      {
        anchor: `${SITE_URL}/api/mcp`,
        'service-desc': [
          {
            href: `${SITE_URL}/.well-known/mcp/server-card.json`,
            type: 'application/json',
            title: 'VOD MCP Server Card (SEP-2127)',
          },
        ],
        'service-doc': [
          {
            href: `${SITE_URL}/mcp`,
            type: 'text/html',
            title: 'VOD MCP & AI Integration Guide',
          },
          {
            href: `${SITE_URL}/llms.txt`,
            type: 'text/plain',
            title: 'VOD llms.txt Reference',
          },
        ],
        status: [
          {
            href: `${SITE_URL}/api/health`,
            type: 'application/json',
            title: 'VOD Upstream Data Sources Health',
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/datasets`,
        'service-doc': [
          {
            href: `${SITE_URL}/llms.txt`,
            type: 'text/plain',
            title: 'VOD Open Datasets REST API Reference',
          },
          {
            href: `${SITE_URL}/layers`,
            type: 'text/html',
            title: 'VOD Layer & Source Provenance Catalogue',
          },
        ],
        status: [
          {
            href: `${SITE_URL}/api/health`,
            type: 'application/json',
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/come-arrivare`,
        'service-doc': [
          {
            href: `${SITE_URL}/come-arrivare`,
            type: 'text/html',
            title: 'Venice Multimodal Routing API (ACTV, Alilaguna, walking, boat)',
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/partenze`,
        'service-doc': [
          {
            href: `${SITE_URL}/vaporetti-tempo-reale`,
            type: 'text/html',
            title: 'Venice Stop Departures API',
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/acqua-alta`,
        'service-doc': [
          {
            href: `${SITE_URL}/marea-venezia`,
            type: 'text/html',
            title: 'Venice Tide & High-Water Simulation API',
          },
        ],
      },
      {
        anchor: `${SITE_URL}/api/anpr-residenti`,
        'service-doc': [
          {
            href: `${SITE_URL}/residenti`,
            type: 'text/html',
            title: 'Venice Residents Daily ANPR & Official Monthly Balance API',
          },
        ],
      },
    ],
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
