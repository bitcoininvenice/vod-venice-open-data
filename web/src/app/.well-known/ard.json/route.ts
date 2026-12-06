import { MCP_ENDPOINT, SITE_URL } from '@/lib/site';

// Agentic Resource Discovery (ARD) manifest: unifica MCP, API Catalog, Agent Skills e llms.txt
export const dynamic = 'force-static';

export function GET() {
  const payload = {
    version: '1.0',
    name: 'VOD – Venice Open Data',
    description:
      'Independent open-data platform for Venice and the Venetian Lagoon: live waterbuses, tide and high-water simulation, 1871–2026 residents counter, civic datasets, and public read-only MCP server.',
    homepage: SITE_URL,
    authentication: {
      required: false,
      type: 'none',
    },
    resources: [
      {
        type: 'mcp',
        name: 'vod-venice-open-data',
        url: MCP_ENDPOINT,
        transport: 'streamable-http',
        card: `${SITE_URL}/.well-known/mcp/server-card.json`,
        documentation: `${SITE_URL}/mcp`,
      },
      {
        type: 'api-catalog',
        name: 'VOD REST API Catalog',
        url: `${SITE_URL}/.well-known/api-catalog`,
        mediaType: 'application/linkset+json',
      },
      {
        type: 'agent-skills',
        name: 'VOD Agent Skills Index',
        url: `${SITE_URL}/.well-known/agent-skills/index.json`,
        mediaType: 'application/json',
      },
      {
        type: 'llms-txt',
        name: 'VOD llms.txt',
        url: `${SITE_URL}/llms.txt`,
        mediaType: 'text/plain',
      },
      {
        type: 'markdown',
        name: 'VOD Markdown Homepage',
        url: `${SITE_URL}/md`,
        mediaType: 'text/markdown',
      },
    ],
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
