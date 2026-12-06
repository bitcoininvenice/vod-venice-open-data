'use client';

import React, { useEffect, useRef } from 'react';

interface CentreGeometry {
  width: number;
  height: number;
  islands: number[][][];
}

let cachedGeometryPromise: Promise<CentreGeometry | null> | null = null;

function loadVeniceGeometry(): Promise<CentreGeometry | null> {
  if (!cachedGeometryPromise) {
    cachedGeometryPromise = fetch('/data/residenti-map.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((raw: { centre?: CentreGeometry } | null) => raw?.centre ?? null)
      .catch(() => null);
  }
  return cachedGeometryPromise;
}

interface RouteDef {
  id: string;
  color: string;
  glow: string;
  points: [number, number][];
  speed: number;
  particles: number;
}

// Rotte reali lungo il Canal Grande, Canale della Giudecca e Laguna Nord (coordinate 1000x660 di residenti-map.json)
const LAGOON_ROUTES: RouteDef[] = [
  {
    id: 'canal-grande',
    color: '#38bdf8',
    glow: 'rgba(56, 189, 248, 0.75)',
    points: [
      [225, 265],
      [275, 224],
      [352, 208],
      [440, 212],
      [505, 250],
      [485, 310],
      [434, 345],
      [472, 392],
      [568, 408],
      [698, 412],
      [840, 448],
      [965, 495],
    ],
    speed: 0.042,
    particles: 5,
  },
  {
    id: 'giudecca',
    color: '#2dd4bf',
    glow: 'rgba(45, 212, 191, 0.72)',
    points: [
      [142, 418],
      [252, 466],
      [388, 502],
      [518, 472],
      [626, 444],
      [756, 466],
      [938, 536],
    ],
    speed: 0.033,
    particles: 4,
  },
  {
    id: 'laguna-nord',
    color: '#f59e0b',
    glow: 'rgba(245, 158, 11, 0.72)',
    points: [
      [210, 210],
      [318, 132],
      [468, 114],
      [608, 178],
      [735, 248],
      [880, 210],
    ],
    speed: 0.028,
    particles: 3,
  },
];

interface LandmarkBeacon {
  label: string;
  x: number;
  y: number;
  color: string;
  phase: number;
}

const LANDMARKS: LandmarkBeacon[] = [
  { label: 'P.le Roma', x: 248, y: 274, color: '#a6e36a', phase: 0.2 },
  { label: 'Ferrovia', x: 282, y: 218, color: '#38bdf8', phase: 1.1 },
  { label: 'Rialto', x: 498, y: 276, color: '#38bdf8', phase: 2.0 },
  { label: 'San Marco', x: 565, y: 392, color: '#2dd4bf', phase: 2.8 },
  { label: 'Arsenale', x: 718, y: 378, color: '#f59e0b', phase: 3.7 },
  { label: 'Giudecca', x: 416, y: 530, color: '#2dd4bf', phase: 4.5 },
];

function samplePolyline(points: [number, number][], t: number): [number, number] {
  const n = points.length - 1;
  if (n <= 0) return points[0] ?? [0, 0];
  const clamped = ((t % 1) + 1) % 1;
  const scaled = clamped * n;
  const idx = Math.min(n - 1, Math.floor(scaled));
  const frac = scaled - idx;
  const [x0, y0] = points[idx];
  const [x1, y1] = points[idx + 1];
  return [x0 + (x1 - x0) * frac, y0 + (y1 - y0) * frac];
}

interface VeniceLagoonCanvasProps {
  variant: 'hero' | 'card';
  className?: string;
}

// Limite a ~24 fps per non impegnare il main thread durante scroll e caricamento iniziale
const FRAME_INTERVAL_MS = 42;

/**
 * Tela cartografica animata con le 121 isole reali di Venezia (OpenStreetMap, da /data/residenti-map.json)
 * e le tracce luminose di vaporetti e linee lagunari.
 * Progettata per zero forced reflow (dimensioni lette solo via ResizeObserver) e avvio differito a browser libero.
 */
export const VeniceLagoonCanvas: React.FC<VeniceLagoonCanvasProps> = ({ variant, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({ x: 0.5, y: 0.5, active: false });
  const rectRef = useRef<{ left: number; top: number; width: number; height: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    let visible = true;
    let geometry: CentreGeometry | null = null;
    let lastDrawMs = 0;

    const prefersReduced =
      typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;

    const applySize = (w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = w;
      height = h;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    };

    const drawFrame = (nowMs: number) => {
      if (!width || !height) return;
      const t = prefersReduced ? 12 : nowMs / 1000;

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      // Griglia cartografica sottile
      const gridStep = variant === 'hero' ? 48 : 28;
      ctx.fillStyle = variant === 'hero' ? 'rgba(148, 163, 184, 0.09)' : 'rgba(148, 163, 184, 0.14)';
      for (let gx = gridStep / 2; gx < width; gx += gridStep) {
        for (let gy = gridStep / 2; gy < height; gy += gridStep) {
          ctx.fillRect(gx, gy, 1.1, 1.1);
        }
      }

      if (geometry) {
        const gw = geometry.width || 1000;
        const gh = geometry.height || 660;
        const padX = variant === 'hero' ? 0.04 : 0.06;
        const padY = variant === 'hero' ? 0.06 : 0.08;
        const availW = width * (1 - padX * 2);
        const availH = height * (1 - padY * 2);
        const scale =
          variant === 'hero'
            ? Math.max(availW / gw, availH / gh) * 0.92
            : Math.min(availW / gw, availH / gh);

        // Lieve parallasse sul puntatore in modalità card
        const shiftX = variant === 'card' && pointerRef.current.active ? (pointerRef.current.x - 0.5) * -10 : 0;
        const shiftY = variant === 'card' && pointerRef.current.active ? (pointerRef.current.y - 0.5) * -8 : 0;
        const ox = (width - gw * scale) / 2 + shiftX;
        const oy = (height - gh * scale) / 2 + (variant === 'hero' ? height * 0.04 : 0) + shiftY;

        // Bagliore lagunare dietro il centro storico
        const glowGrad = ctx.createRadialGradient(
          ox + gw * 0.52 * scale,
          oy + gh * 0.48 * scale,
          10,
          ox + gw * 0.52 * scale,
          oy + gh * 0.48 * scale,
          gw * 0.52 * scale
        );
        glowGrad.addColorStop(0, variant === 'hero' ? 'rgba(56, 189, 248, 0.10)' : 'rgba(56, 189, 248, 0.15)');
        glowGrad.addColorStop(0.55, variant === 'hero' ? 'rgba(45, 212, 191, 0.04)' : 'rgba(45, 212, 191, 0.06)');
        glowGrad.addColorStop(1, 'rgba(5, 11, 19, 0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, width, height);

        // 121 isole autentiche di Venezia (OpenStreetMap)
        ctx.beginPath();
        for (const island of geometry.islands) {
          for (const ring of island) {
            if (ring.length < 4) continue;
            ctx.moveTo(ox + ring[0] * scale, oy + ring[1] * scale);
            for (let i = 2; i < ring.length; i += 2) {
              ctx.lineTo(ox + ring[i] * scale, oy + ring[i + 1] * scale);
            }
            ctx.closePath();
          }
        }
        ctx.fillStyle = variant === 'hero' ? 'rgba(18, 36, 54, 0.46)' : 'rgba(20, 42, 64, 0.85)';
        ctx.fill('evenodd');
        ctx.strokeStyle = variant === 'hero' ? 'rgba(92, 200, 255, 0.22)' : 'rgba(92, 200, 255, 0.42)';
        ctx.lineWidth = variant === 'hero' ? 0.85 : 1.05;
        ctx.stroke();

        // Rotte di navigazione animate + particelle vaporetti
        for (const route of LAGOON_ROUTES) {
          ctx.beginPath();
          route.points.forEach(([px, py], idx) => {
            const x = ox + px * scale;
            const y = oy + py * scale;
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.strokeStyle = variant === 'hero' ? `${route.color}26` : `${route.color}55`;
          ctx.lineWidth = variant === 'hero' ? 1.4 : 1.8;
          ctx.setLineDash([5, 6]);
          ctx.lineDashOffset = -t * 16;
          ctx.stroke();
          ctx.setLineDash([]);

          for (let p = 0; p < route.particles; p++) {
            const progress = (t * route.speed + p / route.particles) % 1;
            const [rx, ry] = samplePolyline(route.points, progress);
            const [tx, ty] = samplePolyline(route.points, Math.max(0, progress - 0.032));
            const sx = ox + rx * scale;
            const sy = oy + ry * scale;
            const stx = ox + tx * scale;
            const sty = oy + ty * scale;

            const trail = ctx.createLinearGradient(stx, sty, sx, sy);
            trail.addColorStop(0, 'rgba(5, 11, 19, 0)');
            trail.addColorStop(1, route.glow);
            ctx.beginPath();
            ctx.moveTo(stx, sty);
            ctx.lineTo(sx, sy);
            ctx.strokeStyle = trail;
            ctx.lineWidth = variant === 'hero' ? 2.2 : 2.8;
            ctx.lineCap = 'round';
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(sx, sy, variant === 'hero' ? 2.4 : 3.1, 0, Math.PI * 2);
            ctx.fillStyle = '#f8fafc';
            ctx.fill();
          }
        }

        // Pontili principali con pulsazione morbida (solo in modalità card)
        if (variant === 'card') {
          ctx.font = '500 10px "DM Mono", ui-monospace, monospace';
          for (const lm of LANDMARKS) {
            const lx = ox + lm.x * scale;
            const ly = oy + lm.y * scale;
            const pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + lm.phase);

            ctx.beginPath();
            ctx.arc(lx, ly, 4 + pulse * 6, 0, Math.PI * 2);
            ctx.strokeStyle = `${lm.color}${Math.round((0.45 - pulse * 0.35) * 255)
              .toString(16)
              .padStart(2, '0')}`;
            ctx.lineWidth = 1;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = lm.color;
            ctx.fill();

            ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
            ctx.fillText(lm.label, lx + 7, ly + 3);
          }
        }
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      if (cancelled) return;
      if (visible && document.visibilityState === 'visible' && now - lastDrawMs >= FRAME_INTERVAL_MS) {
        lastDrawMs = now;
        drawFrame(now);
      }
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    // Usa ResizeObserver.contentRect invece di getBoundingClientRect() -> ZERO forced synchronous reflow
    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver((entries) => {
            const cr = entries[0]?.contentRect;
            if (!cr) return;
            applySize(cr.width, cr.height);
            rectRef.current = null;
            if (geometry) drawFrame(performance.now());
          })
        : null;
    ro?.observe(canvas);

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              visible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.02 }
          )
        : null;
    io?.observe(canvas);

    // Differenzia il caricamento della geometria a dopo il primo paint per non occupare la catena critica
    const startBoot = () => {
      if (cancelled) return;
      loadVeniceGeometry().then((geom) => {
        if (cancelled) return;
        geometry = geom;
        if (width && height) drawFrame(performance.now());
        if (!prefersReduced) {
          rafId = window.requestAnimationFrame(tick);
        }
      });
    };

    let idleId = 0;
    let timerId = 0;
    if (typeof window.requestIdleCallback === 'function') {
      idleId = window.requestIdleCallback(startBoot, { timeout: 600 });
    } else {
      timerId = globalThis.setTimeout(startBoot, 350) as unknown as number;
    }

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      if (idleId && typeof window.cancelIdleCallback === 'function') {
        window.cancelIdleCallback(idleId);
      }
      if (timerId) {
        globalThis.clearTimeout(timerId);
      }
      ro?.disconnect();
      io?.disconnect();
    };
  }, [variant]);

  const handlePointerEnter = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (variant !== 'card') return;
    const rect = e.currentTarget.getBoundingClientRect();
    rectRef.current = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (variant !== 'card') return;
    const rect = rectRef.current;
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    pointerRef.current = {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      active: true,
    };
  };

  const handlePointerLeave = () => {
    pointerRef.current.active = false;
    rectRef.current = null;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      aria-hidden="true"
      className={`block w-full h-full ${className}`}
    />
  );
};
