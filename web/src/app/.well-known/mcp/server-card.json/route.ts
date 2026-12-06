import { MCP_DATASETS } from '@/lib/mcp/catalog';
import { MCP_ENDPOINT, SITE_URL } from '@/lib/site';

// MCP Server Card (SEP-2127) per discovery automatica del server MCP pubblico di VOD
export const dynamic = 'force-static';

export function GET() {
  const payload = {
    $schema: 'https://static.modelcontextprotocol.io/schemas/mcp-server-card/v1.json',
    version: '1.0',
    protocolVersion: '2025-06-18',
    serverInfo: {
      name: 'vod-venice-open-data',
      title: 'VOD – Venice Open Data',
      version: '1.0.0',
      description:
        'Read-only public open-data MCP server for Venice and its lagoon: multimodal routing (ACTV, Alilaguna, trains, buses, walking, private boat), live stop departures, tide and acqua alta simulation, 1871–2026 residents history + ANPR daily updates, and verified civic datasets.',
    },
    homepage: SITE_URL,
    documentationUrl: `${SITE_URL}/mcp`,
    transport: {
      type: 'streamable-http',
      endpoint: MCP_ENDPOINT,
    },
    authentication: {
      required: false,
      type: 'none',
    },
    capabilities: {
      tools: { listChanged: false },
      resources: { subscribe: false, listChanged: false },
      prompts: false,
    },
    tools: [
      {
        name: 'list_datasets',
        title: 'Elenca i dataset di VOD',
        description: `Catalogo completo dei ${MCP_DATASETS.length} dataset pubblici su Venezia e la laguna con fonte, natura del dato e licenza.`,
      },
      {
        name: 'query_dataset',
        title: 'Interroga un dataset di VOD',
        description: 'Filtra e legge un dataset per testo, prossimita geografica (lat/lon/raggio) e paginazione.',
      },
      {
        name: 'plan_trip',
        title: 'Come arrivare da A a B',
        description: 'Calcola percorsi multimodali a Venezia e laguna (ACTV, Alilaguna, treni RFI, bus, a piedi anche con acqua alta, o barca privata).',
      },
      {
        name: 'stop_departures',
        title: 'Prossime partenze da una fermata',
        description: 'Orario ufficiale delle prossime partenze da qualsiasi pontile o fermata ACTV e Alilaguna.',
      },
      {
        name: 'flood_simulation',
        title: 'Simulatore di acqua alta',
        description: 'Percentuale di centro storico allagata, toni sirena, soglia MOSE, passerelle e percorso pedonale asciutto per un livello di marea.',
      },
      {
        name: 'airport_connections',
        title: "Collegamenti dell'aeroporto Marco Polo",
        description: 'Partenze e arrivi dei prossimi 90 minuti all’aeroporto VCE (ACTV, Alilaguna, ATVO, Dolomiti Bus, FlixBus).',
      },
      {
        name: 'find_place',
        title: 'Trova un luogo',
        description: 'Risolve fermate, indirizzi, numeri civici veneziani per sestiere e luoghi principali con coordinate WGS84.',
      },
    ],
    resources: [
      { uri: 'vod://datasets', name: 'VOD Datasets Catalog', mimeType: 'application/json' },
      { uri: 'vod://related-mcp-services', name: 'Related Civic MCP Services', mimeType: 'application/json' },
    ],
    rateLimits: {
      requestsPerMinute: 60,
    },
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
