import { PROVIDERS, providerLicense } from './provenance/providers';
import { RESIDENTS_HISTORY } from './residentsHistory';

export interface AnprMonthlyPoint {
  year: number;
  month: number;
  /** Formato YYYY-MM */
  ym: string;
  residents: number;
}

export interface AnprMunicipalityRow {
  istatCode: string;
  name: string;
  residents: number;
}

export interface HistoricCentreEstimate {
  /** Flag esplicito: non è un dato anagrafico ufficiale ma una stima VOD */
  isEstimate: true;
  estimatedResidents: number;
  uncertaintyMargin: number;
  rangeLow: number;
  rangeHigh: number;
  deltaVsOfficial: number;
  deltaVsOfficialPct: number;
  projectedSharePct: number;
  shareDriftPpPerYear: number;
  anprStatisticalOffset: number;
  adjustedMunicipalityTotal: number;
  elapsedYears: number;
  referenceOfficialYear: number;
  referenceOfficialDate: string;
  referenceOfficialResidents: number;
  backtestMedianAbsError: number;
}

export interface AnprResidentsPayload {
  /** Data di elaborazione ANPR in formato ISO YYYY-MM-DD */
  date: string;
  venice: {
    istatCode: '027042';
    name: 'Venezia';
    residents: number;
    /** Valore ANPR a dicembre dell'ultimo anno consolidato comunale (es. dic 2025) */
    refYearEndResidents: number | null;
    deltaSinceRefYearEnd: number | null;
    deltaSinceRefYearEndPct: number | null;
  };
  estimate: HistoricCentreEstimate;
  monthlySeries: AnprMonthlyPoint[];
  metropolitanMunicipalities: AnprMunicipalityRow[];
  meta: {
    source: string;
    sourceUrl: string;
    license: string;
    attribution: string;
    updateSchedule: string;
    live: boolean;
    retrievedAt: string;
    caveat: string;
  };
}

/**
 * Serie mensile ANPR (dic 2022 – nov 2026) per il Comune di Venezia (027042)
 * estratta da data/stats/popolazione_residente_YYYY_export.csv di italia/anpr-opendata.
 */
const RAW_MONTHLY: [number, number, number][] = [
  [2022, 12, 253432],
  [2023, 1, 253144],
  [2023, 2, 252917],
  [2023, 3, 253009],
  [2023, 4, 253002],
  [2023, 5, 252893],
  [2023, 6, 252896],
  [2023, 7, 252911],
  [2023, 8, 252868],
  [2023, 9, 252763],
  [2023, 10, 252775],
  [2023, 11, 252772],
  [2023, 12, 252566],
  [2024, 1, 252503],
  [2024, 2, 252609],
  [2024, 3, 252850],
  [2024, 4, 252859],
  [2024, 5, 252838],
  [2024, 6, 252723],
  [2024, 7, 252840],
  [2024, 8, 252750],
  [2024, 9, 252527],
  [2024, 10, 252451],
  [2024, 11, 252343],
  [2024, 12, 252218],
  [2025, 1, 251932],
  [2025, 2, 251910],
  [2025, 3, 251882],
  [2025, 4, 251828],
  [2025, 5, 251821],
  [2025, 6, 251844],
  [2025, 7, 251877],
  [2025, 8, 251903],
  [2025, 9, 251830],
  [2025, 10, 251890],
  [2025, 11, 251868],
  [2025, 12, 251684],
  [2026, 1, 251691],
  [2026, 2, 251724],
  [2026, 3, 251857],
  [2026, 4, 251977],
  [2026, 5, 252040],
  [2026, 6, 252084],
  [2026, 7, 252080],
  [2026, 8, 252192],
  [2026, 9, 252408],
  [2026, 10, 252478],
  [2026, 11, 252531],
];

export const ANPR_MONTHLY_SERIES: AnprMonthlyPoint[] = RAW_MONTHLY.map(([year, month, residents]) => ({
  year,
  month,
  ym: `${year}-${String(month).padStart(2, '0')}`,
  residents,
}));

export const VENICE_ISTAT_CODE = '027042' as const;

/** Converte DD-MM-YYYY (formato ANPR) in YYYY-MM-DD. */
export function parseAnprDate(raw: string): string | null {
  const m = raw.trim().match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (!m) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

/** Formatta YYYY-MM-DD in formato locale leggibile (es. 06/12/2026). */
export function formatIsoDateShort(iso: string, locale: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
}

/**
 * Analizza `popolazione_residente_export.csv` di ANPR estraendo la data di elaborazione,
 * il Comune di Venezia (027042) e tutti i comuni della Città Metropolitana di Venezia.
 */
export function parseAnprVeniceCsv(csvText: string): {
  date: string;
  veniceResidents: number;
  metropolitanMunicipalities: AnprMunicipalityRow[];
} | null {
  const lines = csvText.split(/\r?\n/);
  if (lines.length < 2) return null;

  let dateIso: string | null = null;
  let veniceResidents: number | null = null;
  const metro: AnprMunicipalityRow[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    // Formato: DATA_ELABORAZIONE,REGIONE,PROVINCIA,COD_ISTAT_COMUNE,COMUNE,RESIDENTI
    const parts = line.split(',');
    if (parts.length < 6) continue;

    const province = parts[2]?.trim().toUpperCase();
    const istatCode = parts[3]?.trim();
    if (province !== 'VENEZIA' && istatCode !== VENICE_ISTAT_CODE) continue;

    const parsedDate = parseAnprDate(parts[0]);
    if (parsedDate && !dateIso) dateIso = parsedDate;

    const residents = Number.parseInt(parts[5].trim(), 10);
    if (!Number.isFinite(residents) || residents <= 0) continue;

    const rawName = parts[4].trim();
    const formattedName = formatMunicipalityName(rawName);
    metro.push({ istatCode, name: formattedName, residents });

    if (istatCode === VENICE_ISTAT_CODE) {
      veniceResidents = residents;
    }
  }

  if (!dateIso || veniceResidents === null) return null;
  metro.sort((a, b) => b.residents - a.residents);
  return { date: dateIso, veniceResidents, metropolitanMunicipalities: metro };
}

function formatMunicipalityName(raw: string): string {
  const lowerWords = new Set(['di', 'del', 'della', 'dello', 'dei', 'degli', 'delle', 'sul', 'sulla', 'a', 'in', 'con']);
  return raw
    .toLowerCase()
    .split(/(\s+|-|')/)
    .map((tok, idx) => {
      if (!tok || /^(\s+|-|')$/.test(tok)) return tok;
      if (idx > 0 && lowerWords.has(tok)) return tok;
      return tok.charAt(0).toUpperCase() + tok.slice(1);
    })
    .join('');
}

/**
 * Stima ipotetica dei residenti nel Centro Storico di Venezia alla data ANPR:
 * 1) riallinea il totale comunale ANPR allo scarto statistico misurato a fine anno tra ANPR e Comune di Venezia;
 * 2) proietta la quota Centro Storico / Totale Comune usando il trend lineare medio dal 2001
 *    (primo censimento a confini comunali stabili dopo il distacco di Cavallino-Treporti nel 1999).
 * Backtest su 20 anni ufficiali (2006-2025): errore assoluto mediano ~95 abitanti, massimo ~303 abitanti.
 */
const DRIFT_BASE_YEAR = 2001;

export function estimateHistoricCentreFromAnpr(
  anprVeniceResidents: number,
  anprDateIso: string,
): HistoricCentreEstimate {
  const latest = RESIDENTS_HISTORY.latest;
  const history = RESIDENTS_HISTORY.history;
  const refYear = RESIDENTS_HISTORY.referenceYear;

  const refDateMs = Date.parse(`${RESIDENTS_HISTORY.referenceDate}T00:00:00Z`);
  const anprDateMs = Date.parse(`${anprDateIso}T00:00:00Z`);
  const rawElapsedYears =
    Number.isFinite(refDateMs) && Number.isFinite(anprDateMs)
      ? (anprDateMs - refDateMs) / (365.25 * 86_400_000)
      : 0;
  const elapsedYears = Math.max(0, Math.min(3, rawElapsedYears));

  // Scarto anagrafico fisso ANPR vs consolidato Comune misurato al 31/12 dell'anno di riferimento
  const anprRefPoint = ANPR_MONTHLY_SERIES.find((p) => p.year === refYear && p.month === 12);
  const anprStatisticalOffset = anprRefPoint ? anprRefPoint.residents - latest.municipality : 0;
  const adjustedMunicipalityTotal = anprVeniceResidents - anprStatisticalOffset;

  // Deriva annua della quota Centro Storico / Totale Comune dal 2001 all'ultimo anno ufficiale
  const refPoint = history.find((h) => h.year === refYear) ?? history[history.length - 1];
  const basePoint = history.find((h) => h.year === DRIFT_BASE_YEAR) ?? history[0];
  const spanYears = Math.max(1, refPoint.year - basePoint.year);

  const shareAtRef = refPoint.historicCentre / refPoint.municipality;
  const shareAtBase = basePoint.historicCentre / basePoint.municipality;
  const shareDriftPerYear = (shareAtRef - shareAtBase) / spanYears;

  const projectedShare = Math.max(0.05, Math.min(0.5, shareAtRef + shareDriftPerYear * elapsedYears));
  const estimatedResidents = Math.round(adjustedMunicipalityTotal * projectedShare);

  // Fascia di incertezza coerente col backtest 2006-2025 (20 anni: mediano 95 ab., massimo 303 ab.)
  const uncertaintyMargin = Math.round((180 + 130 * Math.max(0.5, elapsedYears)) / 10) * 10;
  const deltaVsOfficial = estimatedResidents - latest.historicCentre;
  const deltaVsOfficialPct = Number(((deltaVsOfficial / latest.historicCentre) * 100).toFixed(2));

  return {
    isEstimate: true,
    estimatedResidents,
    uncertaintyMargin,
    rangeLow: Math.max(0, estimatedResidents - uncertaintyMargin),
    rangeHigh: estimatedResidents + uncertaintyMargin,
    deltaVsOfficial,
    deltaVsOfficialPct,
    projectedSharePct: Number((projectedShare * 100).toFixed(2)),
    shareDriftPpPerYear: Number((shareDriftPerYear * 100).toFixed(2)),
    anprStatisticalOffset,
    adjustedMunicipalityTotal,
    elapsedYears: Number(elapsedYears.toFixed(2)),
    referenceOfficialYear: refYear,
    referenceOfficialDate: RESIDENTS_HISTORY.referenceDate,
    referenceOfficialResidents: latest.historicCentre,
    backtestMedianAbsError: 95,
  };
}

export function buildAnprPayload(params: {
  date: string;
  veniceResidents: number;
  metropolitanMunicipalities: AnprMunicipalityRow[];
  live: boolean;
  retrievedAt: string;
}): AnprResidentsPayload {
  const refYear = RESIDENTS_HISTORY.referenceYear;
  const refYearEndResidents =
    ANPR_MONTHLY_SERIES.find((p) => p.year === refYear && p.month === 12)?.residents ?? null;
  const deltaSinceRefYearEnd =
    refYearEndResidents !== null ? params.veniceResidents - refYearEndResidents : null;
  const deltaSinceRefYearEndPct =
    refYearEndResidents !== null && deltaSinceRefYearEnd !== null
      ? Number(((deltaSinceRefYearEnd / refYearEndResidents) * 100).toFixed(2))
      : null;

  const estimate = estimateHistoricCentreFromAnpr(params.veniceResidents, params.date);

  return {
    date: params.date,
    venice: {
      istatCode: VENICE_ISTAT_CODE,
      name: 'Venezia',
      residents: params.veniceResidents,
      refYearEndResidents,
      deltaSinceRefYearEnd,
      deltaSinceRefYearEndPct,
    },
    estimate,
    monthlySeries: ANPR_MONTHLY_SERIES,
    metropolitanMunicipalities: params.metropolitanMunicipalities,
    meta: {
      source: PROVIDERS.anpr.name,
      sourceUrl: PROVIDERS.anpr.url,
      license: providerLicense('anpr'),
      attribution: PROVIDERS.anpr.attribution,
      updateSchedule: 'Ogni giorno intorno alle 10:15 (ora italiana)',
      live: params.live,
      retrievedAt: params.retrievedAt,
      caveat:
        'ANPR pubblica il totale giornaliero dell’intero Comune di Venezia (Centro Storico + Estuario + Terraferma), non suddiviso per sestieri o isole. La cifra del Centro Storico è una stima ipotetica di VOD basata sulla quota storica proiettata col trend medio dal 2001 e NON sostituisce il dato ufficiale consolidato del Comune di Venezia.',
    },
  };
}

/** Snapshot verificato usato come fallback offline/SSR iniziale prima del refresh live */
export const ANPR_FALLBACK_PAYLOAD: AnprResidentsPayload = buildAnprPayload({
  date: '2026-12-06',
  veniceResidents: 252568,
  metropolitanMunicipalities: [
    { istatCode: '027042', name: 'Venezia', residents: 252568 },
    { istatCode: '027008', name: 'Chioggia', residents: 47053 },
    { istatCode: '027033', name: 'San Donà di Piave', residents: 42544 },
    { istatCode: '027023', name: 'Mira', residents: 37612 },
    { istatCode: '027038', name: 'Spinea', residents: 27996 },
  ],
  live: false,
  retrievedAt: '2026-12-06T10:55:49Z',
});
