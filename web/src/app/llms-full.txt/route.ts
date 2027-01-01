import { MCP_DATASETS, MCP_RELATED_SERVICES } from '@/lib/mcp/catalog';
import { LAYER_CATALOG } from '@/lib/layerCatalog';
import { GUIDE_PATHS } from '@/lib/guides/paths';
import { ACTV_FARES } from '@/lib/fares';
import { getFloodedGroundPercentage } from '@/lib/flood';
import { LATEST_MONTHLY_OFFICIAL, RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { MCP_ENDPOINT, SITE_URL, SOURCE_CODE_URL } from '@/lib/site';
import { faqItems } from '@/lib/guides/content';

// Versione estesa di llms.txt: tutto il contesto chiave di VOD in una singola richiesta testuale
export const dynamic = 'force-static';

export function GET() {
  const latest = RESIDENTS_HISTORY.latest;
  const peak = RESIDENTS_HISTORY.peak;
  const monthly = LATEST_MONTHLY_OFFICIAL;
  const officialCs = (monthly?.historicCentre ?? latest.historicCentre).toLocaleString('it-IT');
  const officialEst = (monthly?.estuary ?? latest.estuary).toLocaleString('it-IT');
  const officialMainland = (monthly?.mainland ?? latest.mainland).toLocaleString('it-IT');
  const officialCity = (monthly?.municipality ?? latest.municipality).toLocaleString('it-IT');
  const officialDate = monthly?.endDate ?? RESIDENTS_HISTORY.referenceDate;

  const faqs = faqItems('it');

  const lines: string[] = [
    '# VOD – Venice Open Data (Full Reference / llms-full.txt)',
    '',
    `> Sito ufficiale: ${SITE_URL}`,
    `> Codice sorgente: ${SOURCE_CODE_URL}`,
    `> Server MCP pubblico (Streamable HTTP, sola lettura, nessuna chiave API): ${MCP_ENDPOINT}`,
    '',
    '## Panoramica del progetto',
    '',
    `VOD – Venice Open Data è una piattaforma civica indipendente, gratuita e open source dedicata ai dati aperti di Venezia e della sua laguna. Riunisce ${LAYER_CATALOG.length} livelli cartografici interattivi, ${MCP_DATASETS.length} dataset interrogabili via API REST e server MCP, il contatore digitale dei residenti (1871–2026), il monitoraggio in tempo reale di marea e acqua alta e guide bilingui (IT/EN). Ogni dato dichiara sempre ente fonte, licenza e natura (misura live, previsione, orario ufficiale, dato anagrafico o stima).`,
    '',
    '## Pagine principali',
    '',
    `- Home: ${SITE_URL}/`,
    `- Mappa interattiva (${LAYER_CATALOG.length} livelli): ${SITE_URL}/map`,
    `- Contatore residenti 1871–2026 e flussi demografici: ${SITE_URL}/residenti`,
    `- Widget ed Embed Residenti (iframe, PNG live, iPhone Scriptable, Android): ${SITE_URL}/residenti/widget`,
    `- Operatività MOSE in tempo reale, storico chiusure dal 2020, costi e danni evitati: ${SITE_URL}/mose`,
    `- Domandime – Guida rapida ai 121 servizi pubblici di Venezia (DiMe, Veritas, AVM, ANPR, ULSS 3): ${SITE_URL}/domandime`,
    `- Contributo di Accesso Venezia 2027 (calendario 72 giornate, verifica data, esenzioni): ${SITE_URL}/contributo-accesso`,
    `- Indicatori civici (demografia, turismo, affitti brevi, MOSE): ${SITE_URL}/indicators`,
    `- Marea a Venezia oggi e soglie acqua alta: ${SITE_URL}${GUIDE_PATHS.tide.it} (EN: ${SITE_URL}${GUIDE_PATHS.tide.en})`,
    `- Vaporetti ACTV in tempo reale: ${SITE_URL}${GUIDE_PATHS.vaporetti.it} (EN: ${SITE_URL}${GUIDE_PATHS.vaporetti.en})`,
    `- Guide pratiche: ${SITE_URL}${GUIDE_PATHS.hub.it} (EN: ${SITE_URL}${GUIDE_PATHS.hub.en})`,
    `- Come arrivare ai luoghi principali: ${SITE_URL}${GUIDE_PATHS.gettingTo.it} (EN: ${SITE_URL}${GUIDE_PATHS.gettingTo.en})`,
    `- Metriche urbane, turismo e ambiente: ${SITE_URL}/metrics`,
    `- Catalogo livelli e data lineage: ${SITE_URL}/layers`,
    `- Stato in tempo reale delle fonti: ${SITE_URL}/sources`,
    `- Tutte le funzionalità: ${SITE_URL}/features`,
    `- Guida integrazione AI / MCP: ${SITE_URL}/mcp`,
    `- Privacy e trasparenza: ${SITE_URL}/privacy`,
    '',
    '## Residenti a Venezia (1871–2026)',
    '',
    `- Ultimo bilancio mensile ufficiale del Comune di Venezia (al ${officialDate}):`,
    `  - Centro Storico: ${officialCs} abitanti`,
    `  - Estuario (Lido, Murano, Burano, Pellestrina, isole): ${officialEst} abitanti`,
    `  - Terraferma (Mestre, Marghera, Favaro, Chirignago, Zelarino): ${officialMainland} abitanti`,
    `  - Totale Comune di Venezia: ${officialCity} abitanti`,
    `- Picco storico del Centro Storico: ${peak.historicCentre.toLocaleString('it-IT')} abitanti nel ${peak.year} (${Math.round(peak.deltaFromPeakPct)}% oggi).`,
    `- Aggiornamento giornaliero: VOD incrocia il dato giornaliero ANPR (Ministero dell'Interno, CC0 1.0) con l'ultimo bilancio mensile ufficiale del Comune di Venezia per fornire una stima giornaliera del Centro Storico con margine d'incertezza esplicito (±70).`,
    `- Endpoint JSON live: ${SITE_URL}/api/anpr-residenti`,
    '',
    '## Marea, acqua alta e MOSE',
    '',
    '- Stazione di riferimento: Punta della Salute (Comune di Venezia – CPSM, dati.venezia.it).',
    `- Soglia indicativa di sollevamento paratoie MOSE: previsione >= +110 cm (${getFloodedGroundPercentage(110).toFixed(1)}% di suolo pubblico allagato senza MOSE).`,
    `- A +100 cm: ${getFloodedGroundPercentage(100).toFixed(1)}% allagato; a +120 cm: ${getFloodedGroundPercentage(120).toFixed(1)}%; a +140 cm: ${getFloodedGroundPercentage(140).toFixed(1)}%.`,
    `- Cruscotto live MOSE (stato delle 4 schiere di paratoie, registro ufficiale chiusure dal 2020, costi e simulazione): ${SITE_URL}/mose`,
    `- Simulatore interattivo con percorsi pedonali asciutti e passerelle: ${SITE_URL}/map?open=tide`,
    `- API REST: ${SITE_URL}/api/acqua-alta?marea=110&luogo=San%20Marco`,
    '',
    '## Trasporti pubblici e tariffe di riferimento',
    '',
    `- Biglietto ordinario ACTV rete unica (75 minuti: vaporetto, bus, tram, People Mover): ${ACTV_FARES.reteUnica.toFixed(2)} EUR.`,
    `- Planner multimodale (ACTV, Alilaguna, treni RFI Santa Lucia–Mestre, ATVO, Dolomiti Bus, FlixBus, a piedi, barca privata): ${SITE_URL}/map?open=planner`,
    `- API REST percorsi: ${SITE_URL}/api/come-arrivare?da=Ferrovia&a=San%20Marco`,
    `- API REST partenze fermata: ${SITE_URL}/api/partenze?fermata=Rialto`,
    '',
    '## Contributo di Accesso a Venezia 2027 e servizi Domandime',
    '',
    `- Calendario ufficiale 2027 (Comune di Venezia, cda.ve.it): 72 giornate tra il 26 marzo e il 15 agosto 2027, fascia oraria 08:30–16:30 (Marzo 4, Aprile 17, Maggio 15, Giugno 15, Luglio 14, Agosto 7).`,
    `- Verifica interattiva data, festività ed esenzioni: ${SITE_URL}/contributo-accesso`,
    `- Domandime (guida ai 121 servizi pubblici di Venezia in linguaggio semplice: DiMe, Veritas, AVM/ACTV, ANPR, Questura, ULSS 3): ${SITE_URL}/domandime`,
    '',
    '## Server MCP e discovery per agenti AI',
    '',
    `- Endpoint MCP (Streamable HTTP, auth none): ${MCP_ENDPOINT}`,
    `- MCP Server Card (SEP-2127): ${SITE_URL}/.well-known/mcp/server-card.json`,
    `- API Catalog (RFC 9727): ${SITE_URL}/.well-known/api-catalog`,
    `- Agent Skills Index: ${SITE_URL}/.well-known/agent-skills/index.json`,
    `- ARD Manifest: ${SITE_URL}/.well-known/ard.json`,
    `- Agent Skill ZIP: ${SITE_URL}/downloads/venice-open-data-skill.zip`,
    '- Tool MCP disponibili: list_datasets, query_dataset, plan_trip, stop_departures, flood_simulation, airport_connections, find_place.',
    '',
    '## Domande frequenti (FAQ)',
    '',
    ...faqs.flatMap((f) => [`### ${f.q}`, f.a, '']),
    `## Catalogo completo dei ${MCP_DATASETS.length} dataset`,
    '',
    ...MCP_DATASETS.map(
      (d) => `- ${d.id}: ${d.title} [${d.kind}] – ${d.source} (${d.license}) · REST: ${SITE_URL}/api/datasets/${d.id}`,
    ),
    '',
    '## Servizi MCP correlati (esterni)',
    '',
    ...MCP_RELATED_SERVICES.map((s) => `- ${s.name}: ${s.endpoint} – ${s.scope}`),
    '',
  ];

  return new Response(lines.join('\n'), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
