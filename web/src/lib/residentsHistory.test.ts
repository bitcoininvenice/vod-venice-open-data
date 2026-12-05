import { describe, expect, it } from 'vitest';
import {
  RESIDENTS_HISTORY,
  averageAnnualChange,
  colorForSestiere,
  filterHistoryByRange,
  pointForYear,
} from './residentsHistory';

describe('residentsHistory', () => {
  it('espone il totale ufficiale del Centro Storico coerente con la somma di sestieri e isole minori Q1+Q2', () => {
    expect(RESIDENTS_HISTORY.referenceYear).toBeGreaterThanOrEqual(2025);
    expect(RESIDENTS_HISTORY.latest.historicCentre).toBe(47625);
    expect(RESIDENTS_HISTORY.latest.municipality).toBe(251294);

    const sestieriSum = RESIDENTS_HISTORY.sestieri.reduce((sum, s) => sum + s.latest, 0);
    expect(sestieriSum + RESIDENTS_HISTORY.minorIslands.latest).toBe(RESIDENTS_HISTORY.latest.historicCentre);
  });

  it('mantiene la serie storica ordinata dal 1871 con il picco nel 1951', () => {
    expect(RESIDENTS_HISTORY.history[0].year).toBe(1871);
    expect(RESIDENTS_HISTORY.peak.year).toBe(1951);
    expect(RESIDENTS_HISTORY.peak.historicCentre).toBe(174808);
    for (let i = 1; i < RESIDENTS_HISTORY.history.length; i++) {
      expect(RESIDENTS_HISTORY.history[i].year).toBeGreaterThan(RESIDENTS_HISTORY.history[i - 1].year);
    }
  });

  it('filtra correttamente per intervallo temporale e trova anni specifici', () => {
    const since1951 = filterHistoryByRange(RESIDENTS_HISTORY.history, 'since1951');
    const since2001 = filterHistoryByRange(RESIDENTS_HISTORY.history, 'since2001');
    expect(since1951[0].year).toBe(1951);
    expect(since2001[0].year).toBe(2001);
    expect(since1951.length).toBeLessThan(RESIDENTS_HISTORY.history.length);
    expect(pointForYear(RESIDENTS_HISTORY.history, 1951).historicCentre).toBe(174808);
  });

  it('calcola la variazione media annua degli ultimi 10 anni e assegna colori ai sestieri', () => {
    const avg = averageAnnualChange(RESIDENTS_HISTORY.history, 10);
    expect(avg).not.toBeNull();
    expect(avg!).toBeLessThan(0);
    for (const s of RESIDENTS_HISTORY.sestieri) {
      expect(colorForSestiere(s.id)).toMatch(/^#[0-9a-f]{6}$/i);
      expect(s.series.length).toBe(RESIDENTS_HISTORY.localityYears.length);
    }
  });
});
