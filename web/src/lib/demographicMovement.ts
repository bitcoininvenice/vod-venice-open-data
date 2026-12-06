import rawMovement from '@/data/comune-movimento-demografico.json';
import { PROVIDERS, providerLicense } from '@/lib/provenance/providers';

export type DemographicZoneKey = 'historicCentre' | 'estuary' | 'mainland' | 'municipality';
export type MigrationOriginKey = 'all' | 'abroad' | 'italy' | 'region' | 'province';

export interface HistoricalBalancePoint {
  year: number;
  births: number;
  deaths: number;
  naturalBalance: number;
  immigrants: number;
  emigrants: number;
  migrationBalance: number;
  totalBalance: number;
}

export interface AgeMigrationZoneSeries {
  immigrants: number[];
  emigrants: number[];
  totalImmigrants: number;
  totalEmigrants: number;
  net: number;
}

export interface FlowNode {
  id: string;
  name: string;
  zone: 'centre' | 'estuary' | 'mainland';
  quarters: number[];
  lat: number;
  lon: number;
}

export interface FlowEdge {
  from: string;
  to: string;
  count: number;
}

export interface InternalFlowYear {
  year: number;
  fileUrl: string;
  totalInterNodeMoves: number;
  withinHistoricCentre: { q1ToQ2: number; q2ToQ1: number };
  edges: FlowEdge[];
}

export interface DemographicMovementDataset {
  generatedAt: string;
  source: string;
  sourceUrl: string;
  license: string;
  files: {
    naturalBalance: string;
    migrationBalance: string;
    immigrantsByAge: string;
    emigrantsByAge: string;
    internalMovesIndex: string;
  };
  balanceYears: number[];
  balances: Record<DemographicZoneKey, HistoricalBalancePoint[]>;
  ageMigration: {
    year: number;
    ageBands: string[];
    byOrigin: Record<MigrationOriginKey, Record<DemographicZoneKey, AgeMigrationZoneSeries>>;
  };
  internalFlows: {
    nodes: FlowNode[];
    years: number[];
    byYear: InternalFlowYear[];
  };
}

const RAW = rawMovement as Omit<DemographicMovementDataset, 'source' | 'license'>;

export const DEMOGRAPHIC_MOVEMENT: DemographicMovementDataset = {
  ...RAW,
  source: PROVIDERS.comuneStatistica.name,
  license: providerLicense('comuneStatistica'),
};

export interface NodeFlowRelation {
  peer: FlowNode;
  outCount: number;
  inCount: number;
  net: number;
  total: number;
}

/**
 * Calcola tutti i collegamenti diretti (uscite, entrate, saldo netto) tra il nodo selezionato
 * e gli altri quartieri/isole del Comune per un determinato anno.
 */
export function relationsForNode(yearData: InternalFlowYear, nodeId: string): {
  totalOut: number;
  totalIn: number;
  net: number;
  relations: NodeFlowRelation[];
} {
  const byPeer = new Map<string, { outCount: number; inCount: number }>();
  for (const e of yearData.edges) {
    if (e.from === nodeId) {
      const cur = byPeer.get(e.to) ?? { outCount: 0, inCount: 0 };
      cur.outCount += e.count;
      byPeer.set(e.to, cur);
    } else if (e.to === nodeId) {
      const cur = byPeer.get(e.from) ?? { outCount: 0, inCount: 0 };
      cur.inCount += e.count;
      byPeer.set(e.from, cur);
    }
  }

  let totalOut = 0;
  let totalIn = 0;
  const relations: NodeFlowRelation[] = [];

  for (const node of DEMOGRAPHIC_MOVEMENT.internalFlows.nodes) {
    if (node.id === nodeId) continue;
    const entry = byPeer.get(node.id) ?? { outCount: 0, inCount: 0 };
    totalOut += entry.outCount;
    totalIn += entry.inCount;
    relations.push({
      peer: node,
      outCount: entry.outCount,
      inCount: entry.inCount,
      net: entry.inCount - entry.outCount,
      total: entry.outCount + entry.inCount,
    });
  }

  relations.sort((a, b) => b.total - a.total);
  return { totalOut, totalIn, net: totalIn - totalOut, relations };
}
