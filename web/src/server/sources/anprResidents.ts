import { inflateRawSync } from 'node:zlib';
import {
  ANPR_FALLBACK_PAYLOAD,
  buildAnprPayload,
  parseAnprVeniceCsv,
  type AnprResidentsPayload,
} from '@/lib/anprResidents';
import {
  RESIDENTS_HISTORY,
  type ResidentsMonthlyRecord,
} from '@/lib/residentsHistory';

const ANPR_RAW_CSV_URL =
  'https://raw.githubusercontent.com/italia/anpr-opendata/main/data/popolazione_residente_export.csv';
const ANPR_API_CSV_URL =
  'https://api.github.com/repos/italia/anpr-opendata/contents/data/popolazione_residente_export.csv';

const CACHE_TTL_MS = 60 * 60 * 1000; // 1 ora (ANPR si aggiorna ogni mattina verso le 10:15)
const MONTHLY_TTL_MS = 6 * 60 * 60 * 1000; // 6 ore quando la verifica mensile riesce
const MONTHLY_RETRY_TTL_MS = 10 * 60 * 1000; // 10 min se /it/content/mensili non risponde o e bloccata

const MONTH_NAMES_UPPER = [
  '',
  'GENNAIO',
  'FEBBRAIO',
  'MARZO',
  'APRILE',
  'MAGGIO',
  'GIUGNO',
  'LUGLIO',
  'AGOSTO',
  'SETTEMBRE',
  'OTTOBRE',
  'NOVEMBRE',
  'DICEMBRE',
];

const ITALIAN_MONTHS: Record<string, number> = {
  gennaio: 1,
  febbraio: 2,
  marzo: 3,
  aprile: 4,
  maggio: 5,
  giugno: 6,
  luglio: 7,
  agosto: 8,
  settembre: 9,
  ottobre: 10,
  novembre: 11,
  dicembre: 12,
};

let cached: { payload: AnprResidentsPayload; fetchedAt: number } | null = null;
let inflight: Promise<AnprResidentsPayload> | null = null;

let monthlyCache: {
  records: ResidentsMonthlyRecord[];
  live: boolean;
  fetchedAt: number;
} | null = null;

async function fetchTextWithTimeout(url: string, accept?: string): Promise<string | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const headers: Record<string, string> = {
      'User-Agent': 'VOD-VeniceOpenData/2.0 (+https://venice-open-data.vercel.app)',
      Accept: accept ?? 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
    };
    const res = await fetch(url, {
      headers,
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBufferWithTimeout(url: string): Promise<Buffer | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'VOD-VeniceOpenData/2.0 (+https://venice-open-data.vercel.app)',
        Accept: 'application/vnd.oasis.opendocument.spreadsheet,application/octet-stream,*/*;q=0.8',
        'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8',
      },
      signal: ctrl.signal,
      cache: 'no-store',
    });
    if (!res.ok) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Estrae content.xml da un archivio ZIP (.ods) usando solo node:zlib (zero dipendenze esterne). */
export function extractOdsContentXml(zipBuf: Buffer): string | null {
  // Cerca End of Central Directory (0x06054b50) negli ultimi 65 KB
  const minPos = Math.max(0, zipBuf.length - 65557);
  let eocd = -1;
  for (let i = zipBuf.length - 22; i >= minPos; i--) {
    if (zipBuf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;

  const cdOffset = zipBuf.readUInt32LE(eocd + 16);
  const cdCount = zipBuf.readUInt16LE(eocd + 10);
  let pos = cdOffset;

  for (let i = 0; i < cdCount && pos + 46 <= zipBuf.length; i++) {
    if (zipBuf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = zipBuf.readUInt16LE(pos + 10);
    const compSize = zipBuf.readUInt32LE(pos + 20);
    const nameLen = zipBuf.readUInt16LE(pos + 28);
    const extraLen = zipBuf.readUInt16LE(pos + 30);
    const commentLen = zipBuf.readUInt16LE(pos + 32);
    const localHeaderOffset = zipBuf.readUInt32LE(pos + 42);
    const name = zipBuf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    if (name !== 'content.xml') continue;
    if (localHeaderOffset + 30 > zipBuf.length) return null;
    if (zipBuf.readUInt32LE(localHeaderOffset) !== 0x04034b50) return null;

    const lNameLen = zipBuf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = zipBuf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compressed = zipBuf.subarray(dataStart, dataStart + compSize);

    if (method === 0) return compressed.toString('utf8');
    if (method === 8) return inflateRawSync(compressed).toString('utf8');
    return null;
  }
  return null;
}

function decodeXmlEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function parseIntCell(raw: string | undefined): number | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? Math.round(n) : null;
}

/** Estrae i valori del bilancio mensile (Centro Storico, Estuario, Terraferma, Comune e flussi) da content.xml. */
export function parseMonthlyOdsXml(
  xml: string,
  year: number,
  month: number,
  fileUrl: string,
): ResidentsMonthlyRecord | null {
  const tableMatch = xml.match(/<table:table\b[^>]*>([\s\S]*?)<\/table:table>/);
  if (!tableMatch) return null;

  const rowRegex = /<table:table-row\b[^>]*>([\s\S]*?)<\/table:table-row>/g;
  const cellRegex = /<table:table-cell\b([^>]*)(?:\/>|>([\s\S]*?)<\/table:table-cell>)/g;

  const rows: string[][] = [];
  let rm: RegExpExecArray | null;
  while ((rm = rowRegex.exec(tableMatch[1])) !== null) {
    const rowBody = rm[1];
    const vals: string[] = [];
    let cm: RegExpExecArray | null;
    cellRegex.lastIndex = 0;
    while ((cm = cellRegex.exec(rowBody)) !== null) {
      const attrs = cm[1] ?? '';
      const inner = cm[2] ?? '';
      const repMatch = attrs.match(/table:number-columns-repeated="(\d+)"/);
      const rep = repMatch ? Number.parseInt(repMatch[1], 10) : 1;

      let txt = decodeXmlEntities(inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      if (!txt) {
        const valMatch = attrs.match(/office:value="([^"]+)"/);
        if (valMatch) txt = valMatch[1].trim();
      }
      if (rep > 20 && !txt) break;
      const take = Math.min(rep, 30 - vals.length);
      for (let k = 0; k < take; k++) vals.push(txt);
      if (vals.length >= 30) break;
    }
    if (vals.some(Boolean)) rows.push(vals);
  }

  if (rows.length === 0) return null;

  let endDate: string | null = null;
  for (const cell of rows[0]) {
    const dm = cell.match(/(\d{2})\/(\d{2})\/(\d{4})/);
    if (dm) endDate = `${dm[3]}-${dm[2]}-${dm[1]}`;
  }
  if (!endDate) {
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    endDate = `${year}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }

  let cs: number | null = null;
  let initialCs: number | null = null;
  let est: number | null = null;
  let tf: number | null = null;
  let tot: number | null = null;
  let q1: number | null = null;
  let q2: number | null = null;
  let births = 0;
  let deaths = 0;
  let immigrants = 0;
  let emigrants = 0;
  let internalIn = 0;
  let internalOut = 0;

  for (const row of rows) {
    if (row.length < 25) continue;
    const key = row[0].trim().toLowerCase();
    const finalMf = parseIntCell(row[24]);
    if (finalMf === null) continue;

    if (key === 'centro storico') {
      cs = finalMf;
      initialCs = parseIntCell(row[3]);
      births = parseIntCell(row[6]) ?? 0;
      deaths = parseIntCell(row[9]) ?? 0;
      immigrants = parseIntCell(row[12]) ?? 0;
      emigrants = parseIntCell(row[15]) ?? 0;
      internalIn = parseIntCell(row[18]) ?? 0;
      internalOut = parseIntCell(row[21]) ?? 0;
    } else if (key === 'estuario') {
      est = finalMf;
    } else if (key === 'terraferma') {
      tf = finalMf;
    } else if (key === 'comune') {
      tot = finalMf;
    } else if (key.startsWith('s.marco-castello')) {
      q1 = finalMf;
    } else if (key.startsWith('dorsoduro-s.polo')) {
      q2 = finalMf;
    }
  }

  if (cs === null || est === null || tf === null || tot === null) return null;

  return {
    year,
    month,
    ym: `${year}-${String(month).padStart(2, '0')}`,
    endDate,
    fileUrl,
    historicCentre: cs,
    historicCentreInitial: initialCs ?? cs,
    deltaHistoricCentre: initialCs !== null ? cs - initialCs : 0,
    estuary: est,
    mainland: tf,
    municipality: tot,
    q1,
    q2,
    flows: {
      births,
      deaths,
      naturalBalance: births - deaths,
      immigrants,
      emigrants,
      externalMigrationBalance: immigrants - emigrants,
      internalIn,
      internalOut,
      internalBalance: internalIn - internalOut,
    },
  };
}

function discoverMonthlyLinks(html: string, baseUrl: string): { year: number; month: number; ym: string; url: string }[] {
  const byYm = new Map<string, { year: number; month: number; ym: string; url: string }>();
  const re = /href=["']([^"']+\.ods)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    let fullUrl: string;
    try {
      fullUrl = new URL(m[1], baseUrl).toString();
    } catch {
      continue;
    }
    const clean = m[2].replace(/<[^>]+>/g, '').trim().toLowerCase();
    let dm = clean.match(/([a-zàèéìòù]+)\s+(\d{4})/);
    if (!dm) {
      dm = decodeURIComponent(fullUrl).toLowerCase().match(/([a-z]+)[%20_\s-]+(\d{4})/);
    }
    if (!dm) continue;
    const month = ITALIAN_MONTHS[dm[1]];
    const year = Number.parseInt(dm[2], 10);
    if (!month || year < 2020 || year > 2100) continue;
    const ym = `${year}-${String(month).padStart(2, '0')}`;
    byYm.set(ym, { year, month, ym, url: fullUrl });
  }
  return [...byYm.values()].sort((a, b) => a.ym.localeCompare(b.ym));
}

/**
 * Genera i candidati URL diretti dei file .ods per i mesi successivi all'ultimo dato
 * bundled (fino al mese corrente), come fallback se la pagina indice HTML e temporaneamente non leggibile.
 */
export function buildFallbackMonthlyCandidates(
  latestBundled: ResidentsMonthlyRecord | undefined,
  nowDate: Date = new Date(),
): { year: number; month: number; ym: string; urls: string[] }[] {
  if (!latestBundled?.fileUrl) return [];
  let filesBase: string;
  try {
    filesBase = new URL('./', latestBundled.fileUrl).toString();
  } catch {
    return [];
  }

  const out: { year: number; month: number; ym: string; urls: string[] }[] = [];
  let y = latestBundled.year;
  let mo = latestBundled.month;
  const maxYear = nowDate.getUTCFullYear();
  const maxMonth = nowDate.getUTCMonth() + 1;

  for (let step = 0; step < 6; step++) {
    mo += 1;
    if (mo > 12) {
      mo = 1;
      y += 1;
    }
    if (y > maxYear || (y === maxYear && mo > maxMonth)) break;
    const mm = String(mo).padStart(2, '0');
    const monthUpper = MONTH_NAMES_UPPER[mo];
    if (!monthUpper) continue;
    const ym = `${y}-${mm}`;
    out.push({
      year: y,
      month: mo,
      ym,
      urls: [
        `${filesBase}${mm}_${monthUpper}%20${y}.ods`,
        `${filesBase}${mm}_${monthUpper}%20${y}_0.ods`,
      ],
    });
  }
  return out;
}

async function getMonthlyRecords(): Promise<{
  records: ResidentsMonthlyRecord[];
  live: boolean;
  checkedAt: string;
}> {
  if (monthlyCache) {
    const ttl = monthlyCache.live ? MONTHLY_TTL_MS : MONTHLY_RETRY_TTL_MS;
    if (Date.now() - monthlyCache.fetchedAt < ttl) {
      return {
        records: monthlyCache.records,
        live: monthlyCache.live,
        checkedAt: new Date(monthlyCache.fetchedAt).toISOString(),
      };
    }
  }

  const baseRecords = [...RESIDENTS_HISTORY.monthly];
  const latestBundled = baseRecords[baseRecords.length - 1];
  const latestBundledYm = latestBundled?.ym ?? '';
  const indexUrl = RESIDENTS_HISTORY.monthlySourceUrl;

  const html = await fetchTextWithTimeout(indexUrl);
  const discovered = html ? discoverMonthlyLinks(html, indexUrl) : [];
  const newer = discovered.filter((d) => d.ym > latestBundledYm);

  let updated = false;
  for (const item of newer) {
    const buf = await fetchBufferWithTimeout(item.url);
    if (!buf) continue;
    const xml = extractOdsContentXml(buf);
    if (!xml) continue;
    const rec = parseMonthlyOdsXml(xml, item.year, item.month, item.url);
    if (rec) {
      baseRecords.push(rec);
      updated = true;
    }
  }

  // Fallback diretto sui file .ods dei mesi successivi se l'indice HTML non ha restituito link
  if (discovered.length === 0) {
    const candidates = buildFallbackMonthlyCandidates(latestBundled);
    for (const cand of candidates) {
      for (const candidateUrl of cand.urls) {
        const buf = await fetchBufferWithTimeout(candidateUrl);
        if (!buf) continue;
        const xml = extractOdsContentXml(buf);
        if (!xml) continue;
        const rec = parseMonthlyOdsXml(xml, cand.year, cand.month, candidateUrl);
        if (rec) {
          baseRecords.push(rec);
          updated = true;
          break;
        }
      }
    }
  }

  baseRecords.sort((a, b) => a.ym.localeCompare(b.ym));
  const now = Date.now();
  const isLive = discovered.length > 0 || updated;
  monthlyCache = { records: baseRecords, live: isLive, fetchedAt: now };
  return {
    records: baseRecords,
    live: isLive,
    checkedAt: new Date(now).toISOString(),
  };
}

async function loadFresh(): Promise<AnprResidentsPayload> {
  const [csvRaw, monthlyRes] = await Promise.all([
    fetchTextWithTimeout(ANPR_RAW_CSV_URL).then((t) =>
      t && t.includes('COD_ISTAT_COMUNE')
        ? t
        : fetchTextWithTimeout(ANPR_API_CSV_URL, 'application/vnd.github.raw+json'),
    ),
    getMonthlyRecords(),
  ]);

  if (csvRaw && csvRaw.includes('COD_ISTAT_COMUNE')) {
    const parsed = parseAnprVeniceCsv(csvRaw);
    if (parsed) {
      const payload = buildAnprPayload({
        date: parsed.date,
        veniceResidents: parsed.veniceResidents,
        metropolitanMunicipalities: parsed.metropolitanMunicipalities,
        monthlyHistory: monthlyRes.records,
        live: true,
        monthlyLive: monthlyRes.live,
        retrievedAt: new Date().toISOString(),
        monthlyCheckedAt: monthlyRes.checkedAt,
      });
      cached = { payload, fetchedAt: Date.now() };
      return payload;
    }
  }

  return buildAnprPayload({
    date: ANPR_FALLBACK_PAYLOAD.date,
    veniceResidents: ANPR_FALLBACK_PAYLOAD.venice.residents,
    metropolitanMunicipalities: ANPR_FALLBACK_PAYLOAD.metropolitanMunicipalities,
    monthlyHistory: monthlyRes.records,
    live: false,
    monthlyLive: monthlyRes.live,
    retrievedAt: ANPR_FALLBACK_PAYLOAD.meta.retrievedAt,
    monthlyCheckedAt: monthlyRes.checkedAt,
  });
}

/**
 * Restituisce i dati giornalieri ANPR per il Comune di Venezia (e Città Metropolitana)
 * integrati con i bilanci mensili ufficiali del Comune (/it/content/mensili),
 * con cache oraria/6h e fallback offline sicuro.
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
