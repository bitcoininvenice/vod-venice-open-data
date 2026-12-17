import type {
  MoseBarrierLiveStatus,
  MoseClosureEvent,
  MoseGateStatus,
  MoseOperationsSnapshot,
  MoseScheduledClosure,
  MoseSeasonStat,
  MoseYearStat,
} from '@/lib/contracts/moseOperations';
import { PROVIDERS } from '@/lib/provenance/providers';

export const MOSE_OPERATIONS_URL = PROVIDERS.autoritaLaguna.url;

const HTML_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&ograve;': 'ò',
  '&agrave;': 'à',
  '&egrave;': 'è',
  '&eacute;': 'é',
  '&igrave;': 'ì',
  '&ugrave;': 'ù',
};

function cleanCell(rawHtml: string): string {
  let s = rawHtml.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ');
  for (const [ent, rep] of Object.entries(HTML_ENTITIES)) {
    s = s.split(ent).join(rep);
  }
  s = s.replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(Number(n)));
  return s.replace(/\s+/g, ' ').trim();
}

function extractTables(html: string): string[][][] {
  const tables: string[][][] = [];
  const tableMatches = html.match(/<table\b[^>]*>[\s\S]*?<\/table>/gi) ?? [];
  for (const tb of tableMatches) {
    const rows: string[][] = [];
    const rowMatches = tb.match(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi) ?? [];
    for (const tr of rowMatches) {
      const cells = (tr.match(/<t[hd]\b[^>]*>[\s\S]*?<\/t[hd]>/gi) ?? []).map(cleanCell);
      if (cells.length > 0) rows.push(cells);
    }
    if (rows.length >= 2) tables.push(rows);
  }
  return tables;
}

export function normalizeMoseStatus(raw: string): MoseGateStatus {
  const s = raw.toLowerCase();
  if (!s) return 'NON_DISPONIBILE';
  if (s.includes('recesso') || s.includes('abbassat') || s.includes('riposo')) return 'ABBASSATO';
  if (s.includes('sollevamento') || s.includes('manovra') || s.includes('in fase') || s.includes('in chiusura')) {
    return 'IN_SOLLEVAMENTO';
  }
  if (s.includes('sollevat') || s.includes('chius') || s.includes('attiv') || s.includes('operativ')) {
    return 'ATTIVATO';
  }
  return 'NON_DISPONIBILE';
}

function matchGateId(barrierName: string, inlet: string): string | null {
  const text = `${barrierName} ${inlet}`.toLowerCase();
  if (text.includes('treporti')) return 'mose-lido-treporti';
  if (text.includes('san nicol') || text.includes('s. nicol')) return 'mose-lido-sannicolo';
  if (text.includes('malamocco')) return 'mose-malamocco';
  if (text.includes('chioggia')) return 'mose-chioggia';
  return null;
}

function findCol(headers: string[], ...candidates: string[]): number {
  const lower = headers.map((h) => h.toLowerCase());
  for (const cand of candidates) {
    const idx = lower.findIndex((h) => h.includes(cand));
    if (idx >= 0) return idx;
  }
  return -1;
}

function parseMaxSeaCm(summary: string): number | null {
  const nums = [...summary.matchAll(/(\d{2,3})\s*cm/gi)].map((m) => Number(m[1])).filter(Number.isFinite);
  if (nums.length === 0) return null;
  return Math.max(...nums);
}

function parseMaxDurationMinutes(summary: string): number | null {
  const mins = [...summary.matchAll(/(\d{1,2}):(\d{2})/g)]
    .map((m) => Number(m[1]) * 60 + Number(m[2]))
    .filter((v) => Number.isFinite(v) && v > 0);
  if (mins.length === 0) return null;
  return Math.max(...mins);
}

/**
 * Estrae stato live delle 4 barriere, prossima chiusura programmata, sintesi per stagione/anno
 * e registro storico dei sollevamenti dalla pagina ufficiale dell'Autorità per la Laguna di Venezia.
 */
export function parseMoseOperationsHtml(raw: unknown): MoseOperationsSnapshot {
  const html = typeof raw === 'string' ? raw : '';
  const tables = extractTables(html);

  const barriers: MoseBarrierLiveStatus[] = [];
  let scheduledClosure: MoseScheduledClosure | null = null;
  const seasons: MoseSeasonStat[] = [];
  const years: MoseYearStat[] = [];
  const eventsByNumber = new Map<number, MoseClosureEvent>();
  let lastUpdatedAt: string | null = null;

  for (const rows of tables) {
    const header = rows[0];
    const body = rows.slice(1);
    const editedCol = findCol(header, 'wdt_last_edited_at');

    // 1. Tabella prossima chiusura programmata (Data | Orario)
    const dataCol = header.findIndex((h) => h.toLowerCase() === 'data');
    const orarioCol = header.findIndex((h) => h.toLowerCase() === 'orario');
    if (dataCol >= 0 && orarioCol >= 0 && body.length > 0) {
      const r = body[0];
      const date = r[dataCol]?.trim() ?? '';
      const time = r[orarioCol]?.trim() ?? '';
      const updatedAt = editedCol >= 0 ? r[editedCol]?.trim() || null : null;
      if (updatedAt && !lastUpdatedAt) lastUpdatedAt = updatedAt;
      if (date || time) {
        scheduledClosure = { date, time, updatedAt };
      }
      continue;
    }

    // 2. Tabella stato live 4 barriere (BOCCHE DI PORTO | BARRIERE | STATO)
    const inletCol = findCol(header, 'bocche di porto');
    const barrierCol = findCol(header, 'barriere');
    const statusCol = findCol(header, 'stato');
    if (inletCol >= 0 && barrierCol >= 0 && statusCol >= 0) {
      for (const r of body) {
        const inlet = r[inletCol] ?? '';
        const barrierName = r[barrierCol] ?? '';
        const rawStatus = r[statusCol] ?? '';
        const gateId = matchGateId(barrierName, inlet);
        if (!gateId) continue;
        const updatedAt = editedCol >= 0 ? r[editedCol]?.trim() || null : null;
        if (updatedAt && !lastUpdatedAt) lastUpdatedAt = updatedAt;
        barriers.push({
          gateId,
          inlet,
          barrierName,
          status: normalizeMoseStatus(rawStatus),
          rawStatus,
          updatedAt,
        });
      }
      continue;
    }

    // 3. Tabella riepilogo stagioni / anni (STAGIONE | NUMERO CHIUSURE | ANNO | NUMERO CHIUSURE)
    const seasonCol = findCol(header, 'stagione');
    const yearCol = findCol(header, 'anno');
    if (seasonCol >= 0 && yearCol >= 0) {
      const seasonCountCol = seasonCol + 1;
      const yearCountCol = yearCol + 1;
      for (const r of body) {
        const sRaw = r[seasonCol]?.trim() ?? '';
        const sCount = Number.parseInt(r[seasonCountCol] ?? '', 10);
        if (sRaw && Number.isFinite(sCount)) {
          const inProgress = /in corso/i.test(sRaw);
          seasons.push({
            season: sRaw.replace(/\s*\(in corso\)/i, '').trim(),
            closures: sCount,
            inProgress,
          });
        }
        const yRaw = r[yearCol]?.trim() ?? '';
        const yNum = Number.parseInt(yRaw, 10);
        const yCount = Number.parseInt(r[yearCountCol] ?? '', 10);
        if (Number.isFinite(yNum) && yNum >= 2020 && Number.isFinite(yCount)) {
          years.push({
            year: yNum,
            closures: yCount,
            inProgress: /in corso/i.test(yRaw),
          });
        }
      }
      continue;
    }

    // 4. Tabelle registro sollevamenti (N | CODICE | DATA | BARRIERE CHIUSE | DURATA CHIUSURA* | MASSIMO IN MARE)
    const nCol = header.findIndex((h) => h.trim().toUpperCase() === 'N');
    const codeCol = findCol(header, 'codice');
    const dateEvCol = findCol(header, 'data');
    const closedCol = findCol(header, 'barriere chiuse');
    const durCol = findCol(header, 'durata');
    const maxCol = findCol(header, 'massimo');
    if (nCol >= 0 && codeCol >= 0 && dateEvCol >= 0 && closedCol >= 0) {
      for (const r of body) {
        const num = Number.parseInt(r[nCol] ?? '', 10);
        if (!Number.isFinite(num) || num <= 0) continue;
        const maxSeaSummary = maxCol >= 0 ? r[maxCol] ?? '' : '';
        const durationSummary = durCol >= 0 ? r[durCol] ?? '' : '';
        eventsByNumber.set(num, {
          number: num,
          code: (r[codeCol] ?? '').replace(/^\[|\]$/g, '').trim(),
          dateLabel: r[dateEvCol] ?? '',
          barriersClosed: r[closedCol] ?? '',
          durationSummary,
          maxSeaSummary,
          maxSeaCm: parseMaxSeaCm(maxSeaSummary),
          durationMinutes: parseMaxDurationMinutes(durationSummary),
        });
      }
    }
  }

  const events = [...eventsByNumber.values()].sort((a, b) => b.number - a.number);
  const totalFromSeasons = seasons.reduce((acc, s) => acc + s.closures, 0);
  const totalClosures = totalFromSeasons > 0 ? totalFromSeasons : events.length;

  return {
    barriers,
    scheduledClosure,
    seasons,
    years,
    totalClosures,
    events,
    lastUpdatedAt,
  };
}
