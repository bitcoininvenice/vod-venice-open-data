'use client';

import React, { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  Activity,
  ArrowRightLeft,
  ExternalLink,
  GitBranch,
  Pause,
  Play,
  RotateCcw,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  DEMOGRAPHIC_MOVEMENT,
  relationsForNode,
  type DemographicZoneKey,
  type FlowNode,
  type FlowSexFilter,
  type MigrationOriginKey,
} from '@/lib/demographicMovement';
import { type ResidentsMonthlyRecord } from '@/lib/residentsHistory';
import { formatYearMonth } from '@/lib/anprResidents';

const MOV = DEMOGRAPHIC_MOVEMENT;

type MovementTab = 'flows' | 'balance2026' | 'age' | 'engines';

function subscribeReducedMotion(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
}

function getReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function signedInt(n: number, locale: string): string {
  const abs = Math.abs(n).toLocaleString(locale);
  if (n > 0) return `+${abs}`;
  if (n < 0) return `−${abs}`;
  return '0';
}

// Geometria reale OpenStreetMap (Terraferma + Centro Storico + Laguna) in proiezione Mercatore 1:1
interface MovementMapPayload {
  width: number;
  height: number;
  land: number[][][];
  nodes: Record<string, [number, number]>;
}

const DEFAULT_MAP_W = 760;
const DEFAULT_MAP_H = 700;

function ringsToSvgPath(polygons: number[][][]): string {
  const parts: string[] = [];
  for (const poly of polygons) {
    for (const ring of poly) {
      if (ring.length < 6) continue;
      let seg = `M${ring[0]} ${ring[1]}`;
      for (let i = 2; i < ring.length; i += 2) {
        seg += `L${ring[i]} ${ring[i + 1]}`;
      }
      parts.push(`${seg}Z`);
    }
  }
  return parts.join('');
}

// Coordinate fallback 1:1 coerenti con movimento-map.json durante il caricamento iniziale
const FALLBACK_NODE_PX: Record<string, [number, number]> = {
  'centro-storico': [432, 235],
  lido: [501, 323],
  pellestrina: [382, 660],
  murano: [477, 179],
  burano: [592, 106],
  favaro: [348, 48],
  carpenedo: [272, 51],
  mestre: [253, 94],
  zelarino: [187, 54],
  chirignago: [177, 108],
  marghera: [211, 159],
};

// Offset etichette calibrati sulla geometria reale OSM per evitare sovrapposizioni
const NODE_LABEL_OFFSETS: Record<string, { dx: number; dy: number; anchor?: 'start' | 'middle' | 'end' }> = {
  'centro-storico': { dx: 0, dy: 24, anchor: 'middle' },
  lido: { dx: 14, dy: 5, anchor: 'start' },
  pellestrina: { dx: 14, dy: 4, anchor: 'start' },
  murano: { dx: 12, dy: -6, anchor: 'start' },
  burano: { dx: 0, dy: -14, anchor: 'middle' },
  favaro: { dx: 12, dy: -10, anchor: 'start' },
  carpenedo: { dx: 0, dy: -15, anchor: 'middle' },
  mestre: { dx: 12, dy: 4, anchor: 'start' },
  zelarino: { dx: -8, dy: -14, anchor: 'end' },
  chirignago: { dx: -12, dy: 4, anchor: 'end' },
  marghera: { dx: -12, dy: 18, anchor: 'end' },
};

interface DemographicMovementSectionProps {
  monthlyHistory: ResidentsMonthlyRecord[];
  theme: 'notte' | 'carta';
  locale: string;
}

export const DemographicMovementSection: React.FC<DemographicMovementSectionProps> = ({
  monthlyHistory,
  theme,
  locale,
}) => {
  const { t } = useTranslation();
  const m = (key: string, params?: Record<string, string | number>) =>
    t(`ui.residentsMovement.${key}`, params);
  const isLight = theme === 'carta';
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);

  const [tab, setTab] = useState<MovementTab>('flows');

  const tabs: { id: MovementTab; label: string; icon: React.ReactNode }[] = [
    { id: 'flows', label: m('tabFlows'), icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
    { id: 'balance2026', label: m('tabBalance2026'), icon: <GitBranch className="w-3.5 h-3.5" /> },
    { id: 'age', label: m('tabAge'), icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'engines', label: m('tabEngines'), icon: <Activity className="w-3.5 h-3.5" /> },
  ];

  return (
    <section
      aria-labelledby="demographic-movement-title"
      className="p-4 sm:p-6 rounded-2xl bg-[var(--surface)] border border-[var(--rule)] flex flex-col gap-5"
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2
              id="demographic-movement-title"
              className="text-lg sm:text-xl font-bold text-[var(--ink)] tracking-tight"
            >
              {m('sectionTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-3)] mt-1">{m('sectionSubtitle')}</p>
          </div>
          <a
            href={MOV.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-mono text-[var(--c-vaporetto)] hover:underline shrink-0"
          >
            <span>{m('sourceLink')}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Barra tab scorrevole su mobile */}
        <div
          role="tablist"
          aria-label={m('sectionTitle')}
          className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto sm:overflow-visible -mx-4 px-4 sm:mx-0 sm:px-0 pb-1 sm:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.id)}
                className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-mono border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--c-vaporetto)]/18 text-[var(--c-vaporetto)] border-[var(--c-vaporetto)]/50 font-semibold'
                    : 'bg-[var(--ground)]/60 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {tab === 'flows' && (
        <InternalFlowsPanel
          m={m}
          isLight={isLight}
          locale={locale}
          reducedMotion={reducedMotion}
        />
      )}
      {tab === 'balance2026' && (
        <MonthlyBalanceFlowPanel
          monthlyHistory={monthlyHistory}
          m={m}
          isLight={isLight}
          locale={locale}
          reducedMotion={reducedMotion}
        />
      )}
      {tab === 'age' && <AgeButterflyPanel m={m} isLight={isLight} locale={locale} />}
      {tab === 'engines' && <TwoEnginesPanel m={m} isLight={isLight} locale={locale} />}
    </section>
  );
};

/* ============================================================================
 * TAB 1: Mappa animata dei flussi interni (Dove vanno i veneziani 2018-2025)
 * ============================================================================ */

interface PanelCommonProps {
  m: (key: string, params?: Record<string, string | number>) => string;
  isLight: boolean;
  locale: string;
}

const InternalFlowsPanel: React.FC<PanelCommonProps & { reducedMotion: boolean }> = ({
  m,
  isLight,
  locale,
  reducedMotion,
}) => {
  const years = MOV.internalFlows.byYear;
  const [yearIdx, setYearIdx] = useState(Math.max(0, years.length - 1));
  const [focusId, setFocusId] = useState<string>('centro-storico');
  const [directionMode, setDirectionMode] = useState<'both' | 'out' | 'in'>('both');
  const [sexFilter, setSexFilter] = useState<FlowSexFilter>('all');
  const [playing, setPlaying] = useState(false);
  const [mapGeom, setMapGeom] = useState<MovementMapPayload | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ startX: number; startY: number; panX: number; panY: number; moved: boolean } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch('/data/movimento-map.json?v=1', { signal: ctrl.signal })
      .then((res) => (res.ok ? (res.json() as Promise<MovementMapPayload>) : null))
      .then((payload) => {
        if (payload?.land?.length) setMapGeom(payload);
      })
      .catch(() => {
        // mantiene i nodi di fallback se la geometria non risponde
      });
    return () => ctrl.abort();
  }, []);

  useEffect(() => {
    if (!playing || years.length < 2) return;
    const id = window.setInterval(() => {
      setYearIdx((prev) => (prev + 1) % years.length);
    }, 1500);
    return () => window.clearInterval(id);
  }, [playing, years.length]);

  const activeYearData = years[yearIdx] ?? years[years.length - 1];
  const focusNode: FlowNode =
    MOV.internalFlows.nodes.find((n) => n.id === focusId) ?? MOV.internalFlows.nodes[0];

  const { totalOut, totalIn, net, relations } = useMemo(
    () => relationsForNode(activeYearData, focusNode.id, sexFilter),
    [activeYearData, focusNode.id, sexFilter],
  );

  const mapW = mapGeom?.width ?? DEFAULT_MAP_W;
  const mapH = mapGeom?.height ?? DEFAULT_MAP_H;

  const landPathD = useMemo(
    () => (mapGeom ? ringsToSvgPath(mapGeom.land) : ''),
    [mapGeom],
  );

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const coords = mapGeom?.nodes ?? FALLBACK_NODE_PX;
    for (const n of MOV.internalFlows.nodes) {
      const pair = coords[n.id] ?? FALLBACK_NODE_PX[n.id] ?? [mapW / 2, mapH / 2];
      map.set(n.id, { x: pair[0], y: pair[1] });
    }
    return map;
  }, [mapGeom, mapW, mapH]);

  const maxFlow = Math.max(
    1,
    ...relations.map((rel) => Math.max(rel.outCount, rel.inCount)),
  );
  const focusPos = positions.get(focusNode.id) ?? { x: mapW / 2, y: mapH / 2 };

  // ViewBox dinamico con zoom centrato sull'asse Mestre–Centro Storico–Lido
  const vbW = mapW / zoom;
  const vbH = mapH / zoom;
  const anchorX = 370;
  const anchorY = 235;
  const vbX = Math.max(-120, Math.min(mapW - vbW + 120, anchorX - vbW / 2 - pan.x));
  const vbY = Math.max(-120, Math.min(mapH - vbH + 120, anchorY - vbH / 2 - pan.y));

  // Palette coerente con ResidentsDotMap e la mappa principale di VOD
  const outColor = isLight ? '#be123c' : '#fb7185';
  const inColor = isLight ? '#0369a1' : '#38bdf8';
  const waterFill = isLight ? '#dce8ef' : '#071019';
  const landFill = isLight ? '#efe6d2' : '#18293b';
  const landStroke = isLight ? '#bfb399' : '#2c445c';

  return (
    <div className="flex flex-col gap-4">
      {/* Intestazione e controlli */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-[var(--ink-2)]">
          {m('flowsLead', { zone: focusNode.name, year: activeYearData.year })}
        </p>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ground)]/70 p-0.5">
            {(['all', 'm', 'f'] as const).map((sex) => (
              <button
                key={sex}
                type="button"
                aria-pressed={sexFilter === sex}
                onClick={() => setSexFilter(sex)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                  sexFilter === sex
                    ? 'bg-[var(--c-motoscafo)]/20 text-[var(--c-motoscafo)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {m(`sex_${sex}`)}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ground)]/70 p-0.5">
            {(['both', 'out', 'in'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                aria-pressed={directionMode === mode}
                onClick={() => setDirectionMode(mode)}
                className={`px-2.5 py-1 rounded-md text-xs font-mono transition-colors cursor-pointer ${
                  directionMode === mode
                    ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] font-semibold'
                    : 'text-[var(--ink-2)] hover:text-[var(--ink)]'
                }`}
              >
                {m(`flowsMode_${mode}`)}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-[var(--ground)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--c-vaporetto)] transition-colors cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? m('pause') : m('playYears', { from: years[0]?.year, to: years[years.length - 1]?.year })}</span>
          </button>
        </div>
      </div>

      {/* KPI sintetici del quartiere selezionato */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col gap-0.5">
          <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{m('flowsOut')}</span>
          <strong className={`text-lg sm:text-xl font-mono font-bold tabular-nums ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
            −{totalOut.toLocaleString(locale)}
          </strong>
        </div>
        <div className="p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col gap-0.5">
          <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{m('flowsIn')}</span>
          <strong className={`text-lg sm:text-xl font-mono font-bold tabular-nums ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
            +{totalIn.toLocaleString(locale)}
          </strong>
        </div>
        <div className="p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col gap-0.5">
          <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{m('flowsNet')}</span>
          <strong
            className={`text-lg sm:text-xl font-mono font-bold tabular-nums ${
              net < 0
                ? isLight
                  ? 'text-rose-700'
                  : 'text-rose-400'
                : isLight
                  ? 'text-emerald-700'
                  : 'text-emerald-400'
            }`}
          >
            {signedInt(net, locale)}
          </strong>
        </div>
      </div>

      {/* Mappa reale OpenStreetMap di Venezia, Laguna e Terraferma con archi e particelle animate */}
      <div
        className="-mx-4 sm:mx-0 sm:rounded-xl border-y sm:border border-[var(--rule)] overflow-hidden relative"
        style={{ backgroundColor: waterFill }}
      >
        {/* Controlli zoom in alto a destra (come ResidentsDotMap) */}
        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 rounded-lg bg-[var(--surface)]/90 backdrop-blur border border-[var(--rule)] p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, Number((z * 1.35).toFixed(2))))}
            aria-label="Zoom +"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]/50 transition-colors cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              setZoom((z) => {
                const next = Math.max(1, Number((z / 1.35).toFixed(2)));
                if (next === 1) setPan({ x: 0, y: 0 });
                return next;
              })
            }
            aria-label="Zoom -"
            className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]/50 transition-colors cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          {(zoom > 1 || pan.x !== 0 || pan.y !== 0) && (
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              aria-label="Reset zoom"
              className="w-7 h-7 inline-flex items-center justify-center rounded-md text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]/50 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <svg
          viewBox={`${vbX.toFixed(1)} ${vbY.toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}`}
          preserveAspectRatio="xMidYMid meet"
          className={`w-full h-[420px] sm:h-[500px] lg:h-[540px] block select-none ${zoom > 1 ? 'cursor-grab active:cursor-grabbing touch-none' : ''}`}
          role="img"
          aria-label={m('flowsMapAria', { zone: focusNode.name, year: activeYearData.year })}
          onPointerDown={(e) => {
            if (zoom <= 1) return;
            dragRef.current = { startX: e.clientX, startY: e.clientY, panX: pan.x, panY: pan.y, moved: false };
          }}
          onPointerMove={(e) => {
            const d = dragRef.current;
            if (!d) return;
            const dx = e.clientX - d.startX;
            const dy = e.clientY - d.startY;
            if (Math.hypot(dx, dy) > 4) d.moved = true;
            const scale = vbH / 480;
            setPan({ x: d.panX + dx * scale, y: d.panY + dy * scale });
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
          }}
        >
          {/* Acqua lagunare */}
          <rect x={-200} y={-200} width={mapW + 400} height={mapH + 400} fill={waterFill} />

          {/* Geometria reale OpenStreetMap: Terraferma, Venezia, Murano, Burano, Lido, Pellestrina e tutte le isole */}
          {landPathD && (
            <path
              d={landPathD}
              fill={landFill}
              fillRule="evenodd"
              stroke={landStroke}
              strokeWidth={1 / Math.sqrt(zoom)}
              strokeLinejoin="round"
            />
          )}

          {/* Archi di flusso animati */}
          {relations.map((rel) => {
            const p = positions.get(rel.peer.id);
            if (!p) return null;
            const dx = p.x - focusPos.x;
            const dy = p.y - focusPos.y;
            const dist = Math.hypot(dx, dy) || 1;
            const nx = -dy / dist;
            const ny = dx / dist;
            const bend = Math.min(54, Math.max(18, dist * 0.18));

            const outCtrlX = (focusPos.x + p.x) / 2 + nx * bend;
            const outCtrlY = (focusPos.y + p.y) / 2 + ny * bend;
            const outPath = `M ${focusPos.x.toFixed(1)} ${focusPos.y.toFixed(1)} Q ${outCtrlX.toFixed(1)} ${outCtrlY.toFixed(1)} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`;

            const inCtrlX = (focusPos.x + p.x) / 2 - nx * bend;
            const inCtrlY = (focusPos.y + p.y) / 2 - ny * bend;
            const inPath = `M ${p.x.toFixed(1)} ${p.y.toFixed(1)} Q ${inCtrlX.toFixed(1)} ${inCtrlY.toFixed(1)} ${focusPos.x.toFixed(1)} ${focusPos.y.toFixed(1)}`;

            const showOut = (directionMode === 'both' || directionMode === 'out') && rel.outCount > 0;
            const showIn = (directionMode === 'both' || directionMode === 'in') && rel.inCount > 0;

            const invZ = 1 / Math.pow(zoom, 0.55);
            const outWidth = (1.3 + (rel.outCount / maxFlow) * 5.2) * invZ;
            const inWidth = (1.3 + (rel.inCount / maxFlow) * 5.2) * invZ;
            const outParticles = Math.min(4, Math.max(1, Math.round((rel.outCount / maxFlow) * 4)));
            const inParticles = Math.min(4, Math.max(1, Math.round((rel.inCount / maxFlow) * 4)));
            const durOut = (2.6 + (1 - rel.outCount / maxFlow) * 1.4).toFixed(2);
            const durIn = (2.6 + (1 - rel.inCount / maxFlow) * 1.4).toFixed(2);

            return (
              <g key={rel.peer.id}>
                {showOut && (
                  <>
                    <path
                      d={outPath}
                      fill="none"
                      stroke={outColor}
                      strokeWidth={outWidth}
                      strokeOpacity={0.32 + (rel.outCount / maxFlow) * 0.48}
                      strokeLinecap="round"
                    />
                    {!reducedMotion &&
                      Array.from({ length: outParticles }, (_, idx) => (
                        <circle
                          key={`o-${idx}`}
                          r={Math.min(4.4, 2.3 + (rel.outCount / maxFlow) * 2) * invZ}
                          fill={outColor}
                          fillOpacity="0.95"
                        >
                          <animateMotion
                            dur={`${durOut}s`}
                            begin={`${((idx / outParticles) * Number(durOut)).toFixed(2)}s`}
                            repeatCount="indefinite"
                            path={outPath}
                          />
                        </circle>
                      ))}
                  </>
                )}

                {showIn && (
                  <>
                    <path
                      d={inPath}
                      fill="none"
                      stroke={inColor}
                      strokeWidth={inWidth}
                      strokeOpacity={0.28 + (rel.inCount / maxFlow) * 0.48}
                      strokeLinecap="round"
                    />
                    {!reducedMotion &&
                      Array.from({ length: inParticles }, (_, idx) => (
                        <circle
                          key={`i-${idx}`}
                          r={Math.min(4.2, 2.1 + (rel.inCount / maxFlow) * 1.9) * invZ}
                          fill={inColor}
                          fillOpacity="0.92"
                        >
                          <animateMotion
                            dur={`${durIn}s`}
                            begin={`${((idx / inParticles) * Number(durIn)).toFixed(2)}s`}
                            repeatCount="indefinite"
                            path={inPath}
                          />
                        </circle>
                      ))}
                  </>
                )}
              </g>
            );
          })}

          {/* Nodi cliccabili dei quartieri sulle posizioni geografiche reali */}
          {MOV.internalFlows.nodes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const isFocus = node.id === focusNode.id;
            const rel = relations.find((r) => r.peer.id === node.id);
            const invZ = 1 / Math.pow(zoom, 0.55);
            const r = (isFocus
              ? 11
              : Math.min(9.5, 5.5 + ((rel?.total ?? 0) / (maxFlow * 1.6)) * 4.5)) * invZ;
            const offset = NODE_LABEL_OFFSETS[node.id] ?? { dx: 0, dy: 20, anchor: 'middle' };

            return (
              <g
                key={node.id}
                onClick={() => {
                  if (dragRef.current?.moved) return;
                  setFocusId(node.id);
                }}
                className="cursor-pointer"
                role="button"
                tabIndex={0}
                aria-label={`${node.name}: ${isFocus ? m('flowsSelected') : `${rel?.outCount ?? 0} / ${rel?.inCount ?? 0}`}`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFocusId(node.id);
                  }
                }}
              >
                {isFocus && (
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={r + 7 * invZ}
                    fill={isLight ? '#d97706' : '#fbbf24'}
                    fillOpacity="0.25"
                  />
                )}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={r}
                  fill={isFocus ? (isLight ? '#d97706' : '#fbbf24') : isLight ? '#1e293b' : '#e2e8f0'}
                  stroke={isLight ? '#ffffff' : '#071019'}
                  strokeWidth={2.4 * invZ}
                />
                <text
                  x={pos.x + offset.dx * invZ}
                  y={pos.y + offset.dy * invZ}
                  textAnchor={offset.anchor ?? 'middle'}
                  fill={isLight ? '#1c1917' : '#f1f5f9'}
                  stroke={isLight ? '#efe6d2' : '#071019'}
                  strokeWidth={4 * invZ}
                  paintOrder="stroke"
                  fontSize={(isFocus ? 13 : 11.5) * invZ}
                  fontWeight={isFocus ? '700' : '600'}
                  fontFamily="var(--font-sans)"
                >
                  {node.name}
                </text>
              </g>
            );
          })}
        </svg>

        {/* Legenda compatta in sovrimpressione */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 text-[11px] font-mono bg-[var(--ground)]/85 border-t border-[var(--rule)] text-[var(--ink-3)]">
          <div className="flex items-center gap-3 flex-wrap">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: outColor }} />
              {m('flowsLegendOut', { zone: focusNode.name })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: inColor }} />
              {m('flowsLegendIn', { zone: focusNode.name })}
            </span>
          </div>
          <span>{m('flowsTapHint')}</span>
        </div>
      </div>

      {/* Slider anni 2018-2025 */}
      <div className="flex flex-col gap-1">
        <input
          type="range"
          min={0}
          max={Math.max(0, years.length - 1)}
          value={yearIdx}
          onChange={(e) => {
            setPlaying(false);
            setYearIdx(Number(e.target.value));
          }}
          aria-label={m('flowsYearLabel', { year: activeYearData.year })}
          className="w-full h-2 rounded-full bg-[var(--track-bg)]"
        />
        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
          <span>{years[0]?.year}</span>
          <span className="text-[var(--ink)] font-semibold">
            {m('flowsYearLabel', { year: activeYearData.year })}
          </span>
          <span>{years[years.length - 1]?.year}</span>
        </div>
      </div>

      {/* Classifica principali destinazioni / provenienze */}
      <div className="flex flex-col divide-y divide-[var(--rule)] rounded-xl border border-[var(--rule)] bg-[var(--ground)]/50 overflow-hidden">
        <div className="grid grid-cols-[1.5fr_0.7fr_0.7fr_0.7fr] gap-2 px-3 py-2 text-[10px] font-mono uppercase text-[var(--ink-3)] bg-[var(--rule)]/30">
          <span>{m('colPeer')}</span>
          <span className="text-right">{m('flowsOut')}</span>
          <span className="text-right">{m('flowsIn')}</span>
          <span className="text-right">{m('flowsNet')}</span>
        </div>
        {relations.slice(0, 7).map((rel) => (
          <button
            key={rel.peer.id}
            type="button"
            onClick={() => setFocusId(rel.peer.id)}
            className="grid grid-cols-[1.5fr_0.7fr_0.7fr_0.7fr] items-center gap-2 px-3 py-2.5 text-xs font-mono text-left hover:bg-[var(--rule)]/25 transition-colors cursor-pointer"
          >
            <span className="font-sans font-semibold text-[var(--ink)] truncate">{rel.peer.name}</span>
            <span className={`text-right tabular-nums ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
              −{rel.outCount.toLocaleString(locale)}
            </span>
            <span className={`text-right tabular-nums ${isLight ? 'text-sky-700' : 'text-sky-400'}`}>
              +{rel.inCount.toLocaleString(locale)}
            </span>
            <span
              className={`text-right font-bold tabular-nums ${
                rel.net < 0
                  ? isLight
                    ? 'text-rose-700'
                    : 'text-rose-400'
                  : isLight
                    ? 'text-emerald-700'
                    : 'text-emerald-400'
              }`}
            >
              {signedInt(rel.net, locale)}
            </span>
          </button>
        ))}
      </div>

      {focusNode.id === 'centro-storico' && (() => {
        const w = activeYearData.withinHistoricCentre;
        const q12 = sexFilter === 'm' ? w.q1ToQ2M : sexFilter === 'f' ? w.q1ToQ2F : w.q1ToQ2;
        const q21 = sexFilter === 'm' ? w.q2ToQ1M : sexFilter === 'f' ? w.q2ToQ1F : w.q2ToQ1;
        return (
          <p className="text-xs text-[var(--ink-3)] leading-relaxed">
            {m('flowsWithinCentreNote', {
              year: activeYearData.year,
              total: (q12 + q21).toLocaleString(locale),
              q12: q12.toLocaleString(locale),
              q21: q21.toLocaleString(locale),
            })}
          </p>
        );
      })()}
    </div>
  );
};

/* ============================================================================
 * TAB 2: Bilancio demografico 2026 a flussi animati ("Perché cala il Centro Storico")
 * ============================================================================ */

const MonthlyBalanceFlowPanel: React.FC<
  PanelCommonProps & { monthlyHistory: ResidentsMonthlyRecord[]; reducedMotion: boolean }
> = ({ monthlyHistory, m, isLight, locale, reducedMotion }) => {
  // 'ytd' = cumulato tutti i mesi 2026; numero = indice del singolo mese
  const [selected, setSelected] = useState<'ytd' | number>('ytd');
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing || monthlyHistory.length === 0) return;
    const id = window.setInterval(() => {
      setSelected((prev) => {
        if (prev === 'ytd') return 0;
        return prev + 1 < monthlyHistory.length ? prev + 1 : 0;
      });
    }, 1300);
    return () => window.clearInterval(id);
  }, [playing, monthlyHistory.length]);

  const current = useMemo(() => {
    if (monthlyHistory.length === 0) return null;
    if (selected === 'ytd') {
      const first = monthlyHistory[0];
      const last = monthlyHistory[monthlyHistory.length - 1];
      const births = monthlyHistory.reduce((s, r) => s + r.flows.births, 0);
      const deaths = monthlyHistory.reduce((s, r) => s + r.flows.deaths, 0);
      const immigrants = monthlyHistory.reduce((s, r) => s + r.flows.immigrants, 0);
      const emigrants = monthlyHistory.reduce((s, r) => s + r.flows.emigrants, 0);
      const internalIn = monthlyHistory.reduce((s, r) => s + r.flows.internalIn, 0);
      const internalOut = monthlyHistory.reduce((s, r) => s + r.flows.internalOut, 0);
      return {
        label: m('balanceYtdLabel', {
          from: formatYearMonth(first.year, first.month, locale),
          to: formatYearMonth(last.year, last.month, locale),
        }),
        startPop: first.historicCentreInitial,
        endPop: last.historicCentre,
        delta: last.historicCentre - first.historicCentreInitial,
        births,
        deaths,
        naturalBalance: births - deaths,
        immigrants,
        emigrants,
        externalBalance: immigrants - emigrants,
        internalIn,
        internalOut,
        internalBalance: internalIn - internalOut,
      };
    }
    const rec = monthlyHistory[selected] ?? monthlyHistory[monthlyHistory.length - 1];
    return {
      label: formatYearMonth(rec.year, rec.month, locale),
      startPop: rec.historicCentreInitial,
      endPop: rec.historicCentre,
      delta: rec.deltaHistoricCentre,
      births: rec.flows.births,
      deaths: rec.flows.deaths,
      naturalBalance: rec.flows.naturalBalance,
      immigrants: rec.flows.immigrants,
      emigrants: rec.flows.emigrants,
      externalBalance: rec.flows.externalMigrationBalance,
      internalIn: rec.flows.internalIn,
      internalOut: rec.flows.internalOut,
      internalBalance: rec.flows.internalBalance,
    };
  }, [monthlyHistory, selected, locale, m]);

  if (!current) return null;

  const maxChannel = Math.max(
    1,
    current.births,
    current.deaths,
    current.immigrants,
    current.emigrants,
    current.internalIn,
    current.internalOut,
  );
  const maxAbsMonth = Math.max(1, ...monthlyHistory.map((r) => Math.abs(r.deltaHistoricCentre)));

  const channels = [
    {
      id: 'natural',
      title: m('channelNatural'),
      inLabel: m('births'),
      inVal: current.births,
      outLabel: m('deaths'),
      outVal: current.deaths,
      net: current.naturalBalance,
      inColor: isLight ? '#047857' : '#34d399',
      outColor: isLight ? '#be123c' : '#fb7185',
    },
    {
      id: 'external',
      title: m('channelExternal'),
      inLabel: m('immigrants'),
      inVal: current.immigrants,
      outLabel: m('emigrants'),
      outVal: current.emigrants,
      net: current.externalBalance,
      inColor: isLight ? '#0369a1' : '#38bdf8',
      outColor: isLight ? '#b45309' : '#fbbf24',
    },
    {
      id: 'internal',
      title: m('channelInternal'),
      inLabel: m('internalIn'),
      inVal: current.internalIn,
      outLabel: m('internalOut'),
      outVal: current.internalOut,
      net: current.internalBalance,
      inColor: isLight ? '#0f766e' : '#2dd4bf',
      outColor: isLight ? '#c2410c' : '#f97316',
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {/* Intestazione + selettore Cumulato / Play */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-sm font-semibold text-[var(--ink)] capitalize">{current.label}</span>
          <span className="text-xs font-mono text-[var(--ink-3)] tabular-nums">
            {`${current.startPop.toLocaleString(locale)} → ${current.endPop.toLocaleString(locale)} (${signedInt(current.delta, locale)})`}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={selected === 'ytd'}
            onClick={() => {
              setPlaying(false);
              setSelected('ytd');
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
              selected === 'ytd'
                ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] border-[var(--c-vaporetto)]/50 font-semibold'
                : 'bg-[var(--ground)]/60 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
            }`}
          >
            {m('balanceAll2026')}
          </button>
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-[var(--ground)] text-[var(--ink)] border border-[var(--rule)] hover:border-[var(--c-vaporetto)] transition-colors cursor-pointer"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{playing ? m('pause') : m('playMonths')}</span>
          </button>
        </div>
      </div>

      {/* I 3 canali di flusso animati */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {channels.map((ch) => {
          const inPct = Math.max(6, Math.round((ch.inVal / maxChannel) * 100));
          const outPct = Math.max(6, Math.round((ch.outVal / maxChannel) * 100));
          const netPos = ch.net >= 0;
          return (
            <div
              key={ch.id}
              className="p-4 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono uppercase tracking-wider text-[var(--ink-3)]">
                  {ch.title}
                </span>
                <span
                  className={`text-sm font-mono font-bold tabular-nums px-2 py-0.5 rounded-md border ${
                    netPos
                      ? isLight
                        ? 'bg-emerald-600/10 text-emerald-800 border-emerald-600/30'
                        : 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30'
                      : isLight
                        ? 'bg-rose-600/10 text-rose-800 border-rose-600/30'
                        : 'bg-rose-500/12 text-rose-400 border-rose-500/30'
                  }`}
                >
                  {signedInt(ch.net, locale)}
                </span>
              </div>

              {/* Entrate */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--ink-2)]">{ch.inLabel}</span>
                  <strong className="tabular-nums" style={{ color: ch.inColor }}>
                    +{ch.inVal.toLocaleString(locale)}
                  </strong>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--rule)]/60 overflow-hidden relative">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${inPct}%`, backgroundColor: ch.inColor }}
                  />
                  {!reducedMotion && (
                    <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 10">
                      <circle r="3" cy="5" fill="#ffffff" fillOpacity="0.65">
                        <animate attributeName="cx" from="0" to={String(inPct)} dur="2.2s" repeatCount="indefinite" />
                      </circle>
                    </svg>
                  )}
                </div>
              </div>

              {/* Uscite */}
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="text-[var(--ink-2)]">{ch.outLabel}</span>
                  <strong className="tabular-nums" style={{ color: ch.outColor }}>
                    −{ch.outVal.toLocaleString(locale)}
                  </strong>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--rule)]/60 overflow-hidden relative">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${outPct}%`, backgroundColor: ch.outColor }}
                  />
                  {!reducedMotion && (
                    <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none" viewBox="0 0 100 10">
                      <circle r="3" cy="5" fill="#ffffff" fillOpacity="0.65">
                        <animate attributeName="cx" from={String(outPct)} to="0" dur="2.2s" repeatCount="indefinite" />
                      </circle>
                    </svg>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Striscia cliccabile dei 10 mesi del 2026 */}
      <div className="p-3.5 rounded-xl bg-[var(--ground)]/60 border border-[var(--rule)] flex flex-col gap-2">
        <span className="text-[11px] font-mono uppercase text-[var(--ink-3)]">
          {m('balanceMonthlyStrip')}
        </span>
        <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
          {monthlyHistory.map((rec, idx) => {
            const isSel = selected === idx;
            const barH = Math.max(16, Math.round((Math.abs(rec.deltaHistoricCentre) / maxAbsMonth) * 44));
            const shortM = new Date(Date.UTC(rec.year, rec.month - 1, 15)).toLocaleDateString(locale, {
              month: 'short',
              timeZone: 'UTC',
            });
            return (
              <button
                key={rec.ym}
                type="button"
                aria-pressed={isSel}
                onClick={() => {
                  setPlaying(false);
                  setSelected(isSel ? 'ytd' : idx);
                }}
                className={`flex flex-col items-center justify-end gap-1 p-1.5 rounded-lg border transition-all cursor-pointer ${
                  isSel
                    ? 'bg-[var(--surface)] border-[var(--c-vaporetto)] shadow-sm'
                    : 'bg-transparent border-transparent hover:bg-[var(--rule)]/30'
                }`}
              >
                <span className={`text-[10px] font-mono tabular-nums font-semibold ${isLight ? 'text-rose-700' : 'text-rose-400'}`}>
                  {signedInt(rec.deltaHistoricCentre, locale)}
                </span>
                <div className="h-12 flex items-end justify-center w-full">
                  <div
                    className={`w-4 sm:w-5 rounded-t transition-all duration-300 ${
                      isSel
                        ? isLight
                          ? 'bg-rose-600'
                          : 'bg-rose-400'
                        : isLight
                          ? 'bg-rose-600/45'
                          : 'bg-rose-500/45'
                    }`}
                    style={{ height: `${barH}px` }}
                  />
                </div>
                <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">{shortM}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-[var(--ink-3)] leading-relaxed">{m('balanceInsight')}</p>
    </div>
  );
};

/* ============================================================================
 * TAB 3: Piramide a farfalla animata per età (Chi arriva e chi parte, 2025)
 * ============================================================================ */

const AgeButterflyPanel: React.FC<PanelCommonProps> = ({ m, isLight, locale }) => {
  const [zone, setZone] = useState<DemographicZoneKey>('historicCentre');
  const [origin, setOrigin] = useState<MigrationOriginKey>('all');

  const bands = MOV.ageMigration.ageBands;
  const series = MOV.ageMigration.byOrigin[origin][zone];
  const maxBand = Math.max(1, ...series.immigrants, ...series.emigrants);

  // Trova la fascia di picco arrivi
  let peakIdx = 0;
  for (let i = 1; i < series.immigrants.length; i++) {
    if (series.immigrants[i] > series.immigrants[peakIdx]) peakIdx = i;
  }

  const zones: DemographicZoneKey[] = ['historicCentre', 'estuary', 'mainland', 'municipality'];
  const origins: MigrationOriginKey[] = ['all', 'abroad', 'italy', 'region', 'province'];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1">
          {zones.map((z) => (
            <button
              key={z}
              type="button"
              aria-pressed={zone === z}
              onClick={() => setZone(z)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                zone === z
                  ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] border-[var(--c-vaporetto)]/50 font-semibold'
                  : 'bg-[var(--ground)]/60 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
              }`}
            >
              {m(`zone_${z}`)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-1">
          {origins.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={origin === o}
              onClick={() => setOrigin(o)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                origin === o
                  ? 'bg-[var(--c-motoscafo)]/20 text-[var(--c-motoscafo)] border-[var(--c-motoscafo)]/50 font-semibold'
                  : 'bg-[var(--ground)]/60 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
              }`}
            >
              {m(`origin_${o}`)}
            </button>
          ))}
        </div>
      </div>

      {/* Totali e fascia di picco */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] text-xs font-mono">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className={isLight ? 'text-sky-700 font-semibold' : 'text-sky-400 font-semibold'}>
            {m('immigrants')}: +{series.totalImmigrants.toLocaleString(locale)}
          </span>
          <span className={isLight ? 'text-rose-700 font-semibold' : 'text-rose-400 font-semibold'}>
            {m('emigrants')}: −{series.totalEmigrants.toLocaleString(locale)}
          </span>
          <span className="text-[var(--ink)] font-bold">
            {m('flowsNet')}: {signedInt(series.net, locale)}
          </span>
        </div>
        <span className="text-[var(--ink-3)]">
          {m('agePeakLabel', {
            band: bands[peakIdx] ?? '',
            n: (series.immigrants[peakIdx] ?? 0).toLocaleString(locale),
            year: MOV.ageMigration.year,
          })}
        </span>
      </div>

      {/* Grafico a farfalla (Arrivi a sinistra, Partenze a destra) */}
      <div className="p-3 sm:p-4 rounded-xl bg-[var(--ground)]/50 border border-[var(--rule)] flex flex-col gap-1.5">
        <div className="grid grid-cols-[1fr_54px_1fr_44px] items-center gap-2 pb-1.5 border-b border-[var(--rule)] text-[10px] font-mono uppercase text-[var(--ink-3)]">
          <span className="text-right">{m('immigrants')}</span>
          <span className="text-center">{m('ageCol')}</span>
          <span>{m('emigrants')}</span>
          <span className="text-right">{m('flowsNet')}</span>
        </div>

        {bands.map((band, idx) => {
          const imm = series.immigrants[idx] ?? 0;
          const emi = series.emigrants[idx] ?? 0;
          const net = imm - emi;
          const immPct = Math.round((imm / maxBand) * 100);
          const emiPct = Math.round((emi / maxBand) * 100);
          return (
            <div
              key={band}
              className="grid grid-cols-[1fr_54px_1fr_44px] items-center gap-2 text-[11px] font-mono"
            >
              {/* Barra arrivi (cresce verso sinistra) */}
              <div className="flex items-center justify-end gap-1.5">
                <span className="text-[10px] text-[var(--ink-3)] tabular-nums">{imm}</span>
                <div className="flex-1 max-w-[220px] h-3 rounded-l bg-[var(--rule)]/45 overflow-hidden flex justify-end">
                  <div
                    className={`h-full rounded-l transition-all duration-500 ${isLight ? 'bg-sky-600' : 'bg-sky-400'}`}
                    style={{ width: `${immPct}%` }}
                  />
                </div>
              </div>

              <span className="text-center text-[10px] sm:text-[11px] text-[var(--ink-2)] tabular-nums">
                {band}
              </span>

              {/* Barra partenze (cresce verso destra) */}
              <div className="flex items-center gap-1.5">
                <div className="flex-1 max-w-[220px] h-3 rounded-r bg-[var(--rule)]/45 overflow-hidden">
                  <div
                    className={`h-full rounded-r transition-all duration-500 ${isLight ? 'bg-rose-600' : 'bg-rose-400'}`}
                    style={{ width: `${emiPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-[var(--ink-3)] tabular-nums">{emi}</span>
              </div>

              <span
                className={`text-right text-[10px] tabular-nums font-semibold ${
                  net > 0
                    ? isLight
                      ? 'text-emerald-700'
                      : 'text-emerald-400'
                    : net < 0
                      ? isLight
                        ? 'text-rose-700'
                        : 'text-rose-400'
                      : 'text-[var(--ink-3)]'
                }`}
              >
                {signedInt(net, locale)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-[var(--ink-3)] leading-relaxed">
        {m('ageFootnote', { year: MOV.ageMigration.year })}
      </p>
    </div>
  );
};

/* ============================================================================
 * TAB 4: Due motori a confronto 2000-2025 (Saldo Naturale vs Migratorio)
 * ============================================================================ */

const TwoEnginesPanel: React.FC<PanelCommonProps> = ({ m, isLight, locale }) => {
  const [zone, setZone] = useState<DemographicZoneKey>('historicCentre');
  const points = MOV.balances[zone];
  const [activeIdx, setActiveIdx] = useState(Math.max(0, points.length - 1));
  const svgRef = useRef<SVGSVGElement | null>(null);

  const safeIdx = Math.min(activeIdx, Math.max(0, points.length - 1));
  const active = points[safeIdx] ?? points[points.length - 1];

  const W = 800;
  const H = 290;
  const PAD = { top: 24, right: 20, bottom: 32, left: 56 };
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;

  const allVals = points.flatMap((p) => [p.naturalBalance, p.migrationBalance, 0]);
  const rawMin = Math.min(...allVals);
  const rawMax = Math.max(...allVals);
  const padVal = Math.max(200, Math.round((rawMax - rawMin) * 0.12));
  const minVal = Math.floor((rawMin - padVal) / 250) * 250;
  const maxVal = Math.ceil((rawMax + padVal) / 250) * 250;
  const spanVal = Math.max(1, maxVal - minVal);

  const xOf = (i: number) => PAD.left + (i / Math.max(1, points.length - 1)) * plotW;
  const yOf = (v: number) => PAD.top + plotH - ((v - minVal) / spanVal) * plotH;

  const natPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.naturalBalance).toFixed(1)}`)
    .join(' ');
  const migPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xOf(i).toFixed(1)} ${yOf(p.migrationBalance).toFixed(1)}`)
    .join(' ');

  const natColor = isLight ? '#be123c' : '#fb7185';
  const migColor = isLight ? '#0369a1' : '#38bdf8';

  const handlePointer = (clientX: number) => {
    const svg = svgRef.current;
    if (!svg || points.length === 0) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * W;
    const frac = Math.max(0, Math.min(1, (relX - PAD.left) / plotW));
    setActiveIdx(Math.round(frac * (points.length - 1)));
  };

  const zones: DemographicZoneKey[] = ['historicCentre', 'estuary', 'mainland', 'municipality'];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {zones.map((z) => (
            <button
              key={z}
              type="button"
              aria-pressed={zone === z}
              onClick={() => setZone(z)}
              className={`px-2.5 py-1 rounded-lg text-xs font-mono border transition-colors cursor-pointer ${
                zone === z
                  ? 'bg-[var(--c-vaporetto)]/20 text-[var(--c-vaporetto)] border-[var(--c-vaporetto)]/50 font-semibold'
                  : 'bg-[var(--ground)]/60 text-[var(--ink-2)] border-[var(--rule)] hover:text-[var(--ink)]'
              }`}
            >
              {m(`zone_${z}`)}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[var(--ink-3)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded" style={{ backgroundColor: natColor }} />
            {m('channelNatural')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-0.5 rounded" style={{ backgroundColor: migColor }} />
            {m('channelExternal')}
          </span>
        </div>
      </div>

      {/* Lettura dell'anno selezionato */}
      {active && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] text-xs font-mono">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--ink-3)]">
              {active.year} · {m('channelNatural')}
            </span>
            <span className="tabular-nums" style={{ color: natColor }}>
              <strong>{signedInt(active.naturalBalance, locale)}</strong> ({active.births} / {active.deaths})
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--ink-3)]">
              {active.year} · {m('channelExternal')}
            </span>
            <span className="tabular-nums" style={{ color: migColor }}>
              <strong>{signedInt(active.migrationBalance, locale)}</strong> ({active.immigrants} / {active.emigrants})
            </span>
          </div>
        </div>
      )}

      {/* Grafico SVG dual-line 2000-2025 */}
      <div className="w-full overflow-hidden rounded-xl bg-[var(--ground)]/45 border border-[var(--rule)] p-2">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${W} ${H}`}
          className="w-full h-auto touch-pan-y select-none cursor-crosshair"
          role="img"
          aria-label={m('enginesChartAria', { zone: m(`zone_${zone}`) })}
          onPointerDown={(e) => handlePointer(e.clientX)}
          onPointerMove={(e) => {
            if (e.buttons > 0 || e.pointerType === 'mouse') handlePointer(e.clientX);
          }}
        >
          {/* Linea zero */}
          <line
            x1={PAD.left}
            x2={W - PAD.right}
            y1={yOf(0)}
            y2={yOf(0)}
            stroke="var(--ink-3)"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            strokeOpacity="0.6"
          />

          {/* Etichette asse Y */}
          {[minVal, 0, maxVal].map((v) => (
            <text
              key={v}
              x={PAD.left - 8}
              y={yOf(v) + 4}
              textAnchor="end"
              fill="var(--ink-3)"
              fontSize="11"
              fontFamily="var(--font-mono)"
            >
              {signedInt(v, locale)}
            </text>
          ))}

          {/* Etichette asse X ogni 5 anni */}
          {points.map((p, i) =>
            p.year % 5 === 0 || i === points.length - 1 ? (
              <text
                key={p.year}
                x={xOf(i)}
                y={H - 8}
                textAnchor="middle"
                fill="var(--ink-3)"
                fontSize="11"
                fontFamily="var(--font-mono)"
              >
                {p.year}
              </text>
            ) : null,
          )}

          {/* Curve */}
          <path d={natPath} fill="none" stroke={natColor} strokeWidth="2.5" strokeLinejoin="round" />
          <path d={migPath} fill="none" stroke={migColor} strokeWidth="2.5" strokeLinejoin="round" />

          {/* Cursore anno attivo */}
          {active && (
            <g>
              <line
                x1={xOf(safeIdx)}
                x2={xOf(safeIdx)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                stroke="var(--ink-3)"
                strokeWidth="1"
                strokeDasharray="2 3"
              />
              <circle cx={xOf(safeIdx)} cy={yOf(active.naturalBalance)} r="4.5" fill={natColor} />
              <circle cx={xOf(safeIdx)} cy={yOf(active.migrationBalance)} r="4.5" fill={migColor} />
            </g>
          )}
        </svg>
      </div>

      {/* Slider anno */}
      <div className="flex flex-col gap-1">
        <input
          type="range"
          min={0}
          max={Math.max(0, points.length - 1)}
          value={safeIdx}
          onChange={(e) => setActiveIdx(Number(e.target.value))}
          aria-label={m('flowsYearLabel', { year: active?.year ?? 2025 })}
          className="w-full h-2 rounded-full bg-[var(--track-bg)]"
        />
        <div className="flex items-center justify-between text-[11px] font-mono text-[var(--ink-3)]">
          <span>{points[0]?.year}</span>
          <span>{m('enginesNote')}</span>
          <span>{points[points.length - 1]?.year}</span>
        </div>
      </div>
    </div>
  );
};
