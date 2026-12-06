import {
  ANPR_FALLBACK_PAYLOAD,
  buildAnprPayload,
  parseAnprVeniceCsv,
  type AnprResidentsPayload,
} from '@/lib/anprResidents';

const ANPR_RAW_CSV_URL =
  'https://raw.githubusercontent.com/italia/anpr-opendata/main/data/popolazione_residente_export.csv';
const ANPR_API_CSV_URL =
  'https://api.github.com/repos/italia/anpr-opendata/contents/data/popolazione_residente_export.csv';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 ora (ANPR si aggiorna ogni mattina verso le 10:15)

let cached: { payload: AnprResidentsPayload; fetchedAt: number } | null = null;
let inflight: Promise<AnprResidentsPayload> | null = null;

async function fetchCsvText(url: string, accept?: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'VOD-VeniceOpenData/1.0 (+https://venice-open-data.vercel.app)',
    };
    if (accept) headers.Accept = accept;
    const res = await fetch(url, {
      headers,
      signal: ctrl.signal,
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.includes('COD_ISTAT_COMUNE') ? text : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function loadFresh(): Promise<AnprResidentsPayload> {
  const csv =
    (await fetchCsvText(ANPR_RAW_CSV_URL)) ??
    (await fetchCsvText(ANPR_API_CSV_URL, 'application/vnd.github.raw+json'));

  if (csv) {
    const parsed = parseAnprVeniceCsv(csv);
    if (parsed) {
      const payload = buildAnprPayload({
        date: parsed.date,
        veniceResidents: parsed.veniceResidents,
        metropolitanMunicipalities: parsed.metropolitanMunicipalities,
        live: true,
        retrievedAt: new Date().toISOString(),
      });
      cached = { payload, fetchedAt: Date.now() };
      return payload;
    }
  }

  return cached?.payload ?? ANPR_FALLBACK_PAYLOAD;
}

/**
 * Restituisce i dati giornalieri ANPR per il Comune di Venezia (e Città Metropolitana),
 * aggiornati automaticamente dal repository italia/anpr-opendata con cache oraria e fallback sicuro.
 */
export async function getAnprResidents(): Promise<AnprResidentsPayload> {
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.payload;
  }
  inflight ??= loadFresh().finally(() => {
    inflight = null;
  });
  return inflight;
}
