import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  RESIDENTS_HISTORY,
  averageAnnualChange,
  colorForSestiere,
  filterHistoryByRange,
  pointForYear,
} from './residentsHistory';
import { getResidentsFaq } from './residentsFaq';

describe('residentsHistory', () => {
  it('espone totali ufficiali coerenti con la somma di sestieri, isole minori e isole dell’Estuario', () => {
    expect(RESIDENTS_HISTORY.referenceYear).toBeGreaterThanOrEqual(2025);
    expect(RESIDENTS_HISTORY.latest.historicCentre).toBe(47625);
    expect(RESIDENTS_HISTORY.latest.estuary).toBe(25538);
    expect(RESIDENTS_HISTORY.latest.municipality).toBe(251294);

    const sestieriSum = RESIDENTS_HISTORY.sestieri.reduce((sum, s) => sum + s.latest, 0);
    expect(sestieriSum + RESIDENTS_HISTORY.minorIslands.latest).toBe(RESIDENTS_HISTORY.latest.historicCentre);

    const estuarySum = RESIDENTS_HISTORY.estuaryIslands.reduce((sum, e) => sum + e.latest, 0);
    expect(estuarySum).toBe(RESIDENTS_HISTORY.latest.estuary);
    expect(RESIDENTS_HISTORY.estuaryIslands.map((e) => e.id)).toEqual(
      expect.arrayContaining(['lido', 'murano', 'pellestrina', 'burano', 'sant-erasmo']),
    );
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

  it('calcola la variazione media annua degli ultimi 10 anni e assegna colori a sestieri e isole', () => {
    const avg = averageAnnualChange(RESIDENTS_HISTORY.history, 10);
    expect(avg).not.toBeNull();
    expect(avg!).toBeLessThan(0);
    for (const s of [...RESIDENTS_HISTORY.sestieri, ...RESIDENTS_HISTORY.estuaryIslands]) {
      expect(colorForSestiere(s.id)).toMatch(/^#[0-9a-f]{6}$/i);
      expect(s.series.length).toBe(RESIDENTS_HISTORY.localityYears.length);
    }
  });

  it('fornisce una mappa a omini (1 = 100) valida per Centro Storico e Laguna con copertura 1871-2025', () => {
    const mapPath = path.resolve(__dirname, '../../public/data/residenti-map.json');
    const mapData = JSON.parse(readFileSync(mapPath, 'utf8')) as {
      residentsPerPerson: number;
      centre: { width: number; height: number; exit: [number, number]; islands: number[][][]; zones: Record<string, { label: [number, number]; dots: number[] }> };
      lagoon: { width: number; height: number; exit: [number, number]; islands: number[][][]; zones: Record<string, { label: [number, number]; dots: number[] }> };
    };
    expect(mapData.residentsPerPerson).toBe(100);
    expect(mapData.centre.islands.length).toBeGreaterThan(50);
    expect(mapData.lagoon.islands.length).toBeGreaterThan(150);

    const centrePoolTotal = Object.values(mapData.centre.zones).reduce((s, z) => s + z.dots.length / 2, 0);
    expect(centrePoolTotal).toBeGreaterThanOrEqual(Math.round(RESIDENTS_HISTORY.peak.historicCentre / mapData.residentsPerPerson));

    for (const s of RESIDENTS_HISTORY.sestieri) {
      expect(mapData.centre.zones[s.id], s.id).toBeDefined();
    }
    expect(mapData.lagoon.zones['centro-storico']).toBeDefined();
    for (const e of RESIDENTS_HISTORY.estuaryIslands) {
      expect(mapData.lagoon.zones[e.id], e.id).toBeDefined();
    }
  });

  it('genera FAQ coerenti in italiano e inglese con stima VOD giornaliera e numeri ufficiali', () => {
    const itFaq = getResidentsFaq('it');
    const enFaq = getResidentsFaq('en');
    expect(itFaq.length).toBeGreaterThanOrEqual(7);
    expect(enFaq.length).toBe(itFaq.length);
    expect(itFaq[0].answer).toContain('~');
    expect(itFaq[0].answer).toContain('±');
    expect(itFaq[0].answer).toContain('ANPR');
    expect(itFaq[0].answer).toContain('47.625');
    expect(enFaq[0].answer).toContain('~');
    expect(enFaq[0].answer).toContain('±');
    expect(enFaq[0].answer).toContain('ANPR');
    expect(enFaq[0].answer).toContain('47,625');
    for (const item of [...itFaq, ...enFaq]) {
      expect(item.question.length).toBeGreaterThan(10);
      expect(item.answer.length).toBeGreaterThan(30);
    }
  });
});
