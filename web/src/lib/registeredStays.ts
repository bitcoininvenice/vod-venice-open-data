/**
 * Strutture ricettive registrate nel Comune di Venezia (GeoIDS del Comune, imposta di soggiorno), da
 * pipeline/import_geoids.py. Le attività d'impresa (alberghi, campeggi, agriturismi…) sono punti; strutture
 * complementari e locazioni turistiche, spesso case di privati, solo conteggi su celle da ~100 m e per zona.
 */
export type StayKind = 'hotel' | 'openAir' | 'agritourism' | 'other' | 'complementary' | 'touristRental';
export const BUSINESS_STAY_KINDS = ['hotel', 'openAir', 'agritourism', 'other'] as const;
export const PRIVATE_STAY_KINDS = ['complementary', 'touristRental'] as const;

export interface RegisteredBusiness {
  lon: number;
  lat: number;
  kind: (typeof BUSINESS_STAY_KINDS)[number];
  /** tipologia del Comune (es. «ALBERGHI-ALBERGHI DIFFUSI») */
  category: string | null;
  name: string | null;
  /** ragione sociale, solo se è una società o un ente */
  company: string | null;
  /** stelle o leoni */
  classification: string | null;
  address: string | null;
  rooms: number;
  beds: number;
  municipality: string;
}

export interface RegisteredStayZone {
  municipality: string;
  /** zona dell'imposta di soggiorno */
  taxZone: string | null;
  taxReductionPct: number;
  byKind: Partial<Record<StayKind, number>>;
  beds: Partial<Record<StayKind, number>>;
  rooms: Partial<Record<StayKind, number>>;
}

export interface RegisteredStaysData {
  generatedAt: string;
  extractedAt: string;
  source: string;
  sourceUrl: string;
  license: string;
  attribution: string;
  note: string;
  total: number;
  byKind: Partial<Record<StayKind, number>>;
  bedsByKind: Partial<Record<StayKind, number>>;
  zones: RegisteredStayZone[];
  origin: [number, number];
  cellDeg: [number, number];
  /** [i, j, strutture, letti, stanze] di strutture complementari e locazioni turistiche */
  privateCells: [number, number, number, number, number][];
  businesses: RegisteredBusiness[];
}

export const STAY_COLORS: Record<(typeof BUSINESS_STAY_KINDS)[number], string> = {
  hotel: '#e11d48',
  openAir: '#16a34a',
  agritourism: '#ca8a04',
  other: '#7c3aed',
};

/** Riquadro di una cella della griglia */
export function stayCellBounds(ds: Pick<RegisteredStaysData, 'origin' | 'cellDeg'>, i: number, j: number) {
  const lon0 = ds.origin[0] + i * ds.cellDeg[0];
  const lat0 = ds.origin[1] + j * ds.cellDeg[1];
  return { lon0, lat0, lon1: lon0 + ds.cellDeg[0], lat1: lat0 + ds.cellDeg[1] };
}

/** Somma per tipo: strutture e letti, per le metriche */
export function staysTotals(ds: Pick<RegisteredStaysData, 'byKind' | 'bedsByKind'>) {
  const sum = (r: Partial<Record<StayKind, number>>, kinds: readonly StayKind[]) => kinds.reduce((a, k) => a + (r[k] ?? 0), 0);
  return {
    businesses: sum(ds.byKind, BUSINESS_STAY_KINDS),
    businessBeds: sum(ds.bedsByKind, BUSINESS_STAY_KINDS),
    privateStays: sum(ds.byKind, PRIVATE_STAY_KINDS),
    privateBeds: sum(ds.bedsByKind, PRIVATE_STAY_KINDS),
  };
}

export type MacroZoneKey = 'historicCentre' | 'estuary' | 'mainland' | 'municipality';

export interface BedsPerResidentRow {
  key: MacroZoneKey;
  residents: number;
  totalBeds: number;
  lbtBeds: number;
  otherBeds: number;
  bedsPerResident: number;
  lbtBedsPerResident: number;
  lbtSharePct: number;
}

/**
 * Incrocia i posti letto ufficiali GeoIDS (per fascia tariffaria imposta di soggiorno)
 * con i residenti ufficiali dell'Anagrafe del Comune di Venezia per macro-zona.
 */
export function computeBedsPerResident(
  zones: RegisteredStayZone[],
  residents: { historicCentre: number; estuary: number; mainland: number; municipality: number },
): BedsPerResidentRow[] {
  const allKinds: readonly StayKind[] = [...BUSINESS_STAY_KINDS, ...PRIVATE_STAY_KINDS];
  const sums: Record<'historicCentre' | 'estuary' | 'mainland', { total: number; lbt: number }> = {
    historicCentre: { total: 0, lbt: 0 },
    estuary: { total: 0, lbt: 0 },
    mainland: { total: 0, lbt: 0 },
  };

  for (const z of zones) {
    const tot = allKinds.reduce((acc, k) => acc + (z.beds[k] ?? 0), 0);
    const lbt = z.beds.touristRental ?? 0;
    const tz = (z.taxZone ?? '').toUpperCase();
    const bucket = tz.includes('CENTRO STORICO')
      ? 'historicCentre'
      : tz.includes('TERRAFERMA')
        ? 'mainland'
        : 'estuary';
    sums[bucket].total += tot;
    sums[bucket].lbt += lbt;
  }

  const build = (key: MacroZoneKey, totalBeds: number, lbtBeds: number, res: number): BedsPerResidentRow => ({
    key,
    residents: res,
    totalBeds,
    lbtBeds,
    otherBeds: Math.max(0, totalBeds - lbtBeds),
    bedsPerResident: res > 0 ? totalBeds / res : 0,
    lbtBedsPerResident: res > 0 ? lbtBeds / res : 0,
    lbtSharePct: totalBeds > 0 ? (lbtBeds / totalBeds) * 100 : 0,
  });

  const totAll = sums.historicCentre.total + sums.estuary.total + sums.mainland.total;
  const lbtAll = sums.historicCentre.lbt + sums.estuary.lbt + sums.mainland.lbt;

  return [
    build('historicCentre', sums.historicCentre.total, sums.historicCentre.lbt, residents.historicCentre),
    build('estuary', sums.estuary.total, sums.estuary.lbt, residents.estuary),
    build('mainland', sums.mainland.total, sums.mainland.lbt, residents.mainland),
    build('municipality', totAll, lbtAll, residents.municipality),
  ];
}
