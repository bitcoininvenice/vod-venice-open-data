import rawData from '@/data/comune-residenti.json';
import { PROVIDERS, providerLicense } from '@/lib/provenance/providers';

export interface ResidentsYearPoint {
  year: number;
  historicCentre: number;
  estuary: number;
  mainland: number;
  municipality: number;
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

export interface ResidentsHistoryDataset {
  generatedAt: string;
  source: string;
  sourceUrl: string;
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
}

export const RESIDENTS_HISTORY: ResidentsHistoryDataset = {
  ...(rawData as Omit<ResidentsHistoryDataset, 'source' | 'sourceUrl' | 'license'>),
  source: PROVIDERS.comuneStatistica.name,
  sourceUrl: PROVIDERS.comuneStatistica.url,
  license: providerLicense('comuneStatistica'),
};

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
