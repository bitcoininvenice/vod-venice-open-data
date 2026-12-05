'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pause, Play, Sparkles } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  RESIDENTS_HISTORY,
  colorForSestiere,
  type ResidentsMapScope,
  type ResidentsSestiereSeries,
  type ResidentsYearPoint,
} from '@/lib/residentsHistory';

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

const MAP_URL = '/data/residenti-map.json';
const UNIFIED_CENTRE_COLOR = '#38bdf8';
const UNIFIED_ESTUARY_COLOR = '#2dd4bf';
const LEAVE_COLOR = '#fb7185';
const ARRIVE_COLOR = '#34d399';
const MAX_TRAVELERS_PER_STEP = 140;
const TRANSITION_MS = 780;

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

/** Prerenderizza uno sprite nitido di persona stilizzata (testa + spalle) per 60 fps su mobile. */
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

    // Busto/spalle arrotondate
    g.beginPath();
    g.moveTo(cx - bodyW, bodyBottom);
    g.lineTo(cx - bodyW, bodyTop + bodyW * 0.65);
    g.quadraticCurveTo(cx - bodyW, bodyTop, cx, bodyTop);
    g.quadraticCurveTo(cx + bodyW, bodyTop, cx + bodyW, bodyTop + bodyW * 0.65);
    g.lineTo(cx + bodyW, bodyBottom);
    g.closePath();
    g.stroke();
    g.fill();

    // Testa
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
  count: number;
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
  const [isPlaying, setIsPlaying] = useState(false);
  const prefersReducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, getServerReducedMotion);
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const motionEnabled = motionOverride ?? !prefersReducedMotion;

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseKeyRef = useRef<string>('');
  const prevCountsRef = useRef<{ scope: ResidentsMapScope; year: number; counts: Record<string, number> } | null>(null);
  const travelersRef = useRef<Traveler[]>([]);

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
  const localityIdx = localityYears.indexOf(activeYear);
  const hasDetailedZones = localityIdx >= 0;
  const unit = payload?.residentsPerPerson ?? 100;

  const viewData = payload ? (scope === 'centre' ? payload.centre : payload.lagoon) : null;
  const zoneCentreLabel = r('zoneCentre');
  const zoneLagoonAllLabel = r('scopeLagoon');

  // Calcola il numero esatto di omini per ciascuna zona nell'anno attivo (1871-2025)
  const zonePlans = useMemo<ZoneDrawPlan[]>(() => {
    if (scope === 'centre') {
      if (hasDetailedZones) {
        return sestieri.map((s) => {
          const pop = s.series[localityIdx] ?? s.latest;
          return {
            id: s.id,
            name: s.name,
            residents: pop,
            count: Math.max(0, Math.round(pop / unit)),
            color: colorForSestiere(s.id),
          };
        });
      }
      // 1871-2000: totale ufficiale del Centro Storico ripartito proporzionalmente sugli isolati (colore unitario)
      const base2001 = sestieri.reduce((sum, s) => sum + (s.series[0] || 0), 0) || 1;
      return sestieri.map((s) => {
        const share = (s.series[0] || 0) / base2001;
        const pop = Math.round(activePoint.historicCentre * share);
        return {
          id: s.id,
          name: s.name,
          residents: pop,
          count: Math.max(0, Math.round(pop / unit)),
          color: UNIFIED_CENTRE_COLOR,
        };
      });
    }

    // Vista Laguna e Isole: Centro Storico + 8 isole dell'Estuario
    const plans: ZoneDrawPlan[] = [
      {
        id: 'centro-storico',
        name: zoneCentreLabel,
        residents: activePoint.historicCentre,
        count: Math.max(0, Math.round(activePoint.historicCentre / unit)),
        color: colorForSestiere('centro-storico'),
      },
    ];
    if (hasDetailedZones) {
      for (const isl of estuaryIslands) {
        const pop = isl.series[localityIdx] ?? isl.latest;
        // Anche isole piccole come Torcello/Vignole mostrano almeno 1 omino se hanno residenti
        const cnt = pop > 0 ? Math.max(1, Math.round(pop / unit)) : 0;
        plans.push({
          id: isl.id,
          name: isl.name,
          residents: pop,
          count: cnt,
          color: colorForSestiere(isl.id),
        });
      }
    } else {
      const base2001Est = estuaryIslands.reduce((sum, isl) => sum + (isl.series[0] || 0), 0) || 1;
      for (const isl of estuaryIslands) {
        const share = (isl.series[0] || 0) / base2001Est;
        const pop = Math.round(activePoint.estuary * share);
        const cnt = pop > 0 ? Math.max(1, Math.round(pop / unit)) : 0;
        plans.push({
          id: isl.id,
          name: isl.name,
          residents: pop,
          count: cnt,
          color: UNIFIED_ESTUARY_COLOR,
        });
      }
    }
    return plans;
  }, [scope, hasDetailedZones, localityIdx, sestieri, estuaryIslands, activePoint, unit, zoneCentreLabel]);

  // Calcola il delta rispetto all'anno precedente della serie per mostrare il flusso in uscita/entrata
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
          people: found.count,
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
      people: Math.round(totalResidents / unit),
    };
  }, [selectedZoneId, hasDetailedZones, zonePlans, scope, activePoint, unit, zoneCentreLabel, zoneLagoonAllLabel]);

  // Genera le animazioni delle persone in partenza o in arrivo quando cambia l'anno
  useEffect(() => {
    if (!viewData) return;
    const nextCounts: Record<string, number> = {};
    for (const p of zonePlans) {
      nextCounts[p.id] = p.count;
    }

    const prev = prevCountsRef.current;
    prevCountsRef.current = { scope, year: activeYear, counts: nextCounts };

    if (!prev || prev.scope !== scope || prev.year === activeYear) {
      travelersRef.current = [];
      return;
    }

    const nowMs = performance.now();
    const [exitX, exitY] = viewData.exit;
    const spawned: Traveler[] = [];

    for (const p of zonePlans) {
      const zone = viewData.zones[p.id];
      if (!zone) continue;
      const oldC = prev.counts[p.id] ?? p.count;
      const newC = p.count;
      if (oldC === newC) continue;

      const maxAvail = Math.floor(zone.dots.length / 2);
      const low = Math.min(oldC, newC);
      const high = Math.min(maxAvail, Math.max(oldC, newC));
      const diff = high - low;
      if (diff <= 0) continue;

      const kind: 'leave' | 'arrive' = newC < oldC ? 'leave' : 'arrive';
      const step = Math.max(1, Math.ceil(diff / 35));

      for (let i = low; i < high; i += step) {
        const hx = zone.dots[i * 2];
        const hy = zone.dots[i * 2 + 1];
        // Leggera dispersione sul punto di ingresso/uscita (Ponte della Libertà / terraferma)
        const jitterX = (((i * 37) % 29) - 14) * 1.4;
        const jitterY = (((i * 53) % 29) - 14) * 1.4;
        const ex = exitX + jitterX;
        const ey = exitY + jitterY;
        const stagger = ((i * 19) % 10) * 18;
        spawned.push({
          fromX: kind === 'leave' ? hx : ex,
          fromY: kind === 'leave' ? hy : ey,
          toX: kind === 'leave' ? ex : hx,
          toY: kind === 'leave' ? ey : hy,
          startMs: nowMs + stagger,
          durationMs: TRANSITION_MS + ((i * 23) % 240),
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
  }, [viewData, zonePlans, scope, activeYear]);

  // Rendering canvas 60fps: sfondo isole in cache + omini stilizzati + persone in entrata/uscita
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !viewData) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = viewData.width;
    const H = viewData.height;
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

    const baseKey = `${scope}:${targetW}x${targetH}:${theme}:${waterColor}:${landColor}:${coastColor}`;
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

        // Linea discreta del Ponte della Libertà (verso terraferma)
        const [ex, ey] = viewData.exit;
        bctx.save();
        bctx.strokeStyle = isDark ? 'rgba(255,255,255,0.16)' : 'rgba(43,33,24,0.22)';
        bctx.lineWidth = 2;
        bctx.setLineDash([4, 4]);
        bctx.beginPath();
        bctx.moveTo(0, Math.max(0, ey - 70));
        bctx.lineTo(ex + 22, ey + 18);
        bctx.stroke();
        bctx.restore();

        // Disegna le isole reali
        bctx.fillStyle = landColor;
        bctx.strokeStyle = coastColor;
        bctx.lineWidth = scope === 'centre' ? 1.15 : 0.9;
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
      }
      baseKeyRef.current = baseKey;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const outlineColor = isDark ? 'rgba(10, 14, 18, 0.82)' : 'rgba(244, 238, 224, 0.88)';
    const basePersonPx = scope === 'centre' ? 9.5 : 7.5;
    const focusPersonPx = scope === 'centre' ? 11.5 : 9.2;
    const travelerPx = scope === 'centre' ? 11 : 8.8;

    let rafId = 0;

    const drawFrame = (nowMs: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(base, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const tSec = motionEnabled ? nowMs * 0.001 : 0;
      const effectiveFocus = hasDetailedZones ? selectedZoneId : null;

      const ordered = effectiveFocus
        ? [...zonePlans].sort((a, b) => (a.id === effectiveFocus ? 1 : b.id === effectiveFocus ? -1 : 0))
        : zonePlans;

      for (const p of ordered) {
        const zone = viewData.zones[p.id];
        if (!zone) continue;
        const maxAvail = Math.floor(zone.dots.length / 2);
        const count = Math.min(maxAvail, p.count);
        const isFocused = effectiveFocus === p.id;
        const isDimmed = effectiveFocus !== null && !isFocused;

        const sizePx = isFocused ? focusPersonPx : basePersonPx;
        const sprite = getPersonSprite(p.color, outlineColor, sizePx, dpr);
        const sw = sprite.width / dpr;
        const sh = sprite.height / dpr;
        const halfW = sw / 2;
        const halfH = sh / 2;

        ctx.globalAlpha = isDimmed ? 0.14 : isFocused ? 0.98 : 0.9;
        const dots = zone.dots;
        const driftAmp = scope === 'centre' ? 2.4 : 1.5;

        for (let i = 0; i < count; i++) {
          let x = dots[i * 2];
          let y = dots[i * 2 + 1];
          if (motionEnabled) {
            const phase = (i * 1.6180339) % (Math.PI * 2);
            const speed = 0.55 + ((i * 7) % 11) * 0.06;
            x += Math.sin(tSec * speed + phase) * driftAmp;
            y += Math.cos(tSec * speed * 0.82 + phase * 1.25) * driftAmp;
          }
          ctx.drawImage(sprite, x - halfW, y - halfH, sw, sh);
        }
      }

      // Disegna le persone in arrivo (verde) o in partenza verso la terraferma (corallo)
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

        // Easing cubico morbido
        const ease = tr.kind === 'leave' ? rawT * rawT * (3 - 2 * rawT) : 1 - Math.pow(1 - rawT, 3);
        const x = tr.fromX + (tr.toX - tr.fromX) * ease;
        const y = tr.fromY + (tr.toY - tr.fromY) * ease;
        const alpha = tr.kind === 'leave' ? Math.max(0, 1 - rawT * 1.05) : Math.min(1, rawT * 2.2) * (1 - rawT * 0.15);
        const color = tr.kind === 'leave' ? LEAVE_COLOR : ARRIVE_COLOR;

        // Scia leggera del movimento
        const trailT = Math.max(0, ease - 0.14);
        const tx = tr.fromX + (tr.toX - tr.fromX) * trailT;
        const ty = tr.fromY + (tr.toY - tr.fromY) * trailT;
        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = color;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.lineTo(x, y);
        ctx.stroke();

        const sprite = getPersonSprite(color, outlineColor, travelerPx, dpr);
        const sw = sprite.width / dpr;
        const sh = sprite.height / dpr;
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, x - sw / 2, y - sh / 2, sw, sh);
      }
      travelersRef.current = nextTravelers;

      // Etichette delle zone
      ctx.globalAlpha = 1;
      ctx.font = scope === 'centre' ? '600 13px "DM Mono", ui-monospace, monospace' : '600 11px "DM Mono", ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      for (const p of zonePlans) {
        const zone = viewData.zones[p.id];
        if (!zone) continue;
        // Evita sovrapposizioni tra Burano/Mazzorbo nella vista laguna mostrando Mazzorbo solo se selezionata
        if (scope === 'lagoon' && (p.id === 'mazzorbo' || p.id === 'vignole') && effectiveFocus !== p.id) continue;
        const [lx, ly] = zone.label;
        const isFocused = effectiveFocus === p.id;
        const isDimmed = effectiveFocus !== null && !isFocused;
        ctx.globalAlpha = isDimmed ? 0.32 : 0.96;

        const labelText = p.id === 'torcello' ? 'Torcello' : p.name;
        ctx.lineWidth = 4;
        ctx.strokeStyle = isDark ? 'rgba(12, 17, 20, 0.88)' : 'rgba(235, 227, 201, 0.94)';
        ctx.strokeText(labelText, lx, ly);
        ctx.fillStyle = isFocused ? p.color : inkColor;
        ctx.fillText(labelText, lx, ly);
      }

      // Anno in grande nell'angolo in alto a destra
      ctx.globalAlpha = 0.94;
      ctx.textAlign = 'right';
      ctx.textBaseline = 'top';
      ctx.font = '700 32px "DM Mono", ui-monospace, monospace';
      ctx.lineWidth = 5;
      ctx.strokeStyle = groundColor;
      ctx.strokeText(String(activeYear), W - 16, 12);
      ctx.fillStyle = inkColor;
      ctx.fillText(String(activeYear), W - 16, 12);

      if (motionEnabled || activeTravelers > 0) {
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [viewData, scope, zonePlans, selectedZoneId, hasDetailedZones, theme, motionEnabled, activeYear]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas || !viewData || !hasDetailedZones) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * viewData.width;
    const my = ((e.clientY - rect.top) / rect.height) * viewData.height;

    let bestId: string | null = null;
    let bestDistSq = 78 * 78;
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
      {/* Barra stato e controlli Play 1871-2025 / Movimento */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)]">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs font-mono">
          <span className="text-[var(--ink)] font-bold text-sm tabular-nums">
            {summary.label}: {summary.residents.toLocaleString(locale)}
          </span>
          <span className="text-[var(--c-vaporetto)] tabular-nums">
            {r('mapPeopleCount', { people: summary.people.toLocaleString(locale), unit })}
          </span>
          {flowDelta !== null && flowDelta !== 0 && (
            <span className={`tabular-nums font-semibold ${flowDelta < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
              {flowDelta > 0
                ? `+${flowDelta.toLocaleString(locale)}`
                : `−${Math.abs(flowDelta).toLocaleString(locale)}`}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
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

      {/* Avviso trasparente sugli anni 1871-2000 (quando il dettaglio per singolo sestiere/isola non è disponibile) */}
      {!hasDetailedZones && (
        <div className="px-3 py-2 rounded-lg bg-[var(--ground)]/60 border border-[var(--rule)] text-[11px] font-mono text-[var(--ink-3)]">
          {r('mapPre2001Note', { year: activeYear })}
        </div>
      )}

      {/* Canvas mappa */}
      <div
        className={`relative w-full rounded-xl overflow-hidden border border-[var(--rule)] bg-[var(--water)] ${
          scope === 'centre' ? 'aspect-[1000/660]' : 'aspect-[640/760] max-h-[600px] mx-auto'
        }`}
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
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="w-full h-full block cursor-pointer"
          role="img"
          aria-label={r('mapAriaLabel', { year: activeYear, dots: summary.people.toLocaleString(locale) })}
        />
      </div>

      {/* Legenda flusso arrivi / partenze */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--ink-3)]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 inline-block" />
            {r('mapLegendArrive')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400 inline-block" />
            {r('mapLegendLeave')}
          </span>
        </div>
        <span>1 = {unit}</span>
      </div>

      <p className="text-[11px] font-mono text-[var(--ink-3)] leading-relaxed">
        {r('mapMethodNote', { unit })}
      </p>
    </div>
  );
};
