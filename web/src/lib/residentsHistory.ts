import rawData from '@/data/comune-residenti.json';
import { PROVIDERS, providerLicense } from '@/lib/provenance/providers';

export interface ResidentsYearPoint {
  year: number;
  historicCentre: number;
  estuary: number;
  mainland: number;
  municipality: number;
  /** Presente solo sul punto dell'anno in corso (bilancio mensile ufficiale .ods, non consolidato al 31/12) */
  partial?: boolean;
  partialMonth?: number;
  partialEndDate?: string;
  q1?: number | null;
  q2?: number | null;
}

export interface ResidentsSestiereSeries {
  id: string;
  name: string;
  quarter: number;
  latest: number;
  previous: number;
  first: number;
  delta1y: number;
  deltaSinceStart: number;
  deltaSinceStartPct: number;
  series: number[];
}

export interface ResidentsMinorIslands {
  names: string[];
  latest: number;
  previous: number;
  series: number[];
}

export interface ResidentsMonthlyFlows {
  births: number;
  deaths: number;
  naturalBalance: number;
  immigrants: number;
  emigrants: number;
  externalMigrationBalance: number;
  internalIn: number;
  internalOut: number;
  internalBalance: number;
}

export interface ResidentsMonthlyRecord {
  year: number;
  month: number;
  ym: string;
  endDate: string;
  fileUrl: string;
  historicCentre: number;
  historicCentreInitial: number;
  deltaHistoricCentre: number;
  estuary: number;
  mainland: number;
  municipality: number;
  q1: number | null;
  q2: number | null;
  flows: ResidentsMonthlyFlows;
}

export interface ResidentsHistoryDataset {
  generatedAt: string;
  source: string;
  sourceUrl: string;
  monthlySourceUrl: string;
  license: string;
  files: { zones: string; localities: string };
  referenceYear: number;
  referenceDate: string;
  latest: ResidentsYearPoint & {
    deltaHistoricCentre: number;
    deltaHistoricCentrePct: number;
    historicCentreSharePct: number;
  };
  peak: {
    year: number;
    historicCentre: number;
    deltaFromPeak: number;
    deltaFromPeakPct: number;
  };
  history: ResidentsYearPoint[];
  localityYears: number[];
  sestieri: ResidentsSestiereSeries[];
  estuaryIslands: ResidentsSestiereSeries[];
  minorIslands: ResidentsMinorIslands;
  monthly: ResidentsMonthlyRecord[];
}

const RAW = rawData as Omit<ResidentsHistoryDataset, 'source' | 'sourceUrl' | 'monthlySourceUrl' | 'license'>;

export const RESIDENTS_HISTORY: ResidentsHistoryDataset = {
  ...RAW,
  monthly: RAW.monthly ?? [],
  source: PROVIDERS.comuneStatistica.name,
  sourceUrl: PROVIDERS.comuneStatistica.url,
  monthlySourceUrl: PROVIDERS.comuneStatistica.datasetUrl,
  license: providerLicense('comuneStatistica'),
};

export const LATEST_MONTHLY_OFFICIAL: ResidentsMonthlyRecord | null =
  RESIDENTS_HISTORY.monthly.length > 0
    ? RESIDENTS_HISTORY.monthly[RESIDENTS_HISTORY.monthly.length - 1]
    : null;

/**
 * Estende la serie annuale consolidata con l'ultimo bilancio mensile ufficiale disponibile
 * (es. 2026 al 31 ottobre) se appartiene a un anno successivo all'ultimo consolidato.
 */
export function withLatestMonthlyPoint(
  history: ResidentsYearPoint[],
  latestMonthly: ResidentsMonthlyRecord | null,
): ResidentsYearPoint[] {
  if (!latestMonthly) return history;
  const lastYear = history[history.length - 1]?.year ?? 0;
  if (latestMonthly.year <= lastYear) return history;
  return [
    ...history,
    {
      year: latestMonthly.year,
      historicCentre: latestMonthly.historicCentre,
      estuary: latestMonthly.estuary,
      mainland: latestMonthly.mainland,
      municipality: latestMonthly.municipality,
      partial: true,
      partialMonth: latestMonthly.month,
      partialEndDate: latestMonthly.endDate,
      q1: latestMonthly.q1,
      q2: latestMonthly.q2,
    },
  ];
}

export type HistoryRange = 'all' | 'since1951' | 'since2001';
export type ResidentsMapScope = 'centre' | 'lagoon';

/** Colori distinti per ciascun sestiere del Centro Storico e isola dell'Estuario. */
export const SESTIERE_COLORS: Record<string, string> = {
  cannaregio: '#38bdf8',
  castello: '#2dd4bf',
  dorsoduro: '#fbbf24',
  'santa-croce': '#a78bfa',
  'san-polo': '#fb7185',
  giudecca: '#34d399',
  'san-marco': '#f97316',
  'sant-elena': '#60a5fa',
  'sacca-fisola': '#e879f9',
  // Isole dell'Estuario e blocco Centro Storico nella vista laguna
  'centro-storico': '#38bdf8',
  lido: '#fbbf24',
  murano: '#fb7185',
  pellestrina: '#2dd4bf',
  burano: '#a78bfa',
  'sant-erasmo': '#34d399',
  mazzorbo: '#f97316',
  vignole: '#60a5fa',
  torcello: '#e879f9',
};

export function colorForSestiere(id: string): string {
  return SESTIERE_COLORS[id] ?? '#38bdf8';
}

export function filterHistoryByRange(history: ResidentsYearPoint[], range: HistoryRange): ResidentsYearPoint[] {
  if (range === 'since1951') return history.filter((p) => p.year >= 1951);
  if (range === 'since2001') return history.filter((p) => p.year >= 2001);
  return history;
}

/** Calcola la variazione media annua in un intervallo (es. ultimi 10 anni). */
export function averageAnnualChange(history: ResidentsYearPoint[], yearsBack = 10): number | null {
  if (history.length < 2) return null;
  const latest = history[history.length - 1];
  const targetYear = latest.year - yearsBack;
  const start = history.find((p) => p.year >= targetYear) ?? history[0];
  const span = latest.year - start.year;
  if (span <= 0) return null;
  return Math.round((latest.historicCentre - start.historicCentre) / span);
}

/** Trova il punto della serie storica più vicino a un anno richiesto. */
export function pointForYear(history: ResidentsYearPoint[], year: number): ResidentsYearPoint {
  let best = history[0];
  let bestDiff = Math.abs(best.year - year);
  for (const p of history) {
    const diff = Math.abs(p.year - year);
    if (diff < bestDiff) {
      best = p;
      bestDiff = diff;
    }
  }
  return best;
}
