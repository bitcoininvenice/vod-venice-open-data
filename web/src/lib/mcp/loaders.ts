import 'server-only';
import { GET as tideGET } from '@/app/api/tide/route';
import { GET as weatherGET } from '@/app/api/weather/route';
import { GET as windGET } from '@/app/api/wind-field/route';
import { GET as environmentGET } from '@/app/api/environment/route';
import { GET as regionalGET } from '@/app/api/regional-data/route';
import { GET as marineGET } from '@/app/api/marine-sensors/route';
import { GET as stopsGET } from '@/app/api/stops/route';
import { GET as vehiclesGET } from '@/app/api/realtime/vehicles/route';
import { GET as alilagunaGET } from '@/app/api/alilaguna/route';
import { GET as emergencyGET } from '@/app/api/emergency-health/route';
import { GET as cityAssetsGET } from '@/app/api/city-assets/route';
import { GET as veniceAssetsGET } from '@/app/api/venice-assets/route';
import { GET as heritageGET } from '@/app/api/heritage/route';
import { GET as lagoonNetworkGET } from '@/app/api/lagoon-network/route';
import { GET as fiberGET } from '@/app/api/fiber/route';
import { GET as cantieriGET } from '@/app/api/cantieri/route';
import { GET as bdapGET } from '@/app/api/opere-bdap/route';
import { GET as loraGET } from '@/app/api/lora-gateways/route';
import { GET as serviceGET } from '@/app/api/servizio/route';
import { GET as actvNoticesGET } from '@/app/api/avvisi-actv/route';
import { GET as scheduleSpeedGET } from '@/app/api/velocita-orario/route';
import { serverSimulation } from '@/server/sources/simulationServer';
import { lastDeparturesByStop } from '@/lib/lastDepartures';
import { ACTV_STOPS_REFERENCE } from '@/lib/stopsReference';
import { stopLineColors } from '@/lib/lineColors';
import { clock } from '@/lib/tripView';
import { romeDayType, romeTomorrowDayType } from '@/lib/time';
import { GET as ordinancesGET } from '@/app/api/ordinanze/route';
import { GET as sportsGET } from '@/app/api/sports/route';
import { GET as nauticalGET } from '@/app/api/nautical/route';
import { GET as parksGET } from '@/app/api/parks/route';
import { GET as censusGET } from '@/app/api/census/route';
import civiciData from '@/data/osm-civici.json';
import busStopsData from '@/data/actv-bus-stops.json';
import flixbusData from '@/data/flixbus-venezia.json';
import type { FlixTrip } from '@/lib/flixbus';
import { romeToday } from '@/lib/time';
import { GET as healthGET } from '@/app/api/health/route';
import tourism from '@/data/turismo-comuni.json';
import cruscotto from '@/data/cruscotto-comuni.json';
import bdsrData from '@/data/bdsr-cin-veneto.json';
import { RESIDENTS_HISTORY } from '@/lib/residentsHistory';
import { DEMOGRAPHIC_MOVEMENT } from '@/lib/demographicMovement';
import { getAnprResidents } from '@/server/sources/anprResidents';
import { DAME_CATEGORIES, DAME_SERVICES } from '@/lib/dameServices';
import {
  ACCESS_FEE_2027_MONTHS,
  ACCESS_FEE_2027_TOTAL_DAYS,
  ACCESS_FEE_EARLY_ADVANCE_DAYS,
  ACCESS_FEE_FINE_MAX_EUR,
  ACCESS_FEE_FINE_MIN_EUR,
  ACCESS_FEE_HISTORY_DAYS,
  ACCESS_FEE_HOURS,
  ACCESS_FEE_MIN_AGE,
  ACCESS_FEE_OFFICIAL_URL,
  ACCESS_FEE_PAY_URL,
  ACCESS_FEE_PRICE_EARLY_EUR,
  ACCESS_FEE_PRICE_LATE_EUR,
  ACCESS_FEE_YEAR,
  toIsoDate,
} from '@/lib/accessFeeCalendar';
import { SITE_URL } from '@/lib/site';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { canalLengthMeters } from '@/lib/lagoonNetwork';
import { fiberCellBounds, fiberOperators } from '@/lib/fiber';
import { GET as fuelGET } from '@/app/api/carburanti/route';
import { BUILDINGS_AUDIT_STATS, BUILDINGS_URL } from '@/lib/buildings-data';
import { CPSM_HISTORICAL_EXCEPTIONAL_TIDES } from '@/lib/historicalTides';
import { GRID } from '@/lib/simulation-data';
import type { RawBuildingItem } from '@/components/map/buildingsLayer';

let cachedBuildingsPromise: Promise<LoadedDataset> | null = null;

function epochLabelForYear(y?: number): string | null {
  if (!y || y <= 0) return null;
  if (y < 1400) return 'pre-1400 (Origini–Trecento)';
  if (y < 1600) return '1400–1599 (Rinascimento)';
  if (y < 1800) return '1600–1799 (Barocco–Settecento)';
  if (y < 1900) return '1800–1899 (Ottocento)';
  if (y < 1950) return '1900–1949 (Primo Novecento)';
  return 'post-1950 (Secondo Novecento–Oggi)';
}

/**
 * Per ogni dataset del catalogo MCP: richiama l'endpoint del sito (stessa cache, stessa logica)
 * ed estrae l'elenco delle voci. Nessuna fonte viene interrogata in modo diverso dal sito.
 */
export interface LoadedDataset {
  items: Record<string, unknown>[];
  meta?: Record<string, unknown>;
}

type Json = Record<string, unknown> & { data?: unknown; meta?: unknown };
type Row = Record<string, unknown>;

async function read(res: Response | Promise<Response>): Promise<Json> {
  return (await (await res).json()) as Json;
}

const asRows = (v: unknown): Row[] => (Array.isArray(v) ? (v as Row[]) : []);
const field = (o: unknown, k: string): unknown => (o && typeof o === 'object' ? (o as Row)[k] : undefined);

const MARKER_NAMES: Record<number, string> = { 1: 'briccola', 2: 'palo', 3: 'segnale', 4: 'boa', 5: 'fanale' };
const FIBER_TECH: Record<number, string> = { 3: 'FTTH', 2: 'FTTC', 1: 'ADSL' };

export const MCP_LOADERS: Record<string, () => Promise<LoadedDataset>> = {
  tide: async () => {
    const j = await read(tideGET());
    const d = (j.data ?? {}) as Row;
    return {
      items: asRows(d.stations),
      meta: {
        reference: d.reference,
        category: d.category,
        trend: d.trend,
        forecast: d.forecast,
        moseGates: asRows(d.moseGates).length,
        historicalExceptionalTides: CPSM_HISTORICAL_EXCEPTIONAL_TIDES,
        sources: j.meta,
      },
    };
  },
  weather_stations: async () => {
    const j = await read(weatherGET());
    // La temperatura del centro storico va nel contesto: è la risposta a "che temperatura c'è a Venezia?"
    return { items: asRows(field(j.data, 'windStations')), meta: { ...(j.meta as Row), cityTemp: field(j.data, 'cityTemp') ?? null } };
  },
  wind_forecast: async () => {
    const j = await read(windGET());
    const f = j.data as { lon0: number; lat0: number; dLon: number; dLat: number; nx: number; ny: number; u: number[]; v: number[]; validTime: string } | null;
    if (!f) return { items: [], meta: { note: 'Previsione non disponibile in questo momento' } };
    const items: Row[] = [];
    for (let j2 = 0; j2 < f.ny; j2++) {
      for (let i = 0; i < f.nx; i++) {
        const k = j2 * f.nx + i;
        const speed = Math.hypot(f.u[k], f.v[k]);
        // direzione meteorologica: da dove soffia
        const fromDeg = Math.round(((Math.atan2(-f.u[k], -f.v[k]) * 180) / Math.PI + 360) % 360);
        items.push({ lat: +(f.lat0 + j2 * f.dLat).toFixed(3), lon: +(f.lon0 + i * f.dLon).toFixed(3), speedKmh: Math.round(speed * 3.6), fromDirectionDeg: fromDeg });
      }
    }
    return { items, meta: { validTime: f.validTime } };
  },
  air_quality: async () => {
    const j = await read(environmentGET());
    return { items: asRows(field(j.data, 'airStations')), meta: { euLimits: field(j.data, 'euLimits'), ...(j.meta as Row) } };
  },
  pollen: async () => {
    const j = await read(regionalGET());
    return { items: asRows(field(j.data, 'pollenStations')), meta: { forecast: j.pollenSource, measured: j.pollenMeasuredSource } };
  },
  lagoon_probes: async () => {
    const j = await read(regionalGET());
    return { items: asRows(field(j.data, 'waterQuality')), meta: j.waterQualitySource as Row };
  },
  marine_platform: async () => {
    const j = await read(marineGET());
    return { items: asRows(field(j.data, 'oceanStations')), meta: j.meta as Row };
  },
  public_transport_stops: async () => {
    const j = await read(stopsGET(new Request('http://vod.local/api/stops')));
    // accanto a lines, i colori ufficiali delle linee (GTFS ACTV: route_color e route_text_color, testo leggibile)
    return { items: asRows(j.data).map((s) => (Array.isArray(s.lines) ? { ...s, lineColors: stopLineColors(s.lines as string[], s.mode as string) } : s)) };
  },
  flixbus: async () => {
    const today = romeToday().replace(/-/g, '');
    const hhmm = (ymd: string, s: number) =>
      new Date(Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(4, 6)) - 1, Number(ymd.slice(6, 8))) + s * 1000).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
    const items: Row[] = [];
    for (const t of flixbusData.trips as unknown as FlixTrip[]) {
      // la data UTC di servizio può essere il giorno prima per le corse notturne: basta che una data sia oggi o ieri
      const ymd = t.dates.find((d) => d === today);
      if (!ymd) continue;
      items.push({ line: t.line, route: t.name, from: t.from, to: t.to, veniceStops: t.stops.filter((s) => s[4]).map((s) => ({ stop: s[3], arrival: hhmm(ymd, s[1]), departure: hhmm(ymd, s[2]) })) });
    }
    return { items, meta: { source: flixbusData.source, license: flixbusData.license, attribution: flixbusData.attribution, generatedAt: flixbusData.generatedAt } };
  },
  bus_stops: async () => ({ items: asRows(busStopsData.stops), meta: { source: busStopsData.source, license: busStopsData.license, generatedAt: busStopsData.generatedAt } }),
  realtime_vehicles: async () => {
    const j = await read(vehiclesGET());
    // solo ACTV: i bus Busitalia arrivano da BusOne, le cui condizioni non coprono la ridistribuzione via MCP
    const actv = asRows(j.data).filter((v) => v.operator !== 'Busitalia Veneto');
    const meta = { ...(j.meta as Row) };
    delete meta.busitaliaSource;
    return { items: actv, meta };
  },
  alilaguna_boats: async () => {
    const j = await read(alilagunaGET());
    return { items: asRows(j.boats), meta: { ...(j.metadata as Row), stops: asRows(j.stops).length } };
  },
  // Navi (aisstream.io) e voli (OpenSky) non sono esposti via MCP: i termini delle fonti non prevedono
  // la ridistribuzione a terzi. Restano visibili solo nella mappa di VOD.
  pharmacies: async () => {
    const j = await read(emergencyGET());
    return { items: asRows(field(j.data, 'pharmacies')), meta: { dutyRota: 'https://www.aulss3.veneto.it/Farmacie-di-turno' } };
  },
  defibrillators: async () => {
    const j = await read(emergencyGET());
    return { items: asRows(field(j.data, 'dae')), meta: j.meta as Row };
  },
  drinking_fountains: async () => ({ items: asRows((await read(cityAssetsGET())).fountains) }),
  recycling_centres: async () => ({ items: asRows((await read(cityAssetsGET())).recyclingCentres) }),
  libraries: async () => ({ items: asRows((await read(cityAssetsGET())).libraries) }),
  wifi_venues: async () => ({ items: asRows((await read(cityAssetsGET())).wifiVenues) }),
  parkings: async () => ({ items: asRows((await read(cityAssetsGET())).parkings) }),
  ev_charging: async () => ({ items: asRows(field((await read(veniceAssetsGET())).data, 'evCharging')) }),
  wifi_hotspots: async () => ({ items: asRows(field((await read(veniceAssetsGET())).data, 'wifiHotspots')) }),
  monumental_trees: async () => ({ items: asRows(field((await read(veniceAssetsGET())).data, 'urbanTrees')) }),
  wellheads: async () => ({ items: asRows(field((await read(heritageGET())).data, 'wells')) }),
  channel_markers: async () => {
    const j = await read(lagoonNetworkGET());
    const markers = asRows(field(j.data, 'markers')) as unknown as number[][];
    return {
      items: markers.map(([lon, lat, kind, id]) => ({ type: MARKER_NAMES[kind] ?? 'segnale', lat, lon, osmUrl: `https://www.openstreetmap.org/node/${id}` })),
      meta: { counts: field(j.data, 'counts'), note: field(j.meta, 'note') },
    };
  },
  canals: async () => {
    const j = await read(lagoonNetworkGET());
    const canals = asRows(field(j.data, 'canals')) as unknown as Array<{ id: number; name: string | null; coords: [number, number][] }>;
    return {
      items: canals.map((c) => {
        const mid = c.coords[Math.floor(c.coords.length / 2)];
        return { name: c.name, lengthMeters: Math.round(canalLengthMeters(c.coords)), lat: mid[1], lon: mid[0], osmUrl: `https://www.openstreetmap.org/way/${c.id}` };
      }),
    };
  },
  fiber_coverage: async () => {
    const j = await read(fiberGET());
    const ds = j.data as { origin: [number, number]; cellDeg: [number, number]; cells: [number, number, number, number][]; dataDate: string };
    return {
      items: ds.cells.map(([i, k, cls, ops]) => {
        const b = fiberCellBounds(ds, i, k);
        return { technology: FIBER_TECH[cls], ftthOperators: fiberOperators(ops), lat: +((b.lat0 + b.lat1) / 2).toFixed(5), lon: +((b.lon0 + b.lon1) / 2).toFixed(5) };
      }),
      meta: { dataDate: ds.dataDate, attribution: field(j.meta, 'attribution') },
    };
  },
  public_works: async () => {
    const j = await read(cantieriGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  nautical: async () => {
    const j = await read(nauticalGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  parks: async () => {
    const j = await read(parksGET());
    // I perimetri restano fuori: per le domande bastano nome, tipo, superficie e posizione del centro
    return { items: asRows(j.data).map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'rings'))), meta: j.meta as Row };
  },
  sports: async () => {
    const j = await read(sportsGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  actv_notices: async () => {
    const j = await read(actvNoticesGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  service_now: async () => {
    const j = await read(serviceGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  last_departures: async () => {
    const sim = await serverSimulation();
    if (!sim) return { items: [], meta: { error: 'orario non disponibile' } };
    const day = romeDayType();
    const items: Row[] = [];
    for (const [i, list] of lastDeparturesByStop(sim.model, ACTV_STOPS_REFERENCE, day, romeTomorrowDayType())) {
      const s = ACTV_STOPS_REFERENCE[i];
      for (const d of list) items.push({ stop: s.name, lat: s.lat, lon: s.lon, line: d.line, headsign: d.headsign, seconds: d.time, time: clock(d.time), afterMidnight: d.time >= 86400 });
    }
    return { items, meta: { dayType: day, source: 'Orario ufficiale ACTV (GTFS)' } };
  },
  schedule_speed: async () => {
    const j = await read(scheduleSpeedGET());
    // i tracciati restano fuori: per le domande bastano linea, tratto e tempi
    return { items: asRows(j.data).map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => k !== 'path'))), meta: { ...(j.meta as Row), summary: j.summary } };
  },
  city_orders: async () => {
    const j = await read(ordinancesGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  fuel_prices: async () => {
    const j = await read(fuelGET());
    return { items: asRows(j.data), meta: { ...(j.meta as Row), summary: j.summary } };
  },
  lora_gateways: async () => {
    const j = await read(loraGET());
    return { items: asRows(j.data), meta: j.meta as Row };
  },
  public_works_bdap: async () => {
    const j = await read(bdapGET());
    return { items: asRows(j.data), meta: { ...(j.meta as Row), summary: j.summary } };
  },
  house_numbers: async () => {
    const civici = civiciData.civici as unknown as Record<string, [number, string, number, number][]>;
    const items: Row[] = Object.entries(civici).flatMap(([sestiere, rows]) =>
      rows.map(([n, l, lon, lat]) => ({ label: `${sestiere} ${n}${l ? ` ${l}` : ''}`, sestiere, number: n, letter: l || null, lat, lon })),
    );
    return { items, meta: { source: civiciData.source, license: civiciData.license, attribution: civiciData.attribution, generatedAt: civiciData.generatedAt, coverage: civiciData.counts, note: civiciData.note } };
  },
  census: async () => {
    const j = await read(censusGET());
    const d = j.data as { city: Row; historicCentre: Row; municipalities: Row[]; sestieri: Row[]; islands: Row[] };
    // Una riga per zona, con il livello (comune, municipalità, centro storico, sestiere, isola)
    const items: Row[] = [
      { level: 'comune', name: 'Comune di Venezia', ...d.city },
      ...d.municipalities.map((r) => ({ level: 'municipalità', ...r })),
      { level: 'centro storico', name: 'Centro storico (sei sestieri)', ...d.historicCentre },
      ...d.sestieri.map((r) => ({ level: 'sestiere', ...r })),
      ...d.islands.map((r) => ({ level: 'isola', ...r })),
    ];
    return { items, meta: j.meta as Row };
  },
  residents_history: async () => {
    const years = RESIDENTS_HISTORY.localityYears;
    const toAnnualMap = (series: number[]) =>
      Object.fromEntries(years.map((y, idx) => [String(y), series[idx] ?? 0]));

    const items: Row[] = [
      ...RESIDENTS_HISTORY.sestieri.map((s) => ({
        recordType: 'sestiere',
        zone: 'Centro Storico',
        id: s.id,
        name: s.name,
        quarter: s.quarter,
        year: RESIDENTS_HISTORY.referenceYear,
        residents: s.latest,
        previousYearResidents: s.previous,
        residents2001: s.first,
        delta1y: s.delta1y,
        deltaSince2001: s.deltaSinceStart,
        deltaSince2001Pct: s.deltaSinceStartPct,
        annualSeries: toAnnualMap(s.series),
      })),
      ...RESIDENTS_HISTORY.estuaryIslands.map((e) => ({
        recordType: 'isola',
        zone: 'Estuario',
        id: e.id,
        name: e.name,
        quarter: e.quarter,
        year: RESIDENTS_HISTORY.referenceYear,
        residents: e.latest,
        previousYearResidents: e.previous,
        residents2001: e.first,
        delta1y: e.delta1y,
        deltaSince2001: e.deltaSinceStart,
        deltaSince2001Pct: e.deltaSinceStartPct,
        annualSeries: toAnnualMap(e.series),
      })),
      ...RESIDENTS_HISTORY.history.map((h) => ({
        recordType: 'serie_storica',
        name: `Serie storica ${h.year}`,
        year: h.year,
        historicCentre: h.historicCentre,
        estuary: h.estuary,
        mainland: h.mainland,
        municipality: h.municipality,
      })),
    ];

    return {
      items,
      meta: {
        referenceYear: RESIDENTS_HISTORY.referenceYear,
        referenceDate: RESIDENTS_HISTORY.referenceDate,
        latest: RESIDENTS_HISTORY.latest,
        peak: RESIDENTS_HISTORY.peak,
        minorIslandsQ1Q2: RESIDENTS_HISTORY.minorIslands,
        source: RESIDENTS_HISTORY.source,
        sourceUrl: RESIDENTS_HISTORY.sourceUrl,
        license: RESIDENTS_HISTORY.license,
        vodUrl: `${SITE_URL}/residenti`,
      },
    };
  },
  anpr_residents: async () => {
    const data = await getAnprResidents();
    const year = Number(data.date.slice(0, 4)) || RESIDENTS_HISTORY.referenceYear;
    const items: Row[] = [
      ...data.monthlyHistory.map((m) => ({
        recordType: 'bilancio_mensile_comune',
        name: `Bilancio ufficiale Comune ${m.ym}`,
        endDate: m.endDate,
        year: m.year,
        month: m.month,
        ym: m.ym,
        historicCentre: m.historicCentre,
        deltaHistoricCentre: m.deltaHistoricCentre,
        estuary: m.estuary,
        mainland: m.mainland,
        municipality: m.municipality,
        q1: m.q1,
        q2: m.q2,
        flows: m.flows,
        fileUrl: m.fileUrl,
      })),
      ...data.metropolitanMunicipalities.map((m) => ({
        recordType: 'comune_giornaliero',
        date: data.date,
        year,
        istatCode: m.istatCode,
        name: m.name,
        residents: m.residents,
      })),
      ...data.monthlySeries.map((p) => ({
        recordType: 'venezia_mensile',
        name: `Venezia ANPR ${p.ym}`,
        istatCode: data.venice.istatCode,
        year: p.year,
        month: p.month,
        ym: p.ym,
        residents: p.residents,
      })),
    ];

    return {
      items,
      meta: {
        date: data.date,
        venice: data.venice,
        latestMonthlyOfficial: data.latestMonthly,
        historicCentreEstimate: data.estimate,
        source: data.meta.source,
        sourceUrl: data.meta.sourceUrl,
        monthlySourceUrl: data.meta.monthlySourceUrl,
        license: data.meta.license,
        live: data.meta.live,
        monthlyLive: data.meta.monthlyLive,
        updateSchedule: data.meta.updateSchedule,
        caveat: data.meta.caveat,
        vodUrl: `${SITE_URL}/residenti`,
      },
    };
  },
  demographic_movement: async () => {
    const nodeNames = Object.fromEntries(
      DEMOGRAPHIC_MOVEMENT.internalFlows.nodes.map((n) => [n.id, n.name]),
    );
    const latestInternal =
      DEMOGRAPHIC_MOVEMENT.internalFlows.byYear[DEMOGRAPHIC_MOVEMENT.internalFlows.byYear.length - 1];

    const items: Row[] = [
      ...(latestInternal
        ? latestInternal.edges.map((e) => ({
            recordType: 'flusso_interno',
            year: latestInternal.year,
            fromId: e.from,
            from: nodeNames[e.from] ?? e.from,
            toId: e.to,
            to: nodeNames[e.to] ?? e.to,
            name: `${nodeNames[e.from] ?? e.from} -> ${nodeNames[e.to] ?? e.to}`,
            residents: e.count,
            male: e.m,
            female: e.f,
          }))
        : []),
      ...(['historicCentre', 'estuary', 'mainland', 'municipality'] as const).flatMap((zone) =>
        DEMOGRAPHIC_MOVEMENT.balances[zone].map((b) => ({
          recordType: 'saldo_annuale',
          zone,
          name: `${zone} ${b.year}`,
          year: b.year,
          births: b.births,
          deaths: b.deaths,
          naturalBalance: b.naturalBalance,
          immigrants: b.immigrants,
          emigrants: b.emigrants,
          migrationBalance: b.migrationBalance,
          totalBalance: b.totalBalance,
        })),
      ),
    ];

    return {
      items,
      meta: {
        source: DEMOGRAPHIC_MOVEMENT.source,
        sourceUrl: DEMOGRAPHIC_MOVEMENT.sourceUrl,
        license: DEMOGRAPHIC_MOVEMENT.license,
        balanceYears: DEMOGRAPHIC_MOVEMENT.balanceYears,
        internalFlowYears: DEMOGRAPHIC_MOVEMENT.internalFlows.years,
        ageMigration: DEMOGRAPHIC_MOVEMENT.ageMigration,
        vodUrl: `${SITE_URL}/residenti`,
      },
    };
  },
  tourism: async () => ({ items: tourism.comuni as unknown as Row[], meta: { year: tourism.tourismYear, populationDate: tourism.populationDate, source: tourism.source } }),
  accommodations: async () => {
    const j = await read(regionalGET());
    return {
      items: asRows(field(j.data, 'accommodations')),
      meta: {
        ...(j.accommodationsSource as Row),
        summary: field(j.data, 'accommodationsSummary'),
      },
    };
  },
  bdsr_cin: async () => ({
    items: bdsrData.metropolitanMunicipalities as unknown as Row[],
    meta: {
      metadata: bdsrData.metadata,
      venetoRegion: bdsrData.venetoRegion,
      veneziaMunicipality: bdsrData.veneziaMunicipality,
    },
  }),
  municipal_profile: async () => ({
    items: cruscotto.comuni as unknown as Row[],
    meta: { source: cruscotto.source, sourceUrl: cruscotto.sourceUrl, license: cruscotto.license, retrievedAt: cruscotto.generatedAt },
  }),
  buildings: async () => {
    cachedBuildingsPromise ??= readFile(path.join(process.cwd(), 'public', BUILDINGS_URL), 'utf8').then((rawText) => {
      const parsed = JSON.parse(rawText) as { buildings?: RawBuildingItem[]; audit?: Row };
      const rawItems = parsed.buildings ?? [];
      const [LON0, LON1, LAT0, LAT1] = GRID.frame;
      const items: Row[] = [];
      for (const b of rawItems) {
        // Espone tutti gli edifici catalogati (con nome, data storica, autore '900 o QID Wikidata)
        if (!b.n && !b.y && !b.cy && !b.ar && !b.w) continue;
        const firstRing = b.r?.[0];
        let cx = 0;
        let cy = 0;
        if (firstRing && firstRing.length >= 2) {
          let x = 0;
          let y = 0;
          let count = 0;
          for (let i = 0; i < firstRing.length; i += 2) {
            x += firstRing[i];
            y += firstRing[i + 1];
            cx += x / 10;
            cy += y / 10;
            count++;
          }
          if (count > 0) {
            cx /= count;
            cy /= count;
          }
        }
        const lon = +(LON0 + (cx / GRID.W) * (LON1 - LON0)).toFixed(5);
        const lat = +(LAT1 - (cy / GRID.H) * (LAT1 - LAT0)).toFixed(5);
        items.push({
          name: b.n ?? null,
          sestiere: b.s ?? null,
          category: b.c ?? 'residential',
          year: b.y && b.y > 0 ? b.y : null,
          yearPrecision: b.yp ?? null,
          yearSource: b.ys ?? null,
          epoch: epochLabelForYear(b.y ?? b.cy),
          architect: b.ar ?? null,
          contemporaryYear: b.cy && b.cy > 0 ? b.cy : null,
          contemporaryType: b.ct ?? null,
          contemporarySource: b.cs ?? null,
          style: b.st ?? null,
          levels: b.l && b.l > 0 ? b.l : null,
          heightM: b.h && b.h > 0 ? b.h : null,
          wikidataId: b.w ?? null,
          lat,
          lon,
        });
      }
      return {
        items,
        meta: {
          audit: parsed.audit ?? BUILDINGS_AUDIT_STATS,
          note: 'Voci catalogate con nome, anno di costruzione o progettista. Nel riepilogo audit figurano anche i corpi di fabbrica residenziali anonimi privi di datazione in open data.',
        },
      };
    });
    return cachedBuildingsPromise;
  },
  domandime_services: async () => {
    const categoryById = new Map(DAME_CATEGORIES.map((c) => [c.id, c]));
    const items: Row[] = DAME_SERVICES.map((svc) => {
      const cat = categoryById.get(svc.category);
      return {
        id: svc.id,
        name: svc.titleIt,
        titleEn: svc.titleEn,
        officialTitle: svc.officialTitle ?? null,
        category: svc.category,
        categoryLabelIt: cat?.labelIt ?? svc.category,
        categoryLabelEn: cat?.labelEn ?? svc.category,
        provider: svc.provider,
        kind: svc.kind,
        spidRequired: svc.spid,
        featured: Boolean(svc.featured),
        summaryIt: svc.summaryIt,
        summaryEn: svc.summaryEn,
        synonyms: svc.synonyms.join(', '),
        phone: svc.phone ?? null,
        url: svc.url,
        vodHref: svc.vodHref ? `${SITE_URL}${svc.vodHref}` : null,
      };
    });
    return {
      items,
      meta: {
        totalServices: DAME_SERVICES.length,
        categories: DAME_CATEGORIES.map((c) => ({ id: c.id, labelIt: c.labelIt, labelEn: c.labelEn })),
        callCenterUnico: '041 041 (tutti i giorni 08:00–18:00)',
        vodUrl: `${SITE_URL}/domandime`,
      },
    };
  },
  access_fee_calendar: async () => {
    const items: Row[] = ACCESS_FEE_2027_MONTHS.flatMap((m) =>
      m.days.map((day) => {
        const isoDate = toIsoDate(ACCESS_FEE_YEAR, m.month, day);
        const holiday = m.holidays[day];
        return {
          date: isoDate,
          year: ACCESS_FEE_YEAR,
          month: m.month,
          monthIt: m.nameIt,
          monthEn: m.nameEn,
          day,
          hours: ACCESS_FEE_HOURS,
          isHoliday: Boolean(holiday),
          holidayIt: holiday?.it ?? null,
          holidayEn: holiday?.en ?? null,
          priceEarlyEur: ACCESS_FEE_PRICE_EARLY_EUR,
          priceLateEur: ACCESS_FEE_PRICE_LATE_EUR,
        };
      }),
    );
    return {
      items,
      meta: {
        year: ACCESS_FEE_YEAR,
        totalDays: ACCESS_FEE_2027_TOTAL_DAYS,
        hours: ACCESS_FEE_HOURS,
        tariffs: {
          earlyEur: ACCESS_FEE_PRICE_EARLY_EUR,
          earlyAdvanceDays: ACCESS_FEE_EARLY_ADVANCE_DAYS,
          lateEur: ACCESS_FEE_PRICE_LATE_EUR,
          underAgeFree: ACCESS_FEE_MIN_AGE,
          fineMinEur: ACCESS_FEE_FINE_MIN_EUR,
          fineMaxEur: ACCESS_FEE_FINE_MAX_EUR,
        },
        historyDays: ACCESS_FEE_HISTORY_DAYS,
        officialUrl: ACCESS_FEE_OFFICIAL_URL,
        paymentUrl: ACCESS_FEE_PAY_URL,
        vodUrl: `${SITE_URL}/contributo-accesso`,
      },
    };
  },
  sources_status: async () => {
    const j = await read(healthGET());
    return { items: asRows(j.sources), meta: { status: j.status, checkedAt: j.checkedAt } };
  },
};
