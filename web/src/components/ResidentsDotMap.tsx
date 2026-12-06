'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Minus, Pause, Play, Plus, RotateCcw, Sparkles, User } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  RESIDENTS_HISTORY,
  colorForSestiere,
  type ResidentsMapScope,
  type ResidentsSestiereSeries,
  type ResidentsYearPoint,
} from '@/lib/residentsHistory';
import { formatIsoDateShort, formatYearMonth } from '@/lib/anprResidents';

export interface ResidentsMapViewData {
  width: number;
  height: number;
  exit: [number, number];
  islands: number[][][];
  zones: Record<string, { label: [number, number]; dots: number[] }>;
}

export interface ResidentsMapPayload {
  residentsPerPerson: number;
  centre: ResidentsMapViewData;
  lagoon: ResidentsMapViewData;
}

type DensityMode = '1to10' | '1to100';

interface Traveler {
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  startMs: number;
  durationMs: number;
  kind: 'leave' | 'arrive';
  zoneId: string;
}

const MAP_URL = '/data/residenti-map.json?v=3';
const CANVAS_W = 1000;
const CANVAS_H = 660;
const UNIFIED_CENTRE_COLOR = '#38bdf8';
const UNIFIED_ESTUARY_COLOR = '#2dd4bf';
const LEAVE_COLOR = '#fb7185';
const ARRIVE_COLOR = '#34d399';
const MAX_TRAVELERS_PER_STEP = 160;
const TRANSITION_MS = 780;
const UNIT_DOTS = 10;
const MIN_ZOOM = 1;
const MAX_ZOOM = 5;

let cachedPayload: ResidentsMapPayload | null = null;
let inflightPromise: Promise<ResidentsMapPayload> | null = null;

function loadResidentsMap(): Promise<ResidentsMapPayload> {
  if (cachedPayload) return Promise.resolve(cachedPayload);
  if (!inflightPromise) {
    inflightPromise = fetch(MAP_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<ResidentsMapPayload>;
      })
      .then((data) => {
        cachedPayload = data;
        return data;
      })
      .catch((err) => {
        inflightPromise = null;
        throw err;
      });
  }
  return inflightPromise;
}

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener?.('change', onChange);
  return () => mq.removeEventListener?.('change', onChange);
}

function getReducedMotion(): boolean {
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function getServerReducedMotion(): boolean {
  return false;
}

/**
 * Genera in memoria (una sola volta per zona) il pool 1:10 deterministico
 * espandendo gli edifici reali con micro-dispersione e ordine già mescolato.
 */
const oneToTenCache = new Map<string, Float32Array>();

function getOneToTenPool(
  scope: ResidentsMapScope,
  zoneId: string,
  anchors: number[],
  neededCount: number,
  width: number,
  height: number,
): Float32Array {
  const key = `${scope}:${zoneId}`;
  const existing = oneToTenCache.get(key);
  if (existing && existing.length >= neededCount * 2) return existing;

  const anchorCount = Math.floor(anchors.length / 2);
  if (anchorCount === 0) return new Float32Array(0);

  const count = Math.max(neededCount, existing ? existing.length / 2 : 0);
  const out = new Float32Array(count * 2);
  const spread = scope === 'centre' ? 4.8 : 2.1;

  let seed = 2166136261;
  for (let c = 0; c < key.length; c++) {
    seed = Math.imul(seed ^ key.charCodeAt(c), 16777619);
  }
  const nextRand = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  for (let i = 0; i < count; i++) {
    const aIdx = (Math.imul(i + 1, 2654435761) >>> 0) % anchorCount;
    const ax = anchors[aIdx * 2];
    const ay = anchors[aIdx * 2 + 1];
    const jx = (nextRand() + nextRand() - 1) * spread;
    const jy = (nextRand() + nextRand() - 1) * spread;
    out[i * 2] = Math.max(3, Math.min(width - 3, ax + jx));
    out[i * 2 + 1] = Math.max(3, Math.min(height - 3, ay + jy));
  }

  oneToTenCache.set(key, out);
  return out;
}

/** Prerenderizza uno sprite nitido di figura stilizzata (testa + spalle) per la modalità 1:100. */
const spriteCache = new Map<string, HTMLCanvasElement>();

function getPersonSprite(color: string, outline: string, scalePx: number, dpr: number): HTMLCanvasElement {
  const key = `${color}|${outline}|${scalePx}|${dpr}`;
  const cached = spriteCache.get(key);
  if (cached) return cached;

  const w = Math.ceil(scalePx * 1.15);
  const h = Math.ceil(scalePx * 1.45);
  const c = document.createElement('canvas');
  c.width = Math.max(4, Math.round(w * dpr));
  c.height = Math.max(4, Math.round(h * dpr));
  const g = c.getContext('2d');
  if (g) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cx = w / 2;
    const headR = scalePx * 0.23;
    const headY = headR + 1.2;
    const bodyTop = headY + headR + 0.9;
    const bodyW = scalePx * 0.38;
    const bodyBottom = h - 1.2;

    g.fillStyle = color;
    g.strokeStyle = outline;
    g.lineWidth = 1.1;
    g.lineJoin = 'round';

    g.beginPath();
    g.moveTo(cx - bodyW, bodyBottom);
    g.lineTo(cx - bodyW, bodyTop + bodyW * 0.65);
    g.quadraticCurveTo(cx - bodyW, bodyTop, cx, bodyTop);
    g.quadraticCurveTo(cx + bodyW, bodyTop, cx + bodyW, bodyTop + bodyW * 0.65);
    g.lineTo(cx + bodyW, bodyBottom);
    g.closePath();
    g.stroke();
    g.fill();

    g.beginPath();
    g.arc(cx, headY, headR, 0, Math.PI * 2);
    g.stroke();
    g.fill();
  }
  spriteCache.set(key, c);
  return c;
}

interface ResidentsDotMapProps {
  scope: ResidentsMapScope;
  history: ResidentsYearPoint[];
  localityYears: number[];
  sestieri: ResidentsSestiereSeries[];
  estuaryIslands: ResidentsSestiereSeries[];
  selectedHistoryIdx: number;
  onSelectHistoryIdx: (idx: number) => void;
  selectedZoneId: string | null;
  onSelectZoneId: (id: string | null) => void;
  theme: 'notte' | 'carta';
  locale: string;
}

interface ZoneDrawPlan {
  id: string;
  name: string;
  residents: number;
  count10: number;
  count100: number;
  color: string;
}

export const ResidentsDotMap: React.FC<ResidentsDotMapProps> = ({
  scope,
  history,
  localityYears,
  sestieri,
  estuaryIslands,
  selectedHistoryIdx,
  onSelectHistoryIdx,
  selectedZoneId,
  onSelectZoneId,
  theme,
  locale,
}) => {
  const { t } = useTranslation();
  const r = (key: string, params?: Record<string, string | number>) => t(`ui.residentsPage.${key}`, params);

  const [payload, setPayload] = useState<ResidentsMapPayload | null>(() => cachedPayload);
  const [loadError, setLoadError] = useState(false);
  const [densityMode, setDensityMode] = useState<DensityMode>('1to10');
  const [isPlaying, setIsPlaying] = useState(false);
  const prefersReducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const motionEnabled = motionOverride ?? !prefersReducedMotion;

  const [viewCamera, setViewCamera] = useState<{ scope: ResidentsMapScope; zoom: number; panX: number; panY: number }>({
    scope,
    zoom: 1,
    panX: 0,
    panY: 0,
  });

  const zoom = viewCamera.scope === scope ? viewCamera.zoom : 1;
  const panX = viewCamera.scope === scope ? viewCamera.panX : 0;
  const panY = viewCamera.scope === scope ? viewCamera.panY : 0;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseKeyRef = useRef<string>('');
  const [boxSize, setBoxSize] = useState<{ w: number; h: number }>({ w: CANVAS_W, h: CANVAS_H });
  const prevCountsRef = useRef<{ scope: ResidentsMapScope; year: number; counts: Record<string, number> } | null>(null);
  const travelersRef = useRef<Traveler[]>([]);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origPanX: number; origPanY: number; moved: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    origPanX: 0,
    origPanY: 0,
    moved: false,
  });

  // Misura le dimensioni reali del contenitore per adattare il canvas senza deformazioni su mobile e desktop
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const nw = Math.max(280, Math.round(rect.width));
      const nh = Math.max(220, Math.round(rect.height));
      setBoxSize((prev) => (prev.w === nw && prev.h === nh ? prev : { w: nw, h: nh }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (payload) return;
    let active = true;
    loadResidentsMap()
      .then((data) => {
        if (active) setPayload(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      });
    return () => {
      active = false;
    };
  }, [payload]);

  // Timelapse 1871 -> 2025
  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      onSelectHistoryIdx(selectedHistoryIdx >= history.length - 1 ? 0 : selectedHistoryIdx + 1);
    }, 260);
    return () => window.clearInterval(timer);
  }, [isPlaying, selectedHistoryIdx, history.length, onSelectHistoryIdx]);

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (selectedHistoryIdx >= history.length - 1) {
      onSelectHistoryIdx(0);
    }
    setIsPlaying(true);
  };

  const activePoint = history[selectedHistoryIdx] ?? RESIDENTS_HISTORY.latest;
  const activeYear = activePoint.year;
  const isPartialYear = Boolean(activePoint.partial);
  const partialSubtitle =
    isPartialYear && activePoint.partialMonth
      ? formatYearMonth(activeYear, activePoint.partialMonth, locale)
      : null;
  const localityIdx = localityYears.indexOf(activeYear);
  const hasDetailedZones = localityIdx >= 0;
  const unit100 = payload?.residentsPerPerson ?? 100;

  const viewData = payload ? (scope === 'centre' ? payload.centre : payload.lagoon) : null;
  const zoneCentreLabel = r('zoneCentre');
  const zoneLagoonAllLabel = r('scopeLagoon');

  const clampPan = (nx: number, ny: number, z: number, W: number, H: number): [number, number] => {
    if (z <= 1) return [0, 0];
    const maxPanX = (W * (z - 1)) / (2 * z);
    const maxPanY = (H * (z - 1)) / (2 * z);
    return [
      Math.max(-maxPanX, Math.min(maxPanX, nx)),
      Math.max(-maxPanY, Math.min(maxPanY, ny)),
    ];
  };

  const adjustZoom = (deltaFactor: number) => {
    if (!viewData) return;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number((zoom * deltaFactor).toFixed(2))));
    const [cx, cy] = clampPan(panX, panY, nextZoom, viewData.width, viewData.height);
    setViewCamera({ scope, zoom: nextZoom, panX: cx, panY: cy });
  };

  const resetZoom = () => {
    setViewCamera({ scope, zoom: 1, panX: 0, panY: 0 });
  };

  const zonePlans = useMemo<ZoneDrawPlan[]>(() => {
    if (scope === 'centre') {
      if (hasDetailedZones) {
        return sestieri.map((s) => {
          const pop = s.series[localityIdx] ?? s.latest;
          return {
            id: s.id,
            name: s.name,
            residents: pop,
            count10: Math.max(0, Math.round(pop / UNIT_DOTS)),
            count100: Math.max(0, Math.round(pop / unit100)),
            color: colorForSestiere(s.id),
          };
        });
      }

      // Anno in corso parziale (es. 2026 al 31/10): vincoliamo gli omini ai due totali ufficiali Q1 e Q2
      if (isPartialYear) {
        const hasQuarters = activePoint.q1 != null && activePoint.q2 != null;
        if (hasQuarters) {
          const byQuarter = (q: number) => sestieri.filter((s) => s.quarter === q);
          const allocMap = new Map<string, number>();
          for (const [q, qTarget] of [
            [1, activePoint.q1!],
            [2, activePoint.q2!],
          ] as [number, number][]) {
            const list = byQuarter(q);
            const base = list.reduce((sum, s) => sum + (s.latest || 0), 0) || 1;
            let alloc = 0;
            list.forEach((s, idx) => {
              const pop =
                idx === list.length - 1
                  ? Math.max(0, qTarget - alloc)
                  : Math.round(qTarget * ((s.latest || 0) / base));
              alloc += pop;
              allocMap.set(s.id, pop);
            });
          }
          return sestieri.map((s) => {
            const pop = allocMap.get(s.id) ?? 0;
            return {
              id: s.id,
              name: s.name,
              residents: pop,
              count10: Math.max(0, Math.round(pop / UNIT_DOTS)),
              count100: Math.max(0, Math.round(pop / unit100)),
              color: UNIFIED_CENTRE_COLOR,
            };
          });
        }
        const baseLatest = sestieri.reduce((sum, s) => sum + (s.latest || 0), 0) || 1;
        let allocated = 0;
        return sestieri.map((s, idx) => {
          const pop =
            idx === sestieri.length - 1
              ? Math.max(0, activePoint.historicCentre - allocated)
              : Math.round(activePoint.historicCentre * ((s.latest || 0) / baseLatest));
          allocated += pop;
          return {
            id: s.id,
            name: s.name,
            residents: pop,
            count10: Math.max(0, Math.round(pop / UNIT_DOTS)),
            count100: Math.max(0, Math.round(pop / unit100)),
            color: UNIFIED_CENTRE_COLOR,
          };
        });
      }

      const base2001 = sestieri.reduce((sum, s) => sum + (s.series[0] || 0), 0) || 1;
      let allocated = 0;
      return sestieri.map((s, idx) => {
        const share = (s.series[0] || 0) / base2001;
        const pop =
          idx === sestieri.length - 1
            ? Math.max(0, activePoint.historicCentre - allocated)
            : Math.round(activePoint.historicCentre * share);
        allocated += pop;
        return {
          id: s.id,
          name: s.name,
          residents: pop,
          count10: Math.max(0, Math.round(pop / UNIT_DOTS)),
          count100: Math.max(0, Math.round(pop / unit100)),
          color: UNIFIED_CENTRE_COLOR,
        };
      });
    }

    const plans: ZoneDrawPlan[] = [
      {
        id: 'centro-storico',
        name: zoneCentreLabel,
        residents: activePoint.historicCentre,
        count10: Math.max(0, Math.round(activePoint.historicCentre / UNIT_DOTS)),
        count100: Math.max(0, Math.round(activePoint.historicCentre / unit100)),
        color: colorForSestiere('centro-storico'),
      },
    ];
    if (hasDetailedZones) {
      for (const isl of estuaryIslands) {
        const pop = isl.series[localityIdx] ?? isl.latest;
        plans.push({
          id: isl.id,
          name: isl.name,
          residents: pop,
          count10: pop > 0 ? Math.max(1, Math.round(pop / UNIT_DOTS)) : 0,
          count100: pop > 0 ? Math.max(1, Math.round(pop / unit100)) : 0,
          color: colorForSestiere(isl.id),
        });
      }
    } else {
      const weightOf = (isl: ResidentsSestiereSeries) => (isPartialYear ? isl.latest || 0 : isl.series[0] || 0);
      const baseEst = estuaryIslands.reduce((sum, isl) => sum + weightOf(isl), 0) || 1;
      let allocated = 0;
      estuaryIslands.forEach((isl, idx) => {
        const share = weightOf(isl) / baseEst;
        const pop =
          idx === estuaryIslands.length - 1
            ? Math.max(0, activePoint.estuary - allocated)
            : Math.round(activePoint.estuary * share);
        allocated += pop;
        plans.push({
          id: isl.id,
          name: isl.name,
          residents: pop,
          count10: pop > 0 ? Math.max(1, Math.round(pop / UNIT_DOTS)) : 0,
          count100: pop > 0 ? Math.max(1, Math.round(pop / unit100)) : 0,
          color: UNIFIED_ESTUARY_COLOR,
        });
      });
    }
    return plans;
  }, [scope, hasDetailedZones, isPartialYear, localityIdx, sestieri, estuaryIslands, activePoint, unit100, zoneCentreLabel]);

  const prevYearPoint = selectedHistoryIdx > 0 ? history[selectedHistoryIdx - 1] : null;
  const flowDelta = useMemo(() => {
    if (!prevYearPoint) return null;
    if (scope === 'centre') {
      return activePoint.historicCentre - prevYearPoint.historicCentre;
    }
    return (activePoint.historicCentre + activePoint.estuary) - (prevYearPoint.historicCentre + prevYearPoint.estuary);
  }, [activePoint, prevYearPoint, scope]);

  const summary = useMemo(() => {
    if (selectedZoneId && hasDetailedZones) {
      const found = zonePlans.find((z) => z.id === selectedZoneId);
      if (found) {
        return {
          label: found.name,
          residents: found.residents,
          dots10: found.count10,
          icons100: found.count100,
        };
      }
    }
    const totalResidents =
      scope === 'centre'
        ? activePoint.historicCentre
        : activePoint.historicCentre + activePoint.estuary;
    return {
      label: scope === 'centre' ? zoneCentreLabel : zoneLagoonAllLabel,
      residents: totalResidents,
      dots10: Math.round(totalResidents / UNIT_DOTS),
      icons100: Math.round(totalResidents / unit100),
    };
  }, [selectedZoneId, hasDetailedZones, zonePlans, scope, activePoint, unit100, zoneCentreLabel, zoneLagoonAllLabel]);

  // Genera le animazioni di arrivo/partenza quando cambia l'anno
  useEffect(() => {
    if (!viewData) return;
    const nextCounts: Record<string, number> = {};
    for (const p of zonePlans) {
      nextCounts[p.id] = p.residents;
    }

    const prev = prevCountsRef.current;
    prevCountsRef.current = { scope, year: activeYear, counts: nextCounts };

    if (!prev || prev.scope !== scope || prev.year === activeYear || prefersReducedMotion) {
      travelersRef.current = [];
      return;
    }

    const nowMs = performance.now();
    const [exitX, exitY] = viewData.exit;
    const spawned: Traveler[] = [];

    for (const p of zonePlans) {
      const zone = viewData.zones[p.id];
      if (!zone) continue;
      const oldRes = prev.counts[p.id] ?? p.residents;
      const newRes = p.residents;
      const diffRes = Math.abs(newRes - oldRes);
      if (diffRes < 15) continue;

      const kind: 'leave' | 'arrive' = newRes < oldRes ? 'leave' : 'arrive';
      const anchorCount = Math.floor(zone.dots.length / 2);
      if (anchorCount === 0) continue;

      const numToSpawn = Math.min(34, Math.max(2, Math.round(diffRes / 70)));
      for (let k = 0; k < numToSpawn; k++) {
        const aIdx = (Math.imul(k + activeYear, 2654435761) >>> 0) % anchorCount;
        const hx = zone.dots[aIdx * 2];
        const hy = zone.dots[aIdx * 2 + 1];
        const jitterX = (((k * 37 + activeYear) % 29) - 14) * 1.4;
        const jitterY = (((k * 53 + activeYear) % 29) - 14) * 1.4;
        const ex = exitX + jitterX;
        const ey = exitY + jitterY;
        const stagger = (k % 10) * 18;
        spawned.push({
          fromX: kind === 'leave' ? hx : ex,
          fromY: kind === 'leave' ? hy : ey,
          toX: kind === 'leave' ? ex : hx,
          toY: kind === 'leave' ? ey : hy,
          startMs: nowMs + stagger,
          durationMs: TRANSITION_MS + ((k * 23) % 240),
          kind,
          zoneId: p.id,
        });
      }
    }

    if (spawned.length > 0) {
      const kept = travelersRef.current.filter((tr) => nowMs < tr.startMs + tr.durationMs);
      const merged = [...kept, ...spawned.slice(0, MAX_TRAVELERS_PER_STEP)];
      travelersRef.current = merged.slice(-MAX_TRAVELERS_PER_STEP * 2);
    }
  }, [viewData, zonePlans, scope, activeYear, prefersReducedMotion]);

  // Rendering canvas principale (1:10 pallini nitidi default + 1:100 icone persona + zoom/pan)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !viewData) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Il canvas adotta le dimensioni CSS reali del contenitore (100% larghezza su mobile):
    // scala uniforme (fit) così nessuna deformazione/schiacciamento è mai possibile.
    const W = boxSize.w;
    const H = boxSize.h;
    const fitW = scope === 'centre' ? 930 : 340;
    const fitH = scope === 'centre' ? 610 : 655;
    const fit = Math.min(W / fitW, H / fitH);
    const effZoom = zoom * fit;
    const targetW = Math.round(W * dpr);
    const targetH = Math.round(H * dpr);

    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const styles = getComputedStyle(document.documentElement);
    const waterColor = styles.getPropertyValue('--water').trim() || (theme === 'carta' ? '#cbd4c3' : '#0e1519');
    const landColor = styles.getPropertyValue('--land').trim() || (theme === 'carta' ? '#f1e6c6' : '#1a2227');
    const coastColor = styles.getPropertyValue('--coast').trim() || (theme === 'carta' ? '#7d6b55' : '#3a4850');
    const inkColor = styles.getPropertyValue('--ink').trim() || (theme === 'carta' ? '#2b2118' : '#eef2f1');
    const groundColor = styles.getPropertyValue('--ground').trim() || (theme === 'carta' ? '#ebe3c9' : '#0c1114');
    const isDark = theme !== 'carta';

    const cxView = (scope === 'centre' ? 520 : 506) + panX;
    const cyView = (scope === 'centre' ? 326 : 324) + panY;
    const toScreenX = (mx: number) => (mx - cxView) * effZoom + W / 2;
    const toScreenY = (my: number) => (my - cyView) * effZoom + H / 2;

    const baseKey = `${scope}:${viewData.width}x${viewData.height}:${targetW}x${targetH}:${theme}:${zoom.toFixed(2)}:${panX.toFixed(1)}:${panY.toFixed(1)}:${waterColor}:${landColor}:${coastColor}`;
    if (!baseCanvasRef.current) {
      baseCanvasRef.current = document.createElement('canvas');
    }
    const base = baseCanvasRef.current;
    if (baseKeyRef.current !== baseKey) {
      base.width = targetW;
      base.height = targetH;
      const bctx = base.getContext('2d');
      if (bctx) {
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        bctx.fillStyle = waterColor;
        bctx.fillRect(0, 0, W, H);

        bctx.strokeStyle = isDark ? 'rgba(255,255,255,0.035)' : 'rgba(43,33,24,0.06)';
        bctx.lineWidth = 1;
        for (let gx = 80; gx < W; gx += 80) {
          bctx.beginPath();
          bctx.moveTo(gx, 0);
          bctx.lineTo(gx, H);
          bctx.stroke();
        }
        for (let gy = 80; gy < H; gy += 80) {
          bctx.beginPath();
          bctx.moveTo(0, gy);
          bctx.lineTo(W, gy);
          bctx.stroke();
        }

        bctx.save();
        bctx.translate(W / 2, H / 2);
        bctx.scale(effZoom, effZoom);
        bctx.translate(-cxView, -cyView);

        const [ex, ey] = viewData.exit;
        bctx.save();
        bctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(43,33,24,0.22)';
        bctx.lineWidth = 2 / effZoom;
        bctx.setLineDash([4 / effZoom, 4 / effZoom]);
        bctx.beginPath();
        bctx.moveTo(0, Math.max(0, ey - 70));
        bctx.lineTo(ex + 22, ey + 18);
        bctx.stroke();
        bctx.restore();

        bctx.fillStyle = landColor;
        bctx.strokeStyle = coastColor;
        bctx.lineWidth = (scope === 'centre' ? 1.15 : 0.9) / Math.sqrt(effZoom);
        bctx.lineJoin = 'round';
        for (const poly of viewData.islands) {
          bctx.beginPath();
          for (const ring of poly) {
            if (ring.length < 6) continue;
            bctx.moveTo(ring[0], ring[1]);
            for (let i = 2; i < ring.length; i += 2) {
              bctx.lineTo(ring[i], ring[i + 1]);
            }
            bctx.closePath();
          }
          bctx.fill('evenodd');
          bctx.stroke();
        }
        bctx.restore();
      }
      baseKeyRef.current = baseKey;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const effectiveFocus = hasDetailedZones ? selectedZoneId : null;
    const ordered = effectiveFocus
      ? [...zonePlans].sort((a, b) => (a.id === effectiveFocus ? 1 : b.id === effectiveFocus ? -1 : 0))
      : zonePlans;

    const outlineColor = isDark ? 'rgba(10, 14, 18, 0.82)' : 'rgba(244, 238, 224, 0.88)';
    const screenScale = Math.max(0.68, Math.min(1.18, W / 880));
    const zoomScale = Math.min(1.8, Math.sqrt(zoom)) * screenScale;
    const basePersonPx =
      densityMode === '1to10'
        ? (scope === 'centre' ? 6.0 : 5.0) * zoomScale
        : (scope === 'centre' ? 10.0 : 8.2) * zoomScale;
    const focusPersonPx =
      densityMode === '1to10'
        ? (scope === 'centre' ? 7.4 : 6.2) * zoomScale
        : (scope === 'centre' ? 12.0 : 9.8) * zoomScale;
    const travelerPx =
      densityMode === '1to10'
        ? (scope === 'centre' ? 8.0 : 6.8) * screenScale
        : (scope === 'centre' ? 11.0 : 9.0) * screenScale;

    let rafId = 0;

    const drawFrame = (nowMs: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const tSec = motionEnabled ? nowMs * 0.001 : 0;
      const driftAmp =
        densityMode === '1to10'
          ? (scope === 'centre' ? 1.6 : 1.0)
          : (scope === 'centre' ? 2.4 : 1.5);

      for (const p of ordered) {
        const zone = viewData.zones[p.id];
        if (!zone) continue;

        const targetCount = densityMode === '1to10' ? p.count10 : p.count100;
        if (targetCount <= 0) continue;

        const coords =
          densityMode === '1to10'
            ? getOneToTenPool(scope, p.id, zone.dots, p.count10, viewData.width, viewData.height)
            : zone.dots;
        const maxAvail = Math.floor(coords.length / 2);
        const count = Math.min(maxAvail, targetCount);

        const isFocused = effectiveFocus === p.id;
        const isDimmed = effectiveFocus !== null && !isFocused;

        const sizePx = isFocused ? focusPersonPx : basePersonPx;
        const sprite = getPersonSprite(p.color, outlineColor, sizePx, dpr);
        const sw = sprite.width / dpr;
        const sh = sprite.height / dpr;
        const halfW = sw / 2;
        const halfH = sh / 2;

        ctx.globalAlpha = isDimmed ? 0.14 : isFocused ? 0.98 : densityMode === '1to10' ? 0.86 : 0.92;

        for (let i = 0; i < count; i++) {
          let mx = coords[i * 2];
          let my = coords[i * 2 + 1];
          if (motionEnabled) {
            const phase = (i * 1.6180339) % (Math.PI * 2);
            const speed = 0.55 + ((i * 7) % 11) * 0.05;
            mx += Math.sin(tSec * speed + phase) * driftAmp;
            my += Math.cos(tSec * speed * 0.82 + phase * 1.25) * driftAmp;
          }
          const sx = toScreenX(mx);
          const sy = toScreenY(my);
          if (sx < -18 || sy < -18 || sx > W + 18 || sy > H + 18) continue;
          ctx.drawImage(sprite, sx - halfW, sy - halfH, sw, sh);
        }
      }

      // Persone in entrata (verde) o in uscita verso terraferma (corallo) — sempre icone persona
      let activeTravelers = 0;
      const nextTravelers: Traveler[] = [];
      for (const tr of travelersRef.current) {
        if (nowMs < tr.startMs) {
          nextTravelers.push(tr);
          activeTravelers++;
          continue;
        }
        const rawT = (nowMs - tr.startMs) / tr.durationMs;
        if (rawT >= 1) continue;
        nextTravelers.push(tr);
        activeTravelers++;

        const ease = tr.kind === 'leave' ? rawT * rawT * (3 - 2 * rawT) : 1 - Math.pow(1 - rawT, 3);
        const mx = tr.fromX + (tr.toX - tr.fromX) * ease;
        const my = tr.fromY + (tr.toY - tr.fromY) * ease;
        const sx = toScreenX(mx);
        const sy = toScreenY(my);
        const alpha = tr.kind === 'leave' ? Math.max(0, 1 - rawT * 1.05) : Math.min(1, rawT * 2.2) * (1 - rawT * 0.15);
        const color = tr.kind === 'leave' ? LEAVE_COLOR : ARRIVE_COLOR;

        const trailT = Math.max(0, ease - 0.14);
        const tx = toScreenX(tr.fromX + (tr.toX - tr.fromX) * trailT);
        const ty = toScreenY(tr.fromY + (tr.toY - tr.fromY) * trailT);
        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(sx, sy);
        ctx.stroke();

        const sprite = getPersonSprite(color, outlineColor, travelerPx, dpr);
        const sw = sprite.width / dpr;
        const sh = sprite.height / dpr;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, sx - sw / 2, sy - sh / 2, sw, sh);
      }
      travelersRef.current = nextTravelers;

      // Etichette delle zone (proporzionate alla larghezza dello schermo)
      ctx.globalAlpha = 1;
      const labelFontPx = Math.round((scope === 'centre' ? 12.5 : 11) * Math.max(0.82, Math.min(1.05, W / 780)));
      ctx.font = `600 ${labelFontPx}px "DM Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const p of zonePlans) {
        const zone = viewData.zones[p.id];
        if (!zone) continue;
        if (scope === 'lagoon' && (p.id === 'mazzorbo' || p.id === 'vignole') && effectiveFocus !== p.id && zoom < 2) continue;
        const lx = toScreenX(zone.label[0]);
        const ly = toScreenY(zone.label[1]);
        if (lx < -40 || ly < -20 || lx > W + 40 || ly > H + 20) continue;

        const isFocused = effectiveFocus === p.id;
        const isDimmed = effectiveFocus !== null && !isFocused;
        ctx.globalAlpha = isDimmed ? 0.32 : 0.96;

        const labelText = p.id === 'torcello' ? 'Torcello' : p.name;
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = isDark ? 'rgba(12, 17, 20, 0.88)' : 'rgba(235, 227, 201, 0.94)';
        ctx.strokeText(labelText, lx, ly);
        ctx.fillStyle = isFocused ? p.color : inkColor;
        ctx.fillText(labelText, lx, ly);
      }

      // Anno in grande nell'angolo in alto a destra (+ mese per anno parziale in corso)
      const yearFontPx = Math.round(30 * Math.max(0.75, Math.min(1.05, W / 760)));
      ctx.globalAlpha = 0.94;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.font = `700 ${yearFontPx}px "DM Mono", ui-monospace, monospace`;
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = groundColor;
      ctx.strokeText(String(activeYear), W - 12, 10);
      ctx.fillStyle = inkColor;
      ctx.fillText(String(activeYear), W - 12, 10);

      if (partialSubtitle) {
        const subFontPx = Math.round(11 * Math.max(0.85, Math.min(1.05, W / 760)));
        ctx.font = `600 ${subFontPx}px "DM Mono", ui-monospace, monospace`;
        ctx.lineWidth = 3;
        ctx.strokeStyle = groundColor;
        ctx.strokeText(partialSubtitle, W - 12, 12 + yearFontPx + 2);
        ctx.fillStyle = isDark ? '#fbbf24' : '#b45309';
        ctx.fillText(partialSubtitle, W - 12, 12 + yearFontPx + 2);
      }

      if (motionEnabled || activeTravelers > 0) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [viewData, scope, zonePlans, selectedZoneId, hasDetailedZones, theme, motionEnabled, activeYear, partialSubtitle, densityMode, zoom, panX, panY, boxSize]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (zoom <= 1) {
      dragRef.current = { active: false, startX: e.clientX, startY: e.clientY, origPanX: panX, origPanY: panY, moved: false };
      return;
    }
    e.currentTarget.setPointerCapture?.(e.pointerId);
    dragRef.current = { active: true, startX: e.clientX, startY: e.clientY, origPanX: panX, origPanY: panY, moved: false };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = dragRef.current;
    if (!d.active || !canvasRef.current || !viewData) return;
    const dxCss = e.clientX - d.startX;
    const dyCss = e.clientY - d.startY;
    if (Math.abs(dxCss) > 4 || Math.abs(dyCss) > 4) d.moved = true;
    const fitW = scope === 'centre' ? 930 : 340;
    const fitH = scope === 'centre' ? 610 : 655;
    const effZoom = zoom * Math.min(boxSize.w / fitW, boxSize.h / fitH);
    const [cx, cy] = clampPan(d.origPanX - dxCss / effZoom, d.origPanY - dyCss / effZoom, zoom, viewData.width, viewData.height);
    setViewCamera({ scope, zoom, panX: cx, panY: cy });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasDragged = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasDragged) return;

    const canvas = canvasRef.current;
    if (!canvas || !viewData || !hasDetailedZones) return;
    const rect = canvas.getBoundingClientRect();
    const fitW = scope === 'centre' ? 930 : 340;
    const fitH = scope === 'centre' ? 610 : 655;
    const effZoom = zoom * Math.min(boxSize.w / fitW, boxSize.h / fitH);
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const cxView = (scope === 'centre' ? 520 : 506) + panX;
    const cyView = (scope === 'centre' ? 326 : 324) + panY;
    const mx = (sx - boxSize.w / 2) / effZoom + cxView;
    const my = (sy - boxSize.h / 2) / effZoom + cyView;

    let bestId: string | null = null;
    let bestDistSq = (78 / zoom) * (78 / zoom);
    for (const p of zonePlans) {
      const z = viewData.zones[p.id];
      if (!z) continue;
      const dx = mx - z.label[0];
      const dy = my - z.label[1];
      const d2 = dx * dx + dy * dy;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestId = p.id;
      }
    }
    if (bestId) {
      onSelectZoneId(selectedZoneId === bestId ? null : bestId);
    } else if (selectedZoneId) {
      onSelectZoneId(null);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Barra stato + selettore scala 1:10 / icona 1:100 + Play + Movimento */}
      <div className="flex flex-col gap-2.5 p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs font-mono">
            <span className="text-[var(--ink)] font-bold text-sm tabular-nums">
              {summary.label}: {summary.residents.toLocaleString(locale)}
            </span>
            <span className="text-[var(--c-vaporetto)] tabular-nums inline-flex items-center gap-1">
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>
                {densityMode === '1to10'
                  ? r('mapIcons100Count', { count: summary.dots10.toLocaleString(locale), unit: UNIT_DOTS })
                  : r('mapIcons100Count', { count: summary.icons100.toLocaleString(locale), unit: unit100 })}
              </span>
            </span>
            {flowDelta !== null && flowDelta !== 0 && (
              <span className={`tabular-nums font-semibold ${flowDelta < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {flowDelta > 0
                  ? `+${flowDelta.toLocaleString(locale)}`
                  : `−${Math.abs(flowDelta).toLocaleString(locale)}`}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {/* Switch scala: solo icone persona (1:10 default vs 1:100) */}
            <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--surface)] p-0.5">
              <button
                type="button"
                aria-pressed={densityMode === '1to10'}
                onClick={() => setDensityMode('1to10')}
                aria-label={r('scaleIcon1to10')}
                title={r('scaleIcon1to10')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                  densityMode === '1to10'
                    ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                <User className="w-3 h-3" />
                <span>1:10</span>
              </button>
              <button
                type="button"
                aria-pressed={densityMode === '1to100'}
                onClick={() => setDensityMode('1to100')}
                aria-label={r('scaleIcon1to100')}
                title={r('scaleIcon1to100')}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                  densityMode === '1to100'
                    ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                <User className="w-3.5 h-3.5" />
                <span>1:100</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleTogglePlay}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                isPlaying
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/40 font-semibold'
                  : 'bg-[var(--c-vaporetto)]/15 text-[var(--c-vaporetto)] border-[var(--c-vaporetto)]/40 font-semibold hover:bg-[var(--c-vaporetto)]/25'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {isPlaying
                  ? r('mapPause')
                  : r('mapPlay', { from: history[0]?.year ?? 1871, to: history[history.length - 1]?.year ?? 2025 })}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={motionEnabled}
              onClick={() => setMotionOverride(!motionEnabled)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                motionEnabled
                  ? 'bg-[var(--surface)] text-[var(--ink)] border-[var(--c-motoscafo)]/50'
                  : 'bg-[var(--surface)] text-[var(--ink-3)] border-[var(--rule)]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--c-motoscafo)]" />
              <span>{r('mapMotion')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Avviso trasparente: anno parziale 2026 o anni 1871–2000 senza dettaglio per singolo sestiere */}
      {!hasDetailedZones && (
        <div
          className={`px-3 py-2 rounded-lg text-[11px] font-mono leading-relaxed border ${
            isPartialYear
              ? 'bg-amber-500/10 border-amber-500/30 text-[var(--ink-2)]'
              : 'bg-[var(--ground)]/60 border-[var(--rule)] text-[var(--ink-3)]'
          }`}
        >
          {isPartialYear
            ? activePoint.q1 != null && activePoint.q2 != null
              ? r('mapPartialYearNote', {
                  year: activeYear,
                  date: activePoint.partialEndDate
                    ? formatIsoDateShort(activePoint.partialEndDate, locale)
                    : partialSubtitle ?? String(activeYear),
                  centre: activePoint.historicCentre.toLocaleString(locale),
                  q1: activePoint.q1.toLocaleString(locale),
                  q2: activePoint.q2.toLocaleString(locale),
                  estuary: activePoint.estuary.toLocaleString(locale),
                  refYear: RESIDENTS_HISTORY.referenceYear,
                })
              : r('mapPartialYearNoteSimple', {
                  year: activeYear,
                  date: activePoint.partialEndDate
                    ? formatIsoDateShort(activePoint.partialEndDate, locale)
                    : partialSubtitle ?? String(activeYear),
                  centre: activePoint.historicCentre.toLocaleString(locale),
                  estuary: activePoint.estuary.toLocaleString(locale),
                  refYear: RESIDENTS_HISTORY.referenceYear,
                })
            : r('mapPre2001Note', { year: activeYear })}
        </div>
      )}

      {/* Canvas mappa: da mobile a tutta larghezza (5:4); da desktop larga ma con altezza contenuta */}
      <div
        ref={wrapperRef}
        className="relative w-[calc(100%+4rem+2px)] -mx-[calc(2rem+1px)] sm:w-full sm:mx-0 rounded-none sm:rounded-xl overflow-hidden border-y border-x-0 sm:border border-[var(--rule)] bg-[var(--water)] aspect-[5/4] sm:aspect-auto sm:h-[460px] lg:h-[520px]"
      >
        {!viewData && !loadError && (
          <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-[var(--ink-3)]">
            {r('mapLoading')}
          </div>
        )}
        {loadError && (
          <div className="absolute inset-0 flex items-center justify-center text-xs font-mono text-rose-400 px-4 text-center">
            {r('mapError')}
          </div>
        )}

        {/* Controlli Zoom (+ / - / Reset) */}
        {viewData && (
          <div className="absolute top-2.5 left-2.5 z-10 flex items-center gap-1">
            <button
              type="button"
              onClick={() => adjustZoom(1.5)}
              disabled={zoom >= MAX_ZOOM}
              aria-label={r('mapZoomIn')}
              title={r('mapZoomIn')}
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--ground)]/85 backdrop-blur-sm border border-[var(--rule)] text-[var(--ink)] hover:border-[var(--c-vaporetto)] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(1 / 1.5)}
              disabled={zoom <= MIN_ZOOM}
              aria-label={r('mapZoomOut')}
              title={r('mapZoomOut')}
              className="w-8 h-8 rounded-lg flex items-center justify-center bg-[var(--ground)]/85 backdrop-blur-sm border border-[var(--rule)] text-[var(--ink)] hover:border-[var(--c-vaporetto)] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            {zoom > 1 && (
              <button
                type="button"
                onClick={resetZoom}
                aria-label={r('mapZoomReset')}
                title={r('mapZoomReset')}
                className="h-8 px-2 rounded-lg flex items-center gap-1 bg-[var(--ground)]/85 backdrop-blur-sm border border-[var(--rule)] text-[11px] font-mono text-[var(--ink-2)] hover:text-[var(--ink)] hover:border-[var(--c-vaporetto)] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{zoom.toFixed(1)}×</span>
              </button>
            )}
          </div>
        )}

        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={() => {
            dragRef.current.active = false;
          }}
          className={`w-full h-full block ${zoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : 'cursor-pointer touch-pan-y'}`}
          role="img"
          aria-label={r('mapAriaLabel', {
            year: activeYear,
            dots: (densityMode === '1to10' ? summary.dots10 : summary.icons100).toLocaleString(locale),
          })}
        />
      </div>

      {/* Legenda flusso arrivi / partenze */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--ink-3)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-emerald-400" />
            {r('mapLegendArrive')}
          </span>
          <span className="inline-flex items-center gap-1">
            <User className="w-3.5 h-3.5 text-rose-400" />
            {r('mapLegendLeave')}
          </span>
        </div>
        <span className="inline-flex items-center gap-1">
          <User className="w-3 h-3" />
          <span>{densityMode === '1to10' ? `1:${UNIT_DOTS}` : `1:${unit100}`}</span>
        </span>
      </div>

      <p className="text-[11px] font-mono text-[var(--ink-3)] leading-relaxed">
        {r('mapMethodNote', { unit: densityMode === '1to10' ? UNIT_DOTS : unit100 })}
      </p>
    </div>
  );
};
