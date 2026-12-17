import { SITE_UPDATED_DATE } from '@/lib/seo';
import { SITE_URL } from '@/lib/site';

// Agentic Resource Discovery (ARD) manifest conforme allo schema ufficiale ards-project/ard-spec
export const dynamic = 'force-static';

const DOMAIN = new URL(SITE_URL).hostname;
const UPDATED_AT = `${SITE_UPDATED_DATE}T00:00:00Z`;

export function GET() {
  const payload = {
    $schema: 'https://raw.githubusercontent.com/ards-project/ard-spec/main/spec/schemas/ard-entry.schema.json',
    version: '1.0',
    entries: [
      {
        identifier: `urn:air:${DOMAIN}:mcp:venice-open-data`,
        displayName: 'VOD – Venice Open Data MCP Server',
        type: 'application/mcp-server-card+json',
        description:
          'Public read-only MCP server for Venice and its lagoon: multimodal routing (ACTV, Alilaguna, trains, walking, boat), live departures, tide and acqua alta simulation, 1871–2026 residents counter, and 42 verified civic datasets.',
        tags: ['venice', 'open-data', 'mcp', 'transit', 'tide', 'demographics'],
        capabilities: [
          'list_datasets',
          'query_dataset',
          'plan_trip',
          'stop_departures',
          'flood_simulation',
          'airport_connections',
          'find_place',
        ],
        representativeQueries: [
          'What is the current tide level in Venice and will MOSE activate?',
          'How do I get from Marco Polo Airport to Piazza San Marco by waterbus?',
          'How many residents live in Venice Historic Centre today according to ANPR and City data?',
          'Which ACTV waterbus lines depart next from Rialto?',
        ],
        version: '2.0.0',
        updatedAt: UPDATED_AT,
        url: `${SITE_URL}/.well-known/mcp/server-card.json`,
        trustManifest: {
          identity: DOMAIN,
          identityType: 'domain',
        },
      },
      {
        identifier: `urn:air:${DOMAIN}:api:rest-catalog`,
        displayName: 'VOD – Venice Open Data REST API Catalog',
        type: 'application/linkset+json',
        description:
          'RFC 9727 API catalog indexing VOD public read-only JSON endpoints for Venice tide, ACTV live vehicles and delays, ANPR residents, air quality, and civic datasets.',
        tags: ['venice', 'api-catalog', 'rest-api', 'open-data', 'rfc9727'],
        capabilities: ['tide', 'transit-realtime', 'residents-anpr', 'datasets', 'routing'],
        representativeQueries: [
          'Which public JSON APIs does Venice Open Data expose?',
          'Where is the live Venice tide API endpoint?',
          'How can I fetch the daily Venice residents JSON feed?',
        ],
        version: '2.0.0',
        updatedAt: UPDATED_AT,
        url: `${SITE_URL}/.well-known/api-catalog`,
        trustManifest: {
          identity: DOMAIN,
          identityType: 'domain',
        },
      },
      {
        identifier: `urn:air:${DOMAIN}:skill:venice-open-data`,
        displayName: 'Venice Open Data Agent Skill',
        type: 'application/json',
        description:
          'Installable agent skill package with SHA-256 verification for querying Venice transit, tide, acqua alta, residents, and open datasets through VOD.',
        tags: ['venice', 'agent-skill', 'mcp', 'open-data'],
        capabilities: ['transit-planning', 'tide-forecast', 'civic-data-query'],
        representativeQueries: [
          'Install a skill to answer questions about Venice waterbuses and tide.',
          'Download the Venice Open Data agent skill package.',
        ],
        version: '2.0.0',
        updatedAt: UPDATED_AT,
        url: `${SITE_URL}/.well-known/agent-skills/index.json`,
        trustManifest: {
          identity: DOMAIN,
          identityType: 'domain',
        },
      },
      {
        identifier: `urn:air:${DOMAIN}:docs:llms-full`,
        displayName: 'VOD – Venice Open Data Full LLM Reference',
        type: 'text/plain',
        description:
          'Complete plain-text reference of VOD modules, 1871–2026 residents figures, tide and MOSE thresholds, ACTV fares, FAQs, and MCP tools for single-request AI ingestion.',
        tags: ['venice', 'llms-txt', 'documentation', 'open-data'],
        capabilities: ['documentation', 'reference'],
        representativeQueries: [
          'Give me a complete overview of Venice Open Data datasets and capabilities.',
          'What are the acqua alta thresholds and MOSE activation level in Venice?',
        ],
        version: '2.0.0',
        updatedAt: UPDATED_AT,
        url: `${SITE_URL}/llms-full.txt`,
        trustManifest: {
          identity: DOMAIN,
          identityType: 'domain',
        },
      },
      {
        identifier: `urn:air:${DOMAIN}:mose-operations`,
        displayName: 'VOD – MOSE Live Operations & Closure History',
        type: 'text/html',
        description:
          'Real-time status of the 4 MOSE floodgate barriers in Venice (Lido Treporti, Lido San Nicolò, Malamocco, Chioggia) from Autorità per la Laguna (MOSEGEST), official closure log since 2020, interactive barrier simulation, operating cost estimates and avoided-damage analysis.',
        tags: ['venice', 'mose', 'tide', 'acqua-alta', 'flood-barriers', 'open-data'],
        capabilities: ['mose-live-status', 'closure-history', 'barrier-simulation', 'cost-analysis'],
        representativeQueries: [
          'Are the MOSE flood barriers raised in Venice right now?',
          'How many times has MOSE closed since 2020?',
          'How much does each MOSE barrier lifting cost and how much flood damage does it prevent?',
        ],
        version: '2.0.0',
        updatedAt: UPDATED_AT,
        url: `${SITE_URL}/mose`,
        trustManifest: {
          identity: DOMAIN,
          identityType: 'domain',
        },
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
