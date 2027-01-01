import { MCP_DATASETS } from '@/lib/mcp/catalog';
import { LAYER_CATALOG } from '@/lib/layerCatalog';
import { GUIDE_PATHS } from '@/lib/guides/paths';
import { LATEST_MONTHLY_OFFICIAL, RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { MCP_ENDPOINT, SITE_URL, SOURCE_CODE_URL } from '@/lib/site';

// Rappresentazione Markdown della home per Content Negotiation (Accept: text/markdown)
export const dynamic = 'force-static';

export function GET() {
  const latestMonthly = LATEST_MONTHLY_OFFICIAL;
  const officialCs = (latestMonthly?.historicCentre ?? RESIDENTS_HISTORY.latest.historicCentre).toLocaleString('it-IT');
  const officialPeriod = latestMonthly
    ? `${String(latestMonthly.month).padStart(2, '0')}/${latestMonthly.year}`
    : String(RESIDENTS_HISTORY.latest.year);

  const markdown = [
    '# VOD – Venice Open Data',
    '',
    '> Piattaforma civica indipendente di dati aperti su Venezia e la sua laguna: mappa interattiva, vaporetti ACTV in tempo reale, marea e simulatore acqua alta MOSE, contatore residenti 1871–2026, guide e server MCP pubblico per agenti AI. Gratuito, open source, con fonte e licenza su ogni dato.',
    '',
    '## Moduli principali',
    '',
    `- **Mappa interattiva (${LAYER_CATALOG.length} livelli)**: ${SITE_URL}/map`,
    `- **Contatore residenti 1871–2026** (ultimo bilancio ufficiale Centro Storico ${officialPeriod}: ${officialCs} abitanti): ${SITE_URL}/residenti`,
    `- **Widget ed Embed Residenti** (iframe, PNG live, iOS Scriptable, Android): ${SITE_URL}/residenti/widget`,
    `- **Operatività MOSE in tempo reale** (stato live delle 4 barriere mobili, registro chiusure dal 2020, costi e simulazione): ${SITE_URL}/mose`,
    `- **Domandime – Guida ai 121 servizi di Venezia** (DiMe, Veritas, AVM/ACTV, ANPR, Questura, ULSS 3 con ricerca in linguaggio semplice): ${SITE_URL}/domandime`,
    `- **Contributo di Accesso Venezia 2027** (verifica data interattiva e calendario ufficiale 72 giornate 08:30–16:30): ${SITE_URL}/contributo-accesso`,
    `- **Indicatori civici** (demografia, affitti brevi, MOSE, ambiente): ${SITE_URL}/indicators`,
    `- **Marea a Venezia oggi e simulatore acqua alta**: ${SITE_URL}${GUIDE_PATHS.tide.it}`,
    `- **Vaporetti ACTV in tempo reale**: ${SITE_URL}${GUIDE_PATHS.vaporetti.it}`,
    `- **Come arrivare ai luoghi principali**: ${SITE_URL}${GUIDE_PATHS.gettingTo.it}`,
    `- **Metriche urbane, turismo e ambiente**: ${SITE_URL}/metrics`,
    `- **Catalogo dei ${LAYER_CATALOG.length} livelli e provenienza**: ${SITE_URL}/layers`,
    `- **Stato delle fonti live**: ${SITE_URL}/sources`,
    `- **Tutte le funzionalità**: ${SITE_URL}/features`,
    '',
    '## Accesso per agenti AI e sviluppatori',
    '',
    `- **Server MCP (Streamable HTTP, sola lettura, nessuna autenticazione)**: \`${MCP_ENDPOINT}\``,
    `- **MCP Server Card (SEP-2127)**: ${SITE_URL}/.well-known/mcp/server-card.json`,
    `- **API Catalog (RFC 9727)**: ${SITE_URL}/.well-known/api-catalog`,
    `- **Agent Skills Index**: ${SITE_URL}/.well-known/agent-skills/index.json`,
    `- **Agentic Resource Discovery (ARD)**: ${SITE_URL}/.well-known/ard.json`,
    `- **Catalogo completo (${MCP_DATASETS.length} dataset) per LLM**: ${SITE_URL}/llms.txt`,
    `- **API REST**: \`${SITE_URL}/api/datasets\`, \`${SITE_URL}/api/come-arrivare\`, \`${SITE_URL}/api/partenze\`, \`${SITE_URL}/api/acqua-alta\`, \`${SITE_URL}/api/anpr-residenti\``,
    `- **Codice sorgente**: ${SOURCE_CODE_URL}`,
    '',
  ].join('\n');

  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      Vary: 'Accept',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
