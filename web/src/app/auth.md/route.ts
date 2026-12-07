import { MCP_ENDPOINT, SITE_URL, SOURCE_CODE_URL } from '@/lib/site';

// WorkOS auth.md: guida leggibile da agenti AI su autenticazione e registrazione (accesso aperto senza login)
export const dynamic = 'force-static';

export function GET() {
  const md = `# Authentication & Agent Access — VOD – Venice Open Data

> **No registration, no account, and no API key required.**
> All VOD – Venice Open Data REST APIs and the MCP server are public, read-only, and accessible without authentication.

## Authentication Policy

- **Type:** \`none\` (public read-only open data)
- **Registration required:** \`false\`
- **OAuth / OIDC:** Not used (no user accounts or write endpoints)
- **Rate limit:** 60 requests/minute per IP on \`/api/mcp\`
- **Attribution:** Cite the official institutional source and open licence returned with each dataset (IODL 2.0, CC BY 4.0, CC0 1.0, ODbL 1.0)

## Quick Start for AI Agents

### 1. Connect to the MCP Server (Streamable HTTP)

Endpoint: \`${MCP_ENDPOINT}\`

\`\`\`bash
curl -X POST ${MCP_ENDPOINT} \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/list",
    "params": {}
  }'
\`\`\`

### 2. Query Public REST Endpoints Directly

Live Venice tide (CPSM Punta della Salute):

\`\`\`bash
curl -s ${SITE_URL}/api/tide
\`\`\`

Daily Historic Centre residents estimate (ANPR + City of Venice monthly \`.ods\`):

\`\`\`bash
curl -s ${SITE_URL}/api/anpr-residenti
\`\`\`

Full dataset catalogue:

\`\`\`bash
curl -s ${SITE_URL}/api/datasets
\`\`\`

## Discovery Metadata

- MCP Server Card: ${SITE_URL}/.well-known/mcp/server-card.json
- ARD Manifest: ${SITE_URL}/.well-known/ard.json
- API Catalog (RFC 9727): ${SITE_URL}/.well-known/api-catalog
- Agent Skills Index: ${SITE_URL}/.well-known/agent-skills/index.json
- LLM Index: ${SITE_URL}/llms.txt
- Full LLM Reference: ${SITE_URL}/llms-full.txt
- Source Code & Issues: ${SOURCE_CODE_URL}
`;

  return new Response(md, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
