import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEMOGRAPHIC_MOVEMENT, relationsForNode } from './demographicMovement';

describe('demographicMovement', () => {
  it('espone la serie 2000-2025 di saldi naturali e migratori per tutte le zone', () => {
    expect(DEMOGRAPHIC_MOVEMENT.balanceYears[0]).toBe(2000);
    expect(DEMOGRAPHIC_MOVEMENT.balanceYears[DEMOGRAPHIC_MOVEMENT.balanceYears.length - 1]).toBeGreaterThanOrEqual(2025);
    for (const z of ['historicCentre', 'estuary', 'mainland', 'municipality'] as const) {
      expect(DEMOGRAPHIC_MOVEMENT.balances[z].length).toBe(DEMOGRAPHIC_MOVEMENT.balanceYears.length);
    }
    const cs2025 = DEMOGRAPHIC_MOVEMENT.balances.historicCentre.find((b) => b.year === 2025);
    expect(cs2025?.births).toBe(209);
    expect(cs2025?.deaths).toBe(689);
    expect(cs2025?.naturalBalance).toBe(-480);
  });

  it('espone la distribuzione per fasce d’età 2025 coerente con i totali', () => {
    expect(DEMOGRAPHIC_MOVEMENT.ageMigration.ageBands.length).toBe(19);
    const csAll = DEMOGRAPHIC_MOVEMENT.ageMigration.byOrigin.all.historicCentre;
    expect(csAll.immigrants.length).toBe(19);
    expect(csAll.emigrants.length).toBe(19);
    expect(csAll.totalImmigrants).toBe(947);
    expect(csAll.totalEmigrants).toBe(976);
    expect(csAll.net).toBe(csAll.totalImmigrants - csAll.totalEmigrants);
  });

  it('calcola correttamente uscite, entrate e saldo netto dei flussi interni 2007-2025 (Totale, Maschi, Femmine)', () => {
    expect(DEMOGRAPHIC_MOVEMENT.internalFlows.years[0]).toBe(2007);
    expect(DEMOGRAPHIC_MOVEMENT.internalFlows.years[DEMOGRAPHIC_MOVEMENT.internalFlows.years.length - 1]).toBeGreaterThanOrEqual(2025);
    expect(DEMOGRAPHIC_MOVEMENT.internalFlows.years.length).toBeGreaterThanOrEqual(19);

    const y2025 = DEMOGRAPHIC_MOVEMENT.internalFlows.byYear.find((y) => y.year === 2025);
    expect(y2025).toBeDefined();
    const resAll = relationsForNode(y2025!, 'centro-storico', 'all');
    const resM = relationsForNode(y2025!, 'centro-storico', 'm');
    const resF = relationsForNode(y2025!, 'centro-storico', 'f');
    expect(resM.totalOut + resF.totalOut).toBe(resAll.totalOut);
    expect(resM.totalIn + resF.totalIn).toBe(resAll.totalIn);

    const mestre = resAll.relations.find((r) => r.peer.id === 'mestre');
    const lido = resAll.relations.find((r) => r.peer.id === 'lido');
    expect(mestre?.outCount).toBe(176);
    expect(mestre?.inCount).toBe(97);
    expect(mestre?.net).toBe(-79);
    expect(lido?.outCount).toBe(140);
    expect(lido?.inCount).toBe(79);
    expect(resAll.net).toBeLessThan(0);
  });

  it('fornisce la geometria reale OSM in movimento-map.json per tutti gli 11 nodi', () => {
    const mapPath = path.resolve(__dirname, '../../public/data/movimento-map.json');
    const mapData = JSON.parse(readFileSync(mapPath, 'utf8')) as {
      width: number;
      height: number;
      land: number[][][];
      nodes: Record<string, [number, number]>;
    };
    expect(mapData.width).toBeGreaterThan(500);
    expect(mapData.height).toBeGreaterThan(500);
    expect(mapData.land.length).toBeGreaterThan(500);
    for (const node of DEMOGRAPHIC_MOVEMENT.internalFlows.nodes) {
      expect(mapData.nodes[node.id], node.id).toHaveLength(2);
    }
  });
});
