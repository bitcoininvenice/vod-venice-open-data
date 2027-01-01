import { MCP_DATASETS, MCP_RELATED_SERVICES } from '@/lib/mcp/catalog';
import { MCP_ENDPOINT, SITE_URL } from '@/lib/site';

// Descrizione del sito per gli assistenti AI (https://llmstxt.org), generata dal catalogo MCP: sempre allineata
export const dynamic = 'force-static';

const SITE = SITE_URL;

export function GET() {
  const lines = [
    '# VOD – Venice Open Data',
    '',
    '> Mappa e dati pubblici su Venezia e la laguna (marea, meteo, aria, pollini, laguna, trasporti, servizi, patrimonio) con fonte, licenza e natura del dato sempre dichiarate: misura in tempo reale, previsione di modello, simulazione da orario, dataset ufficiale, OpenStreetMap o elenco curato da verificare.',
    '',
    '## Pagine',
    '',
    `- [Home](${SITE}/): panoramica della piattaforma VOD – Venice Open Data.`,
    `- [Mappa interattiva](${SITE}/map): tutti i layer su una mappa interattiva.`,
    `- [Residenti 1871–2026](${SITE}/residenti): contatore residenti, serie storica, ANPR giornaliero e flussi demografici.`,
    `- [Widget ed Embed Residenti](${SITE}/residenti/widget): guida e generatore per incorporare il contatore su siti, giornali (/embed/residenti, /api/widget/residenti), iPhone (Scriptable) e Android.`,
    `- [Operatività MOSE in tempo reale](${SITE}/mose): stato live delle 4 barriere mobili (Lido Treporti, Lido San Nicolò, Malamocco, Chioggia), registro ufficiale delle chiusure dal 2020, simulazione interattiva, stima dei costi operativi e bilancio danni evitati.`,
    `- [Domandime – Guida ai servizi di Venezia](${SITE}/domandime): indice ricercabile in italiano semplice di tutti i 121 servizi pubblici di Venezia (sportelli DiMe del Comune, Veritas rifiuti e Dove lo butto, AVM/ACTV, ANPR, Questura, ULSS 3).`,
    `- [Contributo di Accesso Venezia 2027](${SITE}/contributo-accesso): verifica data interattiva e calendario completo delle 72 giornate ufficiali 2027 (26 marzo – 15 agosto, 08:30–16:30), festività, esenzioni e serie 2024–2027.`,
    `- [Indicatori civici](${SITE}/indicators): demografia, turismo, affitti brevi, stato MOSE e patrimonio urbano.`,
    `- [Funzionalità](${SITE}/features): tutti gli strumenti di VOD (planner con tutti i mezzi, simulatore di acqua alta, ricerca dei civici…) con un link per provarli.`,
    `- [Elenco dei layer](${SITE}/layers): provenienza e aggiornamento di ogni layer.`,
    `- [Metriche](${SITE}/metrics): indicatori calcolati, con la base di calcolo dichiarata.`,
    `- [Stato delle fonti](${SITE}/sources): disponibilità e freschezza di ogni fonte.`,
    `- [Collega la tua AI](${SITE}/mcp): istruzioni per usare VOD da Claude, ChatGPT, Cursor.`,
    `- [Guide](${SITE}/guide) ([English](${SITE}/en/guides)): marea a Venezia oggi, vaporetti in tempo reale, come arrivare ai luoghi principali (percorsi calcolati dall'orario), FAQ e glossario.`,
    `- [Marea a Venezia oggi](${SITE}/marea-venezia): livello a Punta della Salute, previsione, soglie dell'acqua alta.`,
    '',
    '## Accesso per AI (MCP)',
    '',
    `Server MCP in sola lettura, Streamable HTTP, senza account: ${MCP_ENDPOINT}`,
    'Strumenti sui dati: list_datasets (catalogo) e query_dataset (filtri text, near, limit, offset).',
    'Strumenti di calcolo: plan_trip (come arrivare da A a B con tutti i mezzi ACTV e Alilaguna, a piedi o con la barca privata), stop_departures (prossime partenze da una fermata), flood_simulation (acqua alta a un livello, un luogo, percorso asciutto), airport_connections, find_place. Ogni risposta contiene sources e vodUrl da citare.',
    `API REST dei calcoli: ${SITE}/api/come-arrivare?da=&a=&ora=, ${SITE}/api/partenze?fermata=, ${SITE}/api/acqua-alta?marea=&luogo=, ${SITE}/api/luoghi?q=, ${SITE}/api/aeroporto`,
    `API REST equivalente per script e scaricamenti: ${SITE}/api/datasets e ${SITE}/api/datasets/<id>?text=&lat=&lon=&radius=&limit=&offset=`,
    `Skill per Claude (istruzioni + script CLI): ${SITE}/downloads/venice-open-data-skill.zip`,
    `Stato delle fonti: ${SITE}/api/health`,
    'Buone pratiche: User-Agent riconoscibile, al massimo 60 richieste MCP al minuto, rispettare Retry-After dopo un 429.',
    '',
    '## Servizi MCP correlati (non interrogati da VOD)',
    '',
    ...MCP_RELATED_SERVICES.map((s) => `- ${s.name}: ${s.endpoint} – ${s.scope}`),
    '',
    '## Dataset',
    '',
    ...MCP_DATASETS.map((d) => `- ${d.id}: ${d.title} [${d.kind}] – ${d.source}, licenza ${d.license}`),
    '',
  ];
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
}
