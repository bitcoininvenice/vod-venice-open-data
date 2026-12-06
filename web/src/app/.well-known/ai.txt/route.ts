import { MCP_ENDPOINT, SITE_URL } from '@/lib/site';

// .well-known/ai.txt: politica aperta di accesso AI e puntatori di discovery
export const dynamic = 'force-static';

export function GET() {
  const body = [
    '# VOD – Venice Open Data (.well-known/ai.txt)',
    '# Progetto civico indipendente di dati aperti su Venezia e la sua laguna.',
    '',
    'User-Agent: *',
    'Allow: /',
    'AI-Training: allow',
    'AI-Input: allow',
    'AI-Search: allow',
    '',
    `LLMs-Txt: ${SITE_URL}/llms.txt`,
    `LLMs-Full-Txt: ${SITE_URL}/llms-full.txt`,
    `MCP-Endpoint: ${MCP_ENDPOINT}`,
    `MCP-Server-Card: ${SITE_URL}/.well-known/mcp/server-card.json`,
    `API-Catalog: ${SITE_URL}/.well-known/api-catalog`,
    `Agent-Skills: ${SITE_URL}/.well-known/agent-skills/index.json`,
    `ARD: ${SITE_URL}/.well-known/ard.json`,
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
