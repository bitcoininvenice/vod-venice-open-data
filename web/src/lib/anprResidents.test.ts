import { describe, expect, it } from 'vitest';
import {
  ANPR_FALLBACK_PAYLOAD,
  ANPR_MONTHLY_SERIES,
  estimateHistoricCentreFromAnpr,
  parseAnprDate,
  parseAnprVeniceCsv,
} from './anprResidents';
import { RESIDENTS_HISTORY } from './residentsHistory';

describe('anprResidents', () => {
  it('converte correttamente le date DD-MM-YYYY di ANPR in ISO YYYY-MM-DD', () => {
    expect(parseAnprDate('06-12-2026')).toBe('2026-12-06');
    expect(parseAnprDate('31-01-2025')).toBe('2025-01-31');
    expect(parseAnprDate('invalid')).toBeNull();
  });

  it('estrae Venezia (027042) e i comuni della Città Metropolitana dal CSV ANPR', () => {
    const sampleCsv = [
      'DATA_ELABORAZIONE,REGIONE,PROVINCIA,COD_ISTAT_COMUNE,COMUNE,RESIDENTI',
      '06-12-2026,LAZIO,ROMA,058091,ROMA,2746984',
      '06-12-2026,VENETO,VENEZIA,027008,CHIOGGIA,47053',
      '06-12-2026,VENETO,VENEZIA,027042,VENEZIA,252568',
      '06-12-2026,VENETO,VENEZIA,027033,SAN DONÀ DI PIAVE,42544',
    ].join('\n');

    const parsed = parseAnprVeniceCsv(sampleCsv);
    expect(parsed).not.toBeNull();
    expect(parsed?.date).toBe('2026-12-06');
    expect(parsed?.veniceResidents).toBe(252568);
    expect(parsed?.metropolitanMunicipalities.map((m) => m.name)).toEqual([
      'Venezia',
      'Chioggia',
      'San Donà di Piave',
    ]);
  });

  it('stima i residenti del Centro Storico tenendo conto dello scarto ANPR e del trend della quota', () => {
    const est = estimateHistoricCentreFromAnpr(252568, '2026-12-06');
    expect(est.isEstimate).toBe(true);
    expect(est.anprStatisticalOffset).toBe(251684 - RESIDENTS_HISTORY.latest.municipality);
    // Anche se il Comune intero cresce per effetto della Terraferma, la quota del Centro Storico scende
    expect(est.estimatedResidents).toBeLessThan(RESIDENTS_HISTORY.latest.historicCentre);
    expect(est.estimatedResidents).toBeGreaterThan(46000);
    expect(est.rangeLow).toBeLessThan(est.estimatedResidents);
    expect(est.rangeHigh).toBeGreaterThan(est.estimatedResidents);
    expect(est.shareDriftPpPerYear).toBeLessThan(0);
  });

  it('espone una serie mensile ordinata e un payload di fallback coerente', () => {
    expect(ANPR_MONTHLY_SERIES.length).toBeGreaterThanOrEqual(48);
    for (let i = 1; i < ANPR_MONTHLY_SERIES.length; i++) {
      expect(ANPR_MONTHLY_SERIES[i].ym > ANPR_MONTHLY_SERIES[i - 1].ym).toBe(true);
    }
    expect(ANPR_FALLBACK_PAYLOAD.venice.istatCode).toBe('027042');
    expect(ANPR_FALLBACK_PAYLOAD.estimate.isEstimate).toBe(true);
    expect(ANPR_FALLBACK_PAYLOAD.meta.license).toContain('CC0');
  });
});
