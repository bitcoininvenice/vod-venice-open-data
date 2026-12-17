'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  Euro,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  TrendingUp,
  Waves,
} from 'lucide-react';
import type { MoseGateItem } from '@/lib/types';
import type { TideResponse } from '@/lib/contracts/tide';
import type { MoseClosureEvent, MoseOperationsSnapshot } from '@/lib/contracts/moseOperations';
import { PROVIDERS } from '@/lib/provenance/providers';
import { useTranslation } from '@/lib/i18n';
import { formatSignedCm } from '@/lib/time';

function formatDurationShort(minutes: number | null): string {
  if (!minutes || minutes <= 0) return '—';
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
}

/**
 * Sezione animata SVG di una bocca di porto con paratoia mobile MOSE sul fondale.
 * Usa geometria esatta fotogramma per fotogramma: i profili d'acqua di Laguna e Mare Adriatico
 * si appoggiano fisicamente alle due facce della paratoia inclinata mentre ruota dal cassone.
 * Supporta stato live, simulazione manuale e riproduzione/selezione degli eventi storici reali.
 */
export const MoseBarrierDiagram: React.FC<{
  moseGates: MoseGateItem[];
  liveSeaCm: number | null;
  liveLagoonCm: number | null;
  activeEvent?: MoseClosureEvent | null;
  isReplaying?: boolean;
  onToggleReplay?: () => void;
  onClearActiveEvent?: () => void;
  totalEventsCount?: number;
}> = ({
  moseGates,
  liveSeaCm,
  liveLagoonCm,
  activeEvent = null,
  isReplaying = false,
  onToggleReplay,
  onClearActiveEvent,
  totalEventsCount = 0,
}) => {
  const { t } = useTranslation();
  const [simTarget, setSimTarget] = useState<'live' | 'raised'>('live');
  const [pulseDip, setPulseDip] = useState(false);

  // Breve impulso di ri-sollevamento ogni volta che cambia l'evento in replay
  useEffect(() => {
    if (!activeEvent || !isReplaying) return;
    const t1 = window.setTimeout(() => setPulseDip(true), 0);
    const t2 = window.setTimeout(() => setPulseDip(false), 640);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [activeEvent, isReplaying]);

  const liveTargetProgress = useMemo(() => {
    if (moseGates.some((g) => g.status === 'ATTIVATO')) return 1;
    if (moseGates.some((g) => g.status === 'IN_SOLLEVAMENTO')) return 0.55;
    return 0;
  }, [moseGates]);

  const liveStatus = useMemo(() => {
    if (moseGates.some((g) => g.status === 'ATTIVATO')) return 'raised' as const;
    if (moseGates.some((g) => g.status === 'IN_SOLLEVAMENTO')) return 'lifting' as const;
    if (moseGates.some((g) => g.status === 'ABBASSATO')) return 'lowered' as const;
    return 'unknown' as const;
  }, [moseGates]);

  const hasEvent = Boolean(activeEvent);
  const targetProgress = hasEvent
    ? pulseDip
      ? 0.35
      : 1
    : simTarget === 'raised'
      ? 1
      : liveTargetProgress;
  const [progress, setProgress] = useState<number>(targetProgress);

  // Transizione fluida frame-by-frame di progress (0 = sul fondale, 1 = paratoia eretta a 46°)
  useEffect(() => {
    if (Math.abs(targetProgress - progress) < 0.001) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      const id = requestAnimationFrame(() => setProgress(targetProgress));
      return () => cancelAnimationFrame(id);
    }

    let raf = 0;
    let startTime = 0;
    let startVal = progress;
    const duration = isReplaying ? 1100 : 1800;

    const tick = (now: number) => {
      if (!startTime) startTime = now;
      const raw = Math.min(1, (now - startTime) / duration);
      const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
      const next = startVal + (targetProgress - startVal) * eased;
      setProgress(next);
      if (raw < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    startVal = progress;
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- anima partendo dal progress attuale verso targetProgress
  }, [targetProgress, isReplaying]);

  // Geometria della sezione (viewBox 800 x 230)
  const W = 800;
  const H = 230;
  const SEABED_Y = 186;
  const HINGE_X = 350;
  const HINGE_Y = 188;
  const GATE_LEN = 182;
  const GATE_THICK = 20;

  // Angolo paratoia: 0° = adagiata a destra nel cassone, 46° = sollevata sopra il mare
  const angleDeg = progress * 46;
  const rad = (angleDeg * Math.PI) / 180;
  const cosA = Math.cos(rad);
  const sinA = Math.sin(rad);

  // Livelli d'acqua (y più piccolo = livello più alto), scalati sul picco reale dell'evento selezionato
  const baseWaterY = 112;
  const separation = Math.max(0, Math.min(1, (progress - 0.25) / 0.75));
  const targetSeaCm = activeEvent?.maxSeaCm ?? 135;
  // Mappa 95..170 cm ZMPS in dislivello visivo 20..46 px (sempre sotto la punta della paratoia)
  const seaRisePx = Math.max(18, Math.min(46, 20 + ((targetSeaCm - 95) / 75) * 26));
  const seaWaterY = baseWaterY - separation * seaRisePx;
  const lagoonWaterY = baseWaterY + separation * 10;

  const intersectGateX = (waterY: number): number => {
    if (sinA < 0.08) return HINGE_X + GATE_LEN * 0.5;
    const s = (HINGE_Y - waterY) / sinA;
    const clampedS = Math.max(0, Math.min(GATE_LEN, s));
    return HINGE_X + clampedS * cosA;
  };

  const lagoonHitX = intersectGateX(lagoonWaterY);
  const seaHitX = intersectGateX(seaWaterY);

  const lagoonPath =
    progress > 0.12
      ? `M 0 ${lagoonWaterY.toFixed(1)} L ${lagoonHitX.toFixed(1)} ${lagoonWaterY.toFixed(1)} L ${HINGE_X} ${HINGE_Y} L 0 ${SEABED_Y} Z`
      : `M 0 ${lagoonWaterY.toFixed(1)} L ${HINGE_X + 60} ${lagoonWaterY.toFixed(1)} L ${HINGE_X + 60} ${SEABED_Y} L 0 ${SEABED_Y} Z`;

  const seaPath =
    progress > 0.12
      ? `M ${seaHitX.toFixed(1)} ${seaWaterY.toFixed(1)} L ${W} ${seaWaterY.toFixed(1)} L ${W} ${SEABED_Y} L ${HINGE_X} ${HINGE_Y} Z`
      : `M ${HINGE_X + 60} ${seaWaterY.toFixed(1)} L ${W} ${seaWaterY.toFixed(1)} L ${W} ${SEABED_Y} L ${HINGE_X + 60} ${SEABED_Y} Z`;

  const isAnimating = Math.abs(progress - targetProgress) > 0.02;
  const showBubbles = isAnimating || liveStatus === 'lifting';
  const isRaisedVisual = progress > 0.85;

  const statusLabel = activeEvent
    ? `#${activeEvent.number} · ${activeEvent.dateLabel} · ${activeEvent.barriersClosed}${
        activeEvent.durationMinutes ? ` (${formatDurationShort(activeEvent.durationMinutes)})` : ''
      }`
    : simTarget === 'raised'
      ? isRaisedVisual
        ? t('ui.moseDashboard.simStateRaised')
        : t('ui.moseDashboard.simStateLifting')
      : liveStatus === 'raised'
        ? t('ui.mose.statusRaised')
        : liveStatus === 'lifting'
          ? t('ui.mose.statusLifting')
          : liveStatus === 'lowered'
            ? t('ui.mose.statusLowered')
            : t('ui.mose.nonPubblicato');

  const displaySeaCm = hasEvent
    ? activeEvent?.maxSeaCm ?? null
    : simTarget === 'raised'
      ? Math.round((liveSeaCm ?? 75) + (135 - (liveSeaCm ?? 75)) * separation)
      : liveSeaCm;
  const displayLagoonCm = hasEvent
    ? 75
    : simTarget === 'raised'
      ? Math.round((liveLagoonCm ?? 75) + (75 - (liveLagoonCm ?? 75)) * separation)
      : liveLagoonCm;
  const deltaCm =
    displaySeaCm !== null && displayLagoonCm !== null ? displaySeaCm - displayLagoonCm : null;

  return (
    <div className="rounded-2xl border border-blue-500/30 bg-gradient-to-br from-[#071525] via-[#091c30] to-[#071320] p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold">
            {hasEvent ? t('ui.moseDashboard.replayEyebrow') : t('ui.moseDashboard.diagramEyebrow')}
          </span>
          <h3 className="text-sm sm:text-base font-bold text-white">{statusLabel}</h3>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onToggleReplay && totalEventsCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setSimTarget('live');
                onToggleReplay();
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold border cursor-pointer transition-colors ${
                isReplaying
                  ? 'bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border-rose-500/40'
                  : 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border-sky-500/40'
              }`}
            >
              {isReplaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>
                {isReplaying
                  ? t('ui.moseDashboard.replayPause')
                  : t('ui.moseDashboard.replayAll', { n: totalEventsCount })}
              </span>
            </button>
          )}

          {hasEvent || simTarget !== 'live' ? (
            <button
              type="button"
              onClick={() => {
                setSimTarget('live');
                onClearActiveEvent?.();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('ui.moseDashboard.simReset')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setSimTarget('raised')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{t('ui.moseDashboard.simTrigger')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Sezione SVG full-width bocca di porto: Laguna (sinistra) | Paratoia MOSE (centro) | Mare Adriatico (destra) */}
      <div className="relative rounded-xl overflow-hidden border border-slate-400/15 bg-[#050d17]">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="xMidYMid slice"
          className="w-full h-48 sm:h-56 md:h-60 block"
          role="img"
          aria-label={t('ui.moseDashboard.diagramAria')}
        >
          <defs>
            <linearGradient id="moseSeaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.62" />
              <stop offset="100%" stopColor="#082f49" stopOpacity="0.96" />
            </linearGradient>
            <linearGradient id="moseLagoonGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#0c2633" stopOpacity="0.94" />
            </linearGradient>
            <linearGradient id="moseGateGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ca8a04" />
              <stop offset="50%" stopColor="#facc15" />
              <stop offset="100%" stopColor="#fde047" />
            </linearGradient>
          </defs>

          {/* Acqua lato Laguna (sinistra, sagomata sulla faccia inclinata della paratoia) */}
          <path d={lagoonPath} fill="url(#moseLagoonGrad)" />
          <line
            x1="0"
            y1={lagoonWaterY}
            x2={progress > 0.12 ? lagoonHitX : HINGE_X + 60}
            y2={lagoonWaterY}
            stroke="#5eead4"
            strokeOpacity="0.85"
            strokeWidth="2.2"
          />

          {/* Acqua lato Mare Adriatico (destra, sagomata sulla faccia inclinata della paratoia) */}
          <path d={seaPath} fill="url(#moseSeaGrad)" />
          <line
            x1={progress > 0.12 ? seaHitX : HINGE_X + 60}
            y1={seaWaterY}
            x2={W}
            y2={seaWaterY}
            stroke="#7dd3fc"
            strokeOpacity="0.92"
            strokeWidth="2.4"
          />

          {/* Indicatore di dislivello protetto quando le barriere separano mare e laguna */}
          {separation > 0.45 && deltaCm !== null && Math.abs(deltaCm) >= 10 && (
            <g opacity={Math.min(1, (separation - 0.45) / 0.4)}>
              <line
                x1={lagoonHitX - 24}
                y1={seaWaterY}
                x2={lagoonHitX - 24}
                y2={lagoonWaterY}
                stroke="#fcd34d"
                strokeDasharray="3 3"
                strokeWidth="1.4"
              />
              <line x1={lagoonHitX - 29} y1={seaWaterY} x2={lagoonHitX - 19} y2={seaWaterY} stroke="#fcd34d" strokeWidth="1.4" />
              <line x1={lagoonHitX - 29} y1={lagoonWaterY} x2={lagoonHitX - 19} y2={lagoonWaterY} stroke="#fcd34d" strokeWidth="1.4" />
              <text
                x={lagoonHitX - 34}
                y={(seaWaterY + lagoonWaterY) / 2 + 4}
                textAnchor="end"
                fill="#fde68a"
                fontSize="11"
                fontFamily="ui-monospace, monospace"
                fontWeight="700"
              >
                Δ {deltaCm > 0 ? `+${deltaCm}` : deltaCm} cm
              </text>
            </g>
          )}

          {/* Bolle aria compressa che salgono dal cassone durante il sollevamento */}
          {showBubbles && (
            <g fill="#e0f2fe" opacity="0.8">
              <circle cx={HINGE_X + 40} cy="150" r="3">
                <animate attributeName="cy" values="176;92" dur="1.1s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.9;0" dur="1.1s" repeatCount="indefinite" />
              </circle>
              <circle cx={HINGE_X + 75} cy="158" r="2.4">
                <animate attributeName="cy" values="178;98" dur="0.95s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.8;0" dur="0.95s" repeatCount="indefinite" />
              </circle>
              <circle cx={HINGE_X + 18} cy="155" r="2.2">
                <animate attributeName="cy" values="175;105" dur="1.25s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.85;0" dur="1.25s" repeatCount="indefinite" />
              </circle>
            </g>
          )}

          {/* 4 barche veneziane sul pelo dell'acqua: attraversano a MOSE aperto, si girano di prua nel proprio lato a MOSE chiuso */}
          {/* 1. Entrobordo / motoscafo (lato laguna) */}
          <g transform={`translate(0 ${(lagoonWaterY - 112).toFixed(1)})`} opacity="0.92">
            <g className={progress >= 0.25 ? 'mose-boat-motor-r' : undefined}>
              {progress < 0.25 && (
                <animateTransform attributeName="transform" type="translate" from="-70 0" to="870 0" dur="24s" repeatCount="indefinite" />
              )}
              <path d="M -21 112 L 21 112 L 15 118 L -16 118 Z" fill="#e2e8f0" />
              <line x1="-19" y1="114" x2="18" y2="114" stroke="#0284c7" strokeWidth="1.2" />
              <path d="M -11 112 L -8 105 L 7 105 L 10 112 Z" fill="#cbd5e1" />
              <rect x="-6" y="107" width="4" height="3" rx="0.5" fill="#0f172a" />
              <rect x="0" y="107" width="4" height="3" rx="0.5" fill="#0f172a" />
              <line x1="-33" y1="115" x2="-23" y2="115" stroke="#99f6e4" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>

          {/* 2. Vaporetto ACTV (lungo, fascia blu/bianca, entra dalla destra quando MOSE è abbassato) */}
          <g transform={`translate(0 ${(lagoonWaterY - 112).toFixed(1)})`} opacity="0.95">
            <g className={progress >= 0.25 ? 'mose-boat-vap-r' : undefined}>
              {progress < 0.25 && (
                <animateTransform attributeName="transform" type="translate" from="890 0" to="-110 0" dur="32s" begin="-10s" repeatCount="indefinite" />
              )}
              {/* Centrato sull'origine, orientato verso sinistra in base */}
              <path d="M -32 112 L 32 112 L 28 119 L -28 119 Z" fill="#f8fafc" />
              <line x1="-30" y1="115" x2="30" y2="115" stroke="#0ea5e9" strokeWidth="2" />
              <path d="M -26 112 L -23 102 L 22 102 L 25 112 Z" fill="#e2e8f0" />
              <rect x="-20" y="104.5" width="7" height="4" rx="0.6" fill="#0f172a" />
              <rect x="-11" y="104.5" width="7" height="4" rx="0.6" fill="#0f172a" />
              <rect x="-2" y="104.5" width="7" height="4" rx="0.6" fill="#0f172a" />
              <rect x="7" y="104.5" width="7" height="4" rx="0.6" fill="#0f172a" />
              <rect x="-24" y="99" width="10" height="3.5" rx="0.8" fill="#cbd5e1" />
              <line x1="34" y1="116" x2="50" y2="116" stroke="#bae6fd" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </g>

          {/* 3. Motonave grande a due ponti (lenta; a MOSE chiuso resta al largo sul lato Mare Adriatico) */}
          <g transform={`translate(0 ${(seaWaterY - 112).toFixed(1)})`} opacity="0.92">
            <g className={progress >= 0.25 ? 'mose-boat-ship-r' : undefined}>
              {progress < 0.25 && (
                <animateTransform attributeName="transform" type="translate" from="940 0" to="-160 0" dur="44s" begin="-24s" repeatCount="indefinite" />
              )}
              {/* Centrata sull'origine, orientata verso sinistra in base */}
              <path d="M -48 111 L 48 111 L 40 121 L -40 121 Z" fill="#1e3a5f" stroke="#93c5fd" strokeWidth="0.8" />
              <line x1="-44" y1="115" x2="44" y2="115" stroke="#f8fafc" strokeWidth="1.4" />
              <rect x="-34" y="102" width="68" height="9" rx="1.5" fill="#f1f5f9" />
              <rect x="-24" y="94" width="44" height="8" rx="1.5" fill="#e2e8f0" />
              <rect x="-22" y="96" width="10" height="3.5" rx="0.6" fill="#0f172a" />
              <rect x="-8" y="96" width="8" height="3.5" rx="0.6" fill="#0f172a" />
              <rect x="4" y="96" width="8" height="3.5" rx="0.6" fill="#0f172a" />
              <path d="M 12 94 L 14 87 L 21 87 L 22 94 Z" fill="#f59e0b" />
              <rect x="14" y="87" width="7" height="2" fill="#0f172a" />
              <circle cx="-24" cy="106.5" r="1.4" fill="#0f172a" />
              <circle cx="-14" cy="106.5" r="1.4" fill="#0f172a" />
              <circle cx="-4" cy="106.5" r="1.4" fill="#0f172a" />
              <circle cx="6" cy="106.5" r="1.4" fill="#0f172a" />
              <circle cx="16" cy="106.5" r="1.4" fill="#0f172a" />
              <line x1="50" y1="117" x2="70" y2="117" stroke="#bae6fd" strokeOpacity="0.45" strokeWidth="1.8" strokeLinecap="round" />
            </g>
          </g>

          {/* 4. Barchino con fuoribordo a manetta (veloce, prua leggermente alzata in planata e scia spumosa) */}
          <g transform={`translate(0 ${(lagoonWaterY - 112).toFixed(1)})`} opacity="0.95">
            <g className={progress >= 0.25 ? 'mose-boat-speed-r' : undefined}>
              {progress < 0.25 && (
                <animateTransform attributeName="transform" type="translate" from="-50 0" to="860 0" dur="11s" begin="-4s" repeatCount="indefinite" />
              )}
              {/* Centrato sull'origine, orientato verso destra in base */}
              <g transform="rotate(-7 0 113)">
                <rect x="-15" y="109" width="4" height="7" rx="0.8" fill="#475569" />
                <rect x="-16" y="107" width="5" height="3" rx="0.8" fill="#cbd5e1" />
                <path d="M -12 112 L 13 110 L 10 116 L -11 116 Z" fill="#fef3c7" stroke="#f59e0b" strokeWidth="0.9" />
                <circle cx="-4" cy="106" r="2.2" fill="#e2e8f0" />
                <line x1="-4" y1="108.5" x2="-6" y2="112" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
              </g>
              <path d="M -41 115 Q -31 112 -23 115 T -13 115" fill="none" stroke="#e0f2fe" strokeOpacity="0.85" strokeWidth="1.8" strokeLinecap="round" />
              <line x1="-51" y1="117" x2="-27" y2="117" stroke="#7dd3fc" strokeOpacity="0.5" strokeWidth="1.2" strokeLinecap="round" />
            </g>
          </g>

          {/* Pesciolini sott'acqua: si girano con scaleX(-1) ad ogni inversione, nuotando sempre di testa */}
          {/* Pesce 1 (lato laguna, testa a destra in base) */}
          <g className="mose-fish-la" fill="#99f6e4" opacity="0.62">
            <ellipse cx="0" cy="0" rx="6.5" ry="2.8" />
            <polygon points="-6,0 -11,-3.5 -11,3.5" />
            <circle cx="3.8" cy="-0.6" r="0.7" fill="#0f172a" />
          </g>
          {/* Pesce 2 (lato laguna, più piccolo) */}
          <g className="mose-fish-lb" fill="#5eead4" opacity="0.52">
            <ellipse cx="0" cy="0" rx="4.8" ry="2.1" />
            <polygon points="-4.5,0 -8.5,-2.6 -8.5,2.6" />
            <circle cx="2.6" cy="-0.4" r="0.55" fill="#0f172a" />
          </g>
          {/* Pesce 3 (lato mare) */}
          <g className="mose-fish-sa" fill="#7dd3fc" opacity="0.62">
            <ellipse cx="0" cy="0" rx="7" ry="3" />
            <polygon points="-6.5,0 -12,-3.8 -12,3.8" />
            <circle cx="4" cy="-0.6" r="0.75" fill="#0f172a" />
          </g>
          {/* Pesce 4 (lato mare, vicino al fondo) */}
          <g className="mose-fish-sb" fill="#bae6fd" opacity="0.52">
            <ellipse cx="0" cy="0" rx="5.2" ry="2.3" />
            <polygon points="-4.8,0 -9,-2.8 -9,2.8" />
            <circle cx="3" cy="-0.5" r="0.6" fill="#0f172a" />
          </g>

          {/* Alghe lagunari oscillanti sul fondale (sinistra e destra del cassone) */}
          <g fill="none" strokeLinecap="round" opacity="0.7">
            {[
              { x: 68, h: 24, color: '#2dd4bf', dur: '4.8s' },
              { x: 76, h: 17, color: '#14b8a6', dur: '5.6s' },
              { x: 184, h: 20, color: '#2dd4bf', dur: '5.1s' },
              { x: 192, h: 14, color: '#0d9488', dur: '4.4s' },
              { x: 622, h: 22, color: '#38bdf8', dur: '4.9s' },
              { x: 630, h: 16, color: '#0ea5e9', dur: '5.5s' },
              { x: 726, h: 24, color: '#2dd4bf', dur: '4.6s' },
            ].map((weed) => (
              <path
                key={weed.x}
                d={`M ${weed.x} ${SEABED_Y} Q ${weed.x - 4} ${SEABED_Y - weed.h * 0.55} ${weed.x + 2} ${SEABED_Y - weed.h}`}
                stroke={weed.color}
                strokeWidth="2.2"
              >
                <animate
                  attributeName="d"
                  values={`M ${weed.x} ${SEABED_Y} Q ${weed.x - 5} ${SEABED_Y - weed.h * 0.55} ${weed.x + 3} ${SEABED_Y - weed.h};M ${weed.x} ${SEABED_Y} Q ${weed.x + 5} ${SEABED_Y - weed.h * 0.55} ${weed.x - 3} ${SEABED_Y - weed.h};M ${weed.x} ${SEABED_Y} Q ${weed.x - 5} ${SEABED_Y - weed.h * 0.55} ${weed.x + 3} ${SEABED_Y - weed.h}`}
                  dur={weed.dur}
                  repeatCount="indefinite"
                />
              </path>
            ))}
          </g>

          {/* Conchiglie e piccolo granchio sul fondale */}
          <g opacity="0.85">
            {/* Conchiglia a ventaglio sinistra */}
            <path d={`M 124 ${SEABED_Y} Q 130 ${SEABED_Y - 10} 136 ${SEABED_Y} Z`} fill="#cbd5e1" />
            <line x1="130" y1={SEABED_Y} x2="130" y2={SEABED_Y - 8} stroke="#64748b" strokeWidth="0.8" />
            {/* Conchiglia destra */}
            <path d={`M 672 ${SEABED_Y} Q 678 ${SEABED_Y - 9} 684 ${SEABED_Y} Z`} fill="#bae6fd" />
            <line x1="678" y1={SEABED_Y} x2="678" y2={SEABED_Y - 7} stroke="#0369a1" strokeWidth="0.8" />
            {/* Piccolo granchio che cammina sul fondale lagunare */}
            <g>
              <animateTransform
                attributeName="transform"
                type="translate"
                values="225 0; 265 0; 225 0"
                dur="12s"
                repeatCount="indefinite"
              />
              <ellipse cx="0" cy={SEABED_Y - 3.5} rx="5.5" ry="3.2" fill="#f97316" />
              <line x1="-5" y1={SEABED_Y - 2} x2="-8" y2={SEABED_Y} stroke="#fb923c" strokeWidth="1.1" />
              <line x1="-3" y1={SEABED_Y - 1.5} x2="-5" y2={SEABED_Y + 0.5} stroke="#fb923c" strokeWidth="1.1" />
              <line x1="5" y1={SEABED_Y - 2} x2="8" y2={SEABED_Y} stroke="#fb923c" strokeWidth="1.1" />
              <line x1="3" y1={SEABED_Y - 1.5} x2="5" y2={SEABED_Y + 0.5} stroke="#fb923c" strokeWidth="1.1" />
              {/* Chele */}
              <path d={`M -4 ${SEABED_Y - 5} L -7 ${SEABED_Y - 8}`} stroke="#fb923c" strokeWidth="1.3" strokeLinecap="round" />
              <path d={`M 4 ${SEABED_Y - 5} L 7 ${SEABED_Y - 8}`} stroke="#fb923c" strokeWidth="1.3" strokeLinecap="round" />
            </g>
          </g>

          {/* Fondale e cassone di alloggiamento in calcestruzzo */}
          <path
            d={`M 0 ${SEABED_Y} L 315 ${SEABED_Y} L 330 202 L 548 202 L 563 ${SEABED_Y} L ${W} ${SEABED_Y} L ${W} ${H} L 0 ${H} Z`}
            fill="#1e293b"
          />
          <path
            d={`M 0 ${SEABED_Y} L 315 ${SEABED_Y} L 330 202 L 548 202 L 563 ${SEABED_Y} L ${W} ${SEABED_Y}`}
            fill="none"
            stroke="#475569"
            strokeWidth="1.6"
          />

          {/* Paratoia mobile gialla incernierata a (HINGE_X, HINGE_Y) */}
          <g transform={`rotate(${(-angleDeg).toFixed(2)} ${HINGE_X} ${HINGE_Y})`}>
            <rect
              x={HINGE_X}
              y={HINGE_Y - GATE_THICK / 2}
              width={GATE_LEN}
              height={GATE_THICK}
              rx="5"
              fill="url(#moseGateGrad)"
              fillOpacity={0.78 + progress * 0.22}
              stroke="#fef08a"
              strokeWidth="1.5"
            />
            {/* Nervature interne della paratoia */}
            <line x1={HINGE_X + 46} y1={HINGE_Y - 8} x2={HINGE_X + 46} y2={HINGE_Y + 8} stroke="#854d0e" strokeOpacity="0.45" strokeWidth="1.4" />
            <line x1={HINGE_X + 94} y1={HINGE_Y - 8} x2={HINGE_X + 94} y2={HINGE_Y + 8} stroke="#854d0e" strokeOpacity="0.45" strokeWidth="1.4" />
            <line x1={HINGE_X + 142} y1={HINGE_Y - 8} x2={HINGE_X + 142} y2={HINGE_Y + 8} stroke="#854d0e" strokeOpacity="0.45" strokeWidth="1.4" />
          </g>

          {/* Cerniera sul cassone */}
          <circle cx={HINGE_X} cy={HINGE_Y} r="7" fill="#94a3b8" stroke="#0f172a" strokeWidth="2.2" />

          {/* Etichette Laguna e Mare ben distanziate dal pelo dell'acqua */}
          <text x="28" y="30" fill="#5eead4" fontSize="12" fontFamily="ui-monospace, monospace" fontWeight="700">
            {t('ui.moseDashboard.lagoonSide')}
          </text>
          <text x="28" y="50" fill="#f8fafc" fontSize="16" fontFamily="ui-monospace, monospace" fontWeight="800">
            {displayLagoonCm !== null ? formatSignedCm(displayLagoonCm) : '—'}
          </text>

          <text x={W - 28} y="30" textAnchor="end" fill="#7dd3fc" fontSize="12" fontFamily="ui-monospace, monospace" fontWeight="700">
            {t('ui.moseDashboard.seaSide')}
          </text>
          <text x={W - 28} y="50" textAnchor="end" fill="#ffffff" fontSize="16" fontFamily="ui-monospace, monospace" fontWeight="800">
            {displaySeaCm !== null ? formatSignedCm(displaySeaCm) : '—'}
          </text>

          <text x={W / 2} y="219" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="ui-monospace, monospace">
            {t('ui.moseDashboard.seabedHousing')}
          </text>
        </svg>
      </div>

      <p className="text-[11px] text-slate-400 leading-snug">
        {simTarget === 'raised' ? t('ui.moseDashboard.simDisclaimer') : t('ui.moseDashboard.diagramCaption')}
      </p>
    </div>
  );
};

/**
 * Griglia live delle 4 schiere MOSE + eventuale prossima chiusura programmata.
 */
export const MoseLiveBarriersCard: React.FC<{
  moseGates: MoseGateItem[];
  operations: MoseOperationsSnapshot | null;
}> = ({ moseGates, operations }) => {
  const { t } = useTranslation();
  const barrierById = useMemo(
    () => new Map((operations?.barriers ?? []).map((b) => [b.gateId, b])),
    [operations],
  );

  return (
    <div className="flex flex-col gap-3">
      {operations?.scheduledClosure && (
        <div className="p-3.5 rounded-xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 text-xs text-amber-200">
            <CalendarClock className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong className="font-bold">{t('ui.moseDashboard.scheduledTitle')}:</strong>{' '}
              {operations.scheduledClosure.date} {operations.scheduledClosure.time}
            </span>
          </div>
          {operations.scheduledClosure.updatedAt && (
            <span className="text-[10px] font-mono text-amber-300/80">
              {operations.scheduledClosure.updatedAt}
            </span>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {moseGates.map((gate) => {
          const live = barrierById.get(gate.id);
          const status = live?.status ?? gate.status;
          const isRaised = status === 'ATTIVATO';
          const isLifting = status === 'IN_SOLLEVAMENTO';
          const isLowered = status === 'ABBASSATO';
          return (
            <div
              key={gate.id}
              className={`p-3.5 rounded-xl border flex flex-col justify-between gap-2 ${
                isRaised
                  ? 'bg-cyan-500/10 border-cyan-500/40'
                  : isLifting
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-[var(--rule)]/25 border-[var(--rule)]'
              }`}
            >
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-xs text-[var(--ink)] leading-snug">{gate.inletName}</strong>
                  {isRaised ? (
                    <ShieldAlert className="w-4 h-4 text-cyan-400 shrink-0" />
                  ) : isLifting ? (
                    <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                  ) : isLowered ? (
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ShieldQuestion className="w-4 h-4 text-slate-400 shrink-0" />
                  )}
                </div>
                <span className="text-[10px] font-mono text-[var(--ink-3)]">
                  {gate.barriersCount} {t('ui.mose.paratoie')}
                </span>
              </div>

              <div className="flex flex-col gap-1 pt-2 border-t border-[var(--rule)]/70 text-[11px] font-mono">
                <span
                  className={
                    isRaised
                      ? 'text-cyan-300 font-bold'
                      : isLifting
                        ? 'text-amber-300 font-bold'
                        : isLowered
                          ? 'text-emerald-400 font-semibold'
                          : 'text-[var(--ink-3)]'
                  }
                >
                  {live?.rawStatus || t(`ui.mose.gateStatus_${status}`)}
                </span>
                <span className="text-[10px] text-cyan-400">
                  {t('ui.mose.mare')} {formatSignedCm(gate.tideSeaCm)} · {t('ui.mose.laguna')} {formatSignedCm(gate.tideLagoonCm)}
                </span>
                {live?.updatedAt && (
                  <span className="text-[9px] text-[var(--ink-3)]">{live.updatedAt}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Grafico a barre delle chiusure MOSE per stagione / anno solare + registro storico consultabile.
 */
export const MoseClosuresStatsWidget: React.FC<{
  operations: MoseOperationsSnapshot | null;
  compact?: boolean;
  activeEventNumber?: number | null;
  onSelectEvent?: (ev: MoseClosureEvent) => void;
}> = ({ operations, compact = false, activeEventNumber = null, onSelectEvent }) => {
  const { t } = useTranslation();
  const [groupBy, setGroupBy] = useState<'seasons' | 'years'>('seasons');
  const [showAllEvents, setShowAllEvents] = useState(false);

  if (!operations) {
    return (
      <div className="p-4 rounded-xl bg-[var(--rule)]/20 border border-[var(--rule)] text-xs font-mono text-[var(--ink-3)]">
        {t('ui.moseDashboard.loadingOps')}
      </div>
    );
  }

  const series =
    groupBy === 'seasons'
      ? operations.seasons.map((s) => ({ label: s.season, value: s.closures, inProgress: s.inProgress }))
      : operations.years.map((y) => ({ label: String(y.year), value: y.closures, inProgress: y.inProgress }));

  const maxVal = Math.max(1, ...series.map((s) => s.value));
  const visibleEvents = showAllEvents ? operations.events : operations.events.slice(0, compact ? 5 : 12);

  return (
    <div className="flex flex-col gap-4">
      {/* Grafico a barre stagioni / anni */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-[var(--ink)]">{t('ui.moseDashboard.historyTitle')}</h3>
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                {t('ui.moseDashboard.totalClosuresBadge', { n: operations.totalClosures })}
              </span>
            </div>
            <p className="text-[11px] text-[var(--ink-3)] mt-0.5">{t('ui.moseDashboard.historySubtitle')}</p>
          </div>

          <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ground)] p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setGroupBy('seasons')}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                groupBy === 'seasons' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              {t('ui.moseDashboard.bySeason')}
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('years')}
              className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                groupBy === 'years' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              {t('ui.moseDashboard.byYear')}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {series.map((item) => (
            <div key={item.label} className="flex items-center gap-2.5 text-xs font-mono">
              <span className="w-24 shrink-0 text-[var(--ink-2)] truncate">
                {item.label}
                {item.inProgress ? '*' : ''}
              </span>
              <div className="flex-1 h-4 rounded-md bg-[var(--ground)] border border-[var(--rule)] overflow-hidden">
                <div
                  className={`h-full rounded-md ${item.inProgress ? 'bg-amber-400/80' : 'bg-cyan-400/80'}`}
                  style={{ width: `${Math.max(4, Math.round((item.value / maxVal) * 100))}%` }}
                />
              </div>
              <span className="w-8 text-right font-bold text-[var(--ink)] tabular-nums">{item.value}</span>
            </div>
          ))}
        </div>
        <p className="text-[10px] font-mono text-[var(--ink-3)]">{t('ui.moseDashboard.inProgressNote')}</p>
      </div>

      {/* Registro dei sollevamenti */}
      {operations.events.length > 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-sm font-bold text-[var(--ink)]">{t('ui.moseDashboard.eventsTitle')}</h3>
            <a
              href={PROVIDERS.autoritaLaguna.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-mono text-cyan-400 hover:underline"
            >
              <span>{PROVIDERS.autoritaLaguna.portalName}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--rule)] text-[10px] font-mono uppercase text-[var(--ink-3)]">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">{t('ui.moseDashboard.colDate')}</th>
                  <th className="py-2 pr-3">{t('ui.moseDashboard.colBarriers')}</th>
                  <th className="py-2 pr-3">{t('ui.moseDashboard.colDuration')}</th>
                  <th className="py-2">{t('ui.moseDashboard.colMaxSea')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rule)]/60">
                {visibleEvents.map((ev) => (
                  <tr
                    key={ev.number}
                    onClick={() => onSelectEvent?.(ev)}
                    className={`${onSelectEvent ? 'cursor-pointer' : ''} ${
                      ev.number === activeEventNumber ? 'bg-amber-500/15' : 'hover:bg-[var(--rule)]/20'
                    }`}
                  >
                    <td className="py-2 pr-3 font-mono font-bold text-cyan-400 whitespace-nowrap">{ev.number}</td>
                    <td className="py-2 pr-3 font-mono text-[var(--ink)] whitespace-nowrap">{ev.dateLabel}</td>
                    <td className="py-2 pr-3 text-[var(--ink-2)] whitespace-nowrap">{ev.barriersClosed}</td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-[var(--ink-2)]">{ev.durationSummary}</td>
                    <td className="py-2 font-mono text-[11px] text-[var(--ink)]">
                      {ev.maxSeaCm !== null && (
                        <span className="inline-block mr-1.5 px-1.5 py-0.5 rounded bg-blue-500/15 text-blue-300 font-bold">
                          +{ev.maxSeaCm} cm
                        </span>
                      )}
                      <span className="text-[var(--ink-3)]">{ev.maxSeaSummary}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {operations.events.length > (compact ? 5 : 12) && (
            <button
              type="button"
              onClick={() => setShowAllEvents((v) => !v)}
              className="self-start px-3 py-1.5 rounded-lg text-xs font-mono font-semibold bg-[var(--rule)]/50 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] cursor-pointer"
            >
              {showAllEvents
                ? t('ui.moseDashboard.showLess')
                : t('ui.moseDashboard.showAllEvents', { n: operations.events.length })}
            </button>
          )}
        </div>
      )}
    </div>
  );
};

/** Intervallo stimato per singola manovra completa (fonti istituzionali: Commissario MOSE / Provveditorato OO.PP.). */
const LIFT_COST_MIN_EUR = 200_000;
const LIFT_COST_MAX_EUR = 250_000;
/** Costo di costruzione complessivo stimato (fonti MIT / Corte dei Conti, ~6,2 Mld €). */
const CONSTRUCTION_COST_M_EUR = 6200;
/** Danni evitati comunicati ufficialmente dal MIT al passaggio all'Autorità per la Laguna (>3 Mld €). */
const AVOIDED_DAMAGE_MIT_M_EUR = 3000;

function formatMillionsEur(eur: number, lang: 'it' | 'en'): string {
  const m = eur / 1_000_000;
  return m.toLocaleString(lang === 'en' ? 'en-GB' : 'it-IT', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}

/**
 * Scheda stima indicativa dei costi operativi di azionamento, manutenzione fissa annua
 * e bilancio costi vs danni evitati (operativo 2020-oggi e recupero costruzione).
 */
export const MoseOperatingCostWidget: React.FC<{
  operations: MoseOperationsSnapshot | null;
}> = ({ operations }) => {
  const { t, language } = useTranslation();
  const lang = language === 'en' ? 'en' : 'it';

  if (!operations || operations.totalClosures === 0) return null;

  const totalMin = operations.totalClosures * LIFT_COST_MIN_EUR;
  const totalMax = operations.totalClosures * LIFT_COST_MAX_EUR;
  const partialCount = operations.events.filter(
    (e) => e.barriersClosed && !/tutte/i.test(e.barriersClosed),
  ).length;

  const latestYear =
    operations.years.length > 0
      ? operations.years[operations.years.length - 1]
      : null;
  const yearMin = latestYear ? latestYear.closures * LIFT_COST_MIN_EUR : 0;
  const yearMax = latestYear ? latestYear.closures * LIFT_COST_MAX_EUR : 0;

  // Conteggi esatti calcolati live dal registro ufficiale dei sollevamenti
  const exceptionalCount = operations.events.filter((e) => (e.maxSeaCm ?? 0) >= 140).length;
  const veryHighCount = operations.events.filter((e) => (e.maxSeaCm ?? 0) >= 120 && (e.maxSeaCm ?? 0) < 140).length;
  const maxBlockedCm = operations.events.reduce<number | null>(
    (acc, e) => (e.maxSeaCm !== null && (acc === null || e.maxSeaCm > acc) ? e.maxSeaCm : acc),
    null,
  );

  // Anni operativi dal 2020 (es. 2020..2026 = ~6 anni)
  const operatingYears = Math.max(1, operations.years.length > 1 ? operations.years.length - 1 : 5);
  // Stima cumulata gestione+manutenzione dal 2020 (da 63 M€/anno iniziali a 110 M€/anno a regime)
  const cumMaintMinM = Math.round(operatingYears * 63 + totalMin / 1_000_000);
  const cumMaintMaxM = Math.round(operatingYears * 110 + totalMax / 1_000_000);
  const totalSpentMidM = CONSTRUCTION_COST_M_EUR + Math.round((cumMaintMinM + cumMaintMaxM) / 2);
  const paybackPct = Math.min(100, Math.round((AVOIDED_DAMAGE_MIT_M_EUR / totalSpentMidM) * 100));

  // Trend utilizzi per anno solare (escludendo il 2020 parziale per le medie triennali e la retta di tendenza)
  const fullYears = operations.years.filter((y) => y.year >= 2021);
  const earlySlice = fullYears.slice(0, Math.min(3, fullYears.length));
  const recentSlice = fullYears.slice(-Math.min(3, fullYears.length));
  const earlyAvg = earlySlice.length
    ? Math.round((earlySlice.reduce((s, y) => s + y.closures, 0) / earlySlice.length) * 10) / 10
    : null;
  const recentAvg = recentSlice.length
    ? Math.round((recentSlice.reduce((s, y) => s + y.closures, 0) / recentSlice.length) * 10) / 10
    : null;
  const trendDeltaPct =
    earlyAvg && recentAvg && earlyAvg > 0
      ? Math.round(((recentAvg - earlyAvg) / earlyAvg) * 100)
      : null;

  // Regressione lineare sui fullYears per disegnare la linea di tendenza reale
  const trendLine = (() => {
    const pts = operations.years;
    if (pts.length < 3) return null;
    const regPts = pts
      .map((y, idx) => ({ idx, val: y.closures, year: y.year }))
      .filter((p) => p.year >= 2021);
    if (regPts.length < 2) return null;
    const n = regPts.length;
    const sumX = regPts.reduce((s, p) => s + p.idx, 0);
    const sumY = regPts.reduce((s, p) => s + p.val, 0);
    const sumXY = regPts.reduce((s, p) => s + p.idx * p.val, 0);
    const sumXX = regPts.reduce((s, p) => s + p.idx * p.idx, 0);
    const denom = n * sumXX - sumX * sumX;
    if (Math.abs(denom) < 1e-6) return null;
    const slope = (n * sumXY - sumX * sumY) / denom;
    const intercept = (sumY - slope * sumX) / n;
    return {
      startIdx: regPts[0].idx,
      endIdx: regPts[regPts.length - 1].idx,
      startVal: intercept + slope * regPts[0].idx,
      endVal: intercept + slope * regPts[regPts.length - 1].idx,
      slopePerYear: Math.round(slope * 10) / 10,
    };
  })();

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Euro className="w-4 h-4 text-amber-400 shrink-0" />
          <h3 className="text-sm font-bold text-[var(--ink)]">{t('ui.moseDashboard.costTitle')}</h3>
          <span className="px-1.5 py-0.5 rounded text-[10px] font-mono border bg-cyan-500/15 text-cyan-400 border-cyan-500/30">
            {t('ui.metricsPage.basis_stima')}
          </span>
        </div>
        <span className="text-[10px] font-mono text-[var(--ink-3)]">
          {t('ui.moseDashboard.costUnitRange')}
        </span>
      </div>

      {/* Riga 1: Costi operativi e manutenzione */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-[var(--ground)]/80 border border-[var(--rule)] flex flex-col gap-1">
          <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">
            {t('ui.moseDashboard.costSince2020Label', { n: operations.totalClosures })}
          </span>
          <strong className="text-xl font-mono font-bold text-amber-400 tabular-nums">
            ~{formatMillionsEur(totalMin, lang)}–{formatMillionsEur(totalMax, lang)} M€
          </strong>
          <span className="text-[10px] text-[var(--ink-3)]">
            {t('ui.moseDashboard.costPartialNote', { partial: partialCount })}
          </span>
        </div>

        {latestYear && (
          <div className="p-3.5 rounded-xl bg-[var(--ground)]/80 border border-[var(--rule)] flex flex-col gap-1">
            <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">
              {t('ui.moseDashboard.costYearLabel', { year: latestYear.year, n: latestYear.closures })}
            </span>
            <strong className="text-xl font-mono font-bold text-cyan-400 tabular-nums">
              ~{formatMillionsEur(yearMin, lang)}–{formatMillionsEur(yearMax, lang)} M€
            </strong>
            <span className="text-[10px] text-[var(--ink-3)]">
              {t('ui.moseDashboard.costYearNote')}
            </span>
          </div>
        )}

        <div className="p-3.5 rounded-xl bg-[var(--ground)]/80 border border-[var(--rule)] flex flex-col gap-1">
          <span className="text-[10px] font-mono uppercase text-[var(--ink-3)]">
            {t('ui.moseDashboard.costAnnualFixedLabel')}
          </span>
          <strong className="text-xl font-mono font-bold text-rose-400 tabular-nums">
            100–114 M€/anno
          </strong>
          <span className="text-[10px] text-[var(--ink-3)]">
            {t('ui.moseDashboard.costAnnualFixedNote')}
          </span>
        </div>
      </div>

      {/* Riga 2: Bilancio Costi vs Danni evitati (2 piani distinti: operativo vs costruzione) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 pt-2 border-t border-[var(--rule)]/70">
        {/* Piano 1: Bilancio operativo 2020-oggi */}
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-bold uppercase text-emerald-300">
              {t('ui.moseDashboard.roiOperatingTitle')}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
              {t('ui.moseDashboard.roiOperatingBadge')}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2 flex-wrap font-mono">
            <div>
              <span className="text-[10px] text-[var(--ink-3)] block">{t('ui.moseDashboard.avoidedDamagesLabel')}</span>
              <strong className="text-xl font-extrabold text-emerald-400">&gt; 3,0 Mld €</strong>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-[var(--ink-3)] block">{t('ui.moseDashboard.cumOperatingLabel')}</span>
              <strong className="text-sm font-bold text-[var(--ink)]">
                ~{cumMaintMinM}–{cumMaintMaxM} M€
              </strong>
            </div>
          </div>
          <p className="text-[11px] text-[var(--ink-2)] leading-snug">
            {t('ui.moseDashboard.roiOperatingNote', {
              exc: exceptionalCount,
              vhigh: veryHighCount,
              max: maxBlockedCm !== null ? `+${maxBlockedCm} cm` : '—',
            })}
          </p>
        </div>

        {/* Piano 2: Recupero investimento totale (costruzione + gestione) */}
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] font-mono font-bold uppercase text-amber-300">
              {t('ui.moseDashboard.roiTotalTitle')}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
              {t('ui.moseDashboard.roiTotalBadge', { pct: paybackPct })}
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex-1 h-3 rounded-full bg-[var(--ground)] border border-[var(--rule)] overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400" style={{ width: `${paybackPct}%` }} />
            </div>
            <span className="text-xs font-mono font-bold text-amber-300 tabular-nums">~{paybackPct}%</span>
          </div>
          <p className="text-[11px] text-[var(--ink-2)] leading-snug">
            {t('ui.moseDashboard.roiTotalNote')}
          </p>
        </div>
      </div>

      {/* Riga 3: Grafico trend chiusure annue + retta di tendenza + prospettiva costi */}
      {operations.years.length >= 3 && (
        <div className="p-3.5 sm:p-4 rounded-xl bg-[var(--ground)]/80 border border-[var(--rule)] flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              <TrendingUp className="w-4 h-4 text-amber-400 shrink-0" />
              <h4 className="text-xs font-bold text-[var(--ink)]">{t('ui.moseDashboard.trendChartTitle')}</h4>
              {trendDeltaPct !== null && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-bold border ${
                    trendDeltaPct > 0
                      ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                      : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  {trendDeltaPct > 0 ? `+${trendDeltaPct}%` : `${trendDeltaPct}%`} {t('ui.moseDashboard.trendUsageSuffix')}
                </span>
              )}
            </div>
            <span className="text-[10px] font-mono text-rose-300 font-semibold">
              {t('ui.moseDashboard.trendOutlookBadge')}
            </span>
          </div>

          {/* Grafico a barre per anno + retta di tendenza lineare */}
          {(() => {
            const yrs = operations.years;
            const W = 680;
            const H = 185;
            const PAD_L = 38;
            const PAD_R = 16;
            const PAD_T = 22;
            const PAD_B = 34;
            const plotW = W - PAD_L - PAD_R;
            const plotH = H - PAD_T - PAD_B;
            const maxY = Math.max(45, Math.ceil((Math.max(...yrs.map((y) => y.closures)) + 5) / 10) * 10);
            const stepX = plotW / yrs.length;
            const barW = Math.min(46, stepX * 0.56);
            const xCenter = (i: number) => PAD_L + i * stepX + stepX / 2;
            const yFor = (v: number) => PAD_T + plotH * (1 - Math.max(0, Math.min(1, v / maxY)));
            const ticks = [0, Math.round(maxY / 2), maxY];

            return (
              <div className="overflow-x-auto">
                <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[440px] h-44 sm:h-48 block">
                  {ticks.map((tk) => {
                    const y = yFor(tk);
                    return (
                      <g key={tk}>
                        <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="currentColor" strokeOpacity="0.1" />
                        <text
                          x={PAD_L - 6}
                          y={y + 3}
                          textAnchor="end"
                          fill="currentColor"
                          fillOpacity="0.55"
                          fontSize="9.5"
                          fontFamily="ui-monospace, monospace"
                        >
                          {tk}
                        </text>
                      </g>
                    );
                  })}

                  {yrs.map((y, i) => {
                    const cx = xCenter(i);
                    const yTop = yFor(y.closures);
                    const h = Math.max(2, PAD_T + plotH - yTop);
                    const costMidM = ((y.closures * 225_000) / 1_000_000).toFixed(1);
                    const isPartialStart = y.year === 2020;
                    const fill = y.inProgress ? '#f59e0b' : isPartialStart ? '#64748b' : '#38bdf8';
                    return (
                      <g key={y.year}>
                        <rect
                          x={cx - barW / 2}
                          y={yTop}
                          width={barW}
                          height={h}
                          rx="4"
                          fill={fill}
                          fillOpacity={isPartialStart ? 0.55 : 0.85}
                        >
                          <title>{`${y.year}: ${y.closures} chiusure (~${costMidM} M€ azionamenti)`}</title>
                        </rect>
                        <text
                          x={cx}
                          y={yTop - 6}
                          textAnchor="middle"
                          fill="currentColor"
                          fontSize="10.5"
                          fontWeight="700"
                          fontFamily="ui-monospace, monospace"
                        >
                          {y.closures}
                          {y.inProgress ? '*' : ''}
                        </text>
                        <text
                          x={cx}
                          y={H - 17}
                          textAnchor="middle"
                          fill="currentColor"
                          fillOpacity="0.8"
                          fontSize="10"
                          fontWeight="600"
                          fontFamily="ui-monospace, monospace"
                        >
                          {y.year}
                        </text>
                        <text
                          x={cx}
                          y={H - 5}
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="8.5"
                          fontFamily="ui-monospace, monospace"
                        >
                          ~{costMidM}M€
                        </text>
                      </g>
                    );
                  })}

                  {/* Linea di tendenza lineare (anni completi 2021-oggi) */}
                  {trendLine && (
                    <g>
                      <line
                        x1={xCenter(trendLine.startIdx)}
                        y1={yFor(trendLine.startVal)}
                        x2={xCenter(trendLine.endIdx)}
                        y2={yFor(trendLine.endVal)}
                        stroke="#fb7185"
                        strokeWidth="2.2"
                        strokeDasharray="6 4"
                      />
                      <circle cx={xCenter(trendLine.startIdx)} cy={yFor(trendLine.startVal)} r="3.5" fill="#fb7185" />
                      <circle cx={xCenter(trendLine.endIdx)} cy={yFor(trendLine.endVal)} r="3.5" fill="#fb7185" />
                    </g>
                  )}
                </svg>
              </div>
            );
          })()}

          {/* Sintesi comparativa tra primi 3 anni e ultimi 3 anni */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-mono">
            {earlyAvg !== null && recentAvg !== null && (
              <div className="px-2.5 py-1.5 rounded-lg bg-[var(--rule)]/25 border border-[var(--rule)]/60 text-[var(--ink-2)]">
                {t('ui.moseDashboard.trendAvgCompare', {
                  early: earlyAvg.toLocaleString(lang === 'en' ? 'en-GB' : 'it-IT'),
                  recent: recentAvg.toLocaleString(lang === 'en' ? 'en-GB' : 'it-IT'),
                })}
              </div>
            )}
            <div className="px-2.5 py-1.5 rounded-lg bg-[var(--rule)]/25 border border-[var(--rule)]/60 text-[var(--ink-2)]">
              {t('ui.moseDashboard.trendFutureNote')}
            </div>
          </div>
        </div>
      )}

      <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">
        {t('ui.moseDashboard.costMethodology')}
      </p>
    </div>
  );
};

/**
 * Grafico temporale interattivo di tutti i sollevamenti MOSE (picco in mare ZMPS o durata in ore)
 * con selezione evento e riproduzione animata collegata a MoseBarrierDiagram.
 */
export const MoseEventsTimelineChart: React.FC<{
  events: MoseClosureEvent[];
  activeEventNumber: number | null;
  isReplaying: boolean;
  onSelectEvent: (ev: MoseClosureEvent) => void;
  onToggleReplay: () => void;
}> = ({ events, activeEventNumber, isReplaying, onSelectEvent, onToggleReplay }) => {
  const { t } = useTranslation();
  const [metric, setMetric] = useState<'seaCm' | 'duration'>('seaCm');

  // Ordine cronologico dal primo sollevamento al più recente
  const chrono = useMemo(() => [...events].sort((a, b) => a.number - b.number), [events]);

  if (chrono.length === 0) return null;

  const W = 820;
  const H = 190;
  const PAD_L = 44;
  const PAD_R = 14;
  const PAD_T = 18;
  const PAD_B = 28;
  const plotW = W - PAD_L - PAD_R;
  const plotH = H - PAD_T - PAD_B;

  const maxMetric =
    metric === 'seaCm'
      ? Math.max(160, ...chrono.map((e) => e.maxSeaCm ?? 0))
      : Math.max(480, ...chrono.map((e) => e.durationMinutes ?? 0));
  const minMetric = metric === 'seaCm' ? 80 : 0;

  const yFor = (val: number) => {
    const ratio = Math.max(0, Math.min(1, (val - minMetric) / Math.max(1, maxMetric - minMetric)));
    return PAD_T + plotH * (1 - ratio);
  };

  const stepX = plotW / chrono.length;
  const barW = Math.max(2, Math.min(10, stepX * 0.72));

  // Posizione dei marcatori anno (primo evento di ogni anno)
  const yearMarks: Array<{ year: string; x: number }> = [];
  const seenYears = new Set<string>();
  chrono.forEach((ev, idx) => {
    const m = ev.dateLabel.match(/(20\d{2})/);
    if (m && !seenYears.has(m[1])) {
      seenYears.add(m[1]);
      yearMarks.push({ year: m[1], x: PAD_L + idx * stepX + stepX / 2 });
    }
  });

  const activeEv = chrono.find((e) => e.number === activeEventNumber) ?? chrono[chrono.length - 1];
  const refLineY = metric === 'seaCm' ? yFor(110) : yFor(240);
  const yTicks =
    metric === 'seaCm'
      ? [90, 110, 130, 150, Math.ceil(maxMetric / 10) * 10]
      : [0, 120, 240, 360, Math.ceil(maxMetric / 60) * 60];

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h3 className="text-sm font-bold text-[var(--ink)]">
            {t('ui.moseDashboard.timelineChartTitle', { n: chrono.length })}
          </h3>
          <p className="text-[11px] text-[var(--ink-3)]">{t('ui.moseDashboard.timelineChartSubtitle')}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-lg border border-[var(--rule)] bg-[var(--ground)] p-0.5 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setMetric('seaCm')}
              className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                metric === 'seaCm' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              {t('ui.moseDashboard.metricSeaPeak')}
            </button>
            <button
              type="button"
              onClick={() => setMetric('duration')}
              className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                metric === 'duration' ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-[var(--ink-3)] hover:text-[var(--ink)]'
              }`}
            >
              {t('ui.moseDashboard.metricDuration')}
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleReplay}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold border cursor-pointer transition-colors ${
              isReplaying
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                : 'bg-sky-500/20 text-sky-300 border-sky-500/40 hover:bg-sky-500/30'
            }`}
          >
            {isReplaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isReplaying ? t('ui.moseDashboard.replayPause') : t('ui.moseDashboard.replayShort')}</span>
          </button>
        </div>
      </div>

      <div className="rounded-xl bg-[var(--ground)] border border-[var(--rule)] p-2 overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[540px] h-44 sm:h-48 block">
          {/* Griglia orizzontale e valori asse Y */}
          {yTicks.map((val) => {
            const y = yFor(val);
            return (
              <g key={val}>
                <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
                <text
                  x={PAD_L - 6}
                  y={y + 3}
                  textAnchor="end"
                  fill="currentColor"
                  fillOpacity="0.55"
                  fontSize="9.5"
                  fontFamily="ui-monospace, monospace"
                >
                  {metric === 'seaCm' ? `+${val}` : `${Math.round(val / 60)}h`}
                </text>
              </g>
            );
          })}

          {/* Linea di riferimento (+110 cm soglia MOSE oppure 4h) */}
          <line
            x1={PAD_L}
            y1={refLineY}
            x2={W - PAD_R}
            y2={refLineY}
            stroke="#f59e0b"
            strokeOpacity="0.65"
            strokeDasharray="4 3"
            strokeWidth="1.2"
          />

          {/* Fascia verticale di guida dietro la barra selezionata */}
          {activeEventNumber !== null && (() => {
            const idx = chrono.findIndex((e) => e.number === activeEventNumber);
            if (idx < 0) return null;
            const cx = PAD_L + idx * stepX + stepX / 2;
            return (
              <g pointerEvents="none">
                <rect
                  x={cx - Math.max(barW + 4, 8) / 2}
                  y={PAD_T}
                  width={Math.max(barW + 4, 8)}
                  height={plotH}
                  rx="2"
                  fill="#fde047"
                  fillOpacity="0.16"
                />
                <line
                  x1={cx}
                  y1={PAD_T}
                  x2={cx}
                  y2={PAD_T + plotH}
                  stroke="#fde047"
                  strokeOpacity="0.7"
                  strokeDasharray="3 2"
                  strokeWidth="1"
                />
              </g>
            );
          })()}

          {/* Barre per ogni sollevamento */}
          {chrono.map((ev, idx) => {
            const rawVal = metric === 'seaCm' ? ev.maxSeaCm : ev.durationMinutes;
            if (rawVal === null || rawVal <= 0) return null;
            const x = PAD_L + idx * stepX + (stepX - barW) / 2;
            const cx = PAD_L + idx * stepX + stepX / 2;
            const y = yFor(rawVal);
            const h = Math.max(2, PAD_T + plotH - y);
            const isSelected = ev.number === activeEventNumber;
            const hasSelection = activeEventNumber !== null;
            const fill = isSelected
              ? '#fde047'
              : metric === 'seaCm'
                ? rawVal >= 140
                  ? '#f43f5e'
                  : rawVal >= 120
                    ? '#f59e0b'
                    : '#38bdf8'
                : rawVal >= 360
                  ? '#f59e0b'
                  : '#2dd4bf';
            const activeW = isSelected ? Math.max(barW + 3, 6) : barW;
            const activeX = isSelected ? cx - activeW / 2 : x;
            const labelX = Math.max(PAD_L + 36, Math.min(W - PAD_R - 36, cx));
            return (
              <g key={ev.number}>
                <rect
                  x={activeX}
                  y={y}
                  width={activeW}
                  height={h}
                  rx={isSelected ? '2' : '1'}
                  fill={fill}
                  fillOpacity={isSelected ? 1 : hasSelection ? 0.42 : 0.84}
                  stroke={isSelected ? '#ffffff' : 'none'}
                  strokeWidth={isSelected ? 1.2 : 0}
                  className="cursor-pointer transition-opacity hover:opacity-100"
                  onClick={() => onSelectEvent(ev)}
                >
                  <title>
                    {`#${ev.number} · ${ev.dateLabel} · ${ev.barriersClosed}${ev.maxSeaCm ? ` · +${ev.maxSeaCm} cm` : ''}${ev.durationMinutes ? ` · ${formatDurationShort(ev.durationMinutes)}` : ''}`}
                  </title>
                </rect>
                {isSelected && (
                  <g pointerEvents="none">
                    <circle cx={cx} cy={y} r="4.2" fill="#fde047" stroke="#0f172a" strokeWidth="1.5" />
                    <rect
                      x={labelX - 34}
                      y={Math.max(2, y - 22)}
                      width="68"
                      height="15"
                      rx="4"
                      fill="#0f172a"
                      stroke="#fde047"
                      strokeWidth="1"
                    />
                    <text
                      x={labelX}
                      y={Math.max(2, y - 22) + 10.5}
                      textAnchor="middle"
                      fill="#fef08a"
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="ui-monospace, monospace"
                    >
                      #{ev.number} · {metric === 'seaCm' ? `+${rawVal}` : formatDurationShort(rawVal)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Marcatori anno asse X */}
          {yearMarks.map((ym) => (
            <g key={ym.year}>
              <line x1={ym.x} y1={PAD_T + plotH} x2={ym.x} y2={PAD_T + plotH + 4} stroke="currentColor" strokeOpacity="0.35" />
              <text
                x={ym.x}
                y={H - 8}
                textAnchor="middle"
                fill="currentColor"
                fillOpacity="0.65"
                fontSize="10"
                fontFamily="ui-monospace, monospace"
              >
                {ym.year}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* Dettaglio dell'evento selezionato / in riproduzione */}
      {activeEv && (
        <div className="flex items-center justify-between gap-2 flex-wrap px-3 py-2 rounded-xl bg-[var(--ground)]/80 border border-[var(--rule)] text-xs font-mono">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-bold">#{activeEv.number}</span>
            <span className="text-[var(--ink)] font-semibold">{activeEv.dateLabel}</span>
            <span className="text-[var(--ink-3)]">· {activeEv.barriersClosed}</span>
          </div>
          <div className="flex items-center gap-3 text-[11px]">
            {activeEv.maxSeaCm !== null && (
              <span className="text-sky-400 font-bold">+{activeEv.maxSeaCm} cm ZMPS</span>
            )}
            {activeEv.durationMinutes !== null && (
              <span className="text-teal-400 font-bold">{formatDurationShort(activeEv.durationMinutes)}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Pannello completo riusabile in /indicators (che carica /api/tide autonomamente se non passato).
 */
export const MoseOperationsPanel: React.FC<{
  tideData?: TideResponse['data'] | null;
  compact?: boolean;
  showDashboardLink?: boolean;
}> = ({ tideData: externalTideData, compact = false, showDashboardLink = false }) => {
  const { t } = useTranslation();
  const [fetched, setFetched] = useState<TideResponse['data'] | null>(null);
  const [selectedEventNumber, setSelectedEventNumber] = useState<number | null>(null);
  const [isReplaying, setIsReplaying] = useState(false);

  useEffect(() => {
    if (externalTideData !== undefined) return;
    let cancelled = false;
    fetch('/api/tide')
      .then((r) => r.json().catch(() => null) as Promise<TideResponse | null>)
      .then((json) => {
        if (!cancelled && json?.data) setFetched(json.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [externalTideData]);

  const data = externalTideData !== undefined ? externalTideData : fetched;
  const gates = useMemo(() => data?.moseGates ?? [], [data]);
  const ops = data?.moseOperations ?? null;

  const chronoEvents = useMemo(
    () => [...(ops?.events ?? [])].sort((a, b) => a.number - b.number),
    [ops],
  );

  // Riproduzione automatica di tutti i sollevamenti in ordine cronologico (2.3s per evento)
  useEffect(() => {
    if (!isReplaying || chronoEvents.length === 0) return;
    const id = window.setInterval(() => {
      setSelectedEventNumber((cur) => {
        const idx = chronoEvents.findIndex((e) => e.number === cur);
        const nextIdx = idx < 0 || idx >= chronoEvents.length - 1 ? 0 : idx + 1;
        return chronoEvents[nextIdx].number;
      });
    }, 2300);
    return () => window.clearInterval(id);
  }, [isReplaying, chronoEvents]);

  const activeEvent = useMemo(
    () => (selectedEventNumber !== null ? chronoEvents.find((e) => e.number === selectedEventNumber) ?? null : null),
    [selectedEventNumber, chronoEvents],
  );

  const handleToggleReplay = () => {
    if (chronoEvents.length === 0) return;
    setIsReplaying((prev) => {
      const next = !prev;
      if (next && selectedEventNumber === null) {
        setSelectedEventNumber(chronoEvents[0].number);
      }
      return next;
    });
  };

  const handleSelectEvent = (ev: MoseClosureEvent) => {
    setIsReplaying(false);
    setSelectedEventNumber(ev.number);
  };

  const handleClearActiveEvent = () => {
    setIsReplaying(false);
    setSelectedEventNumber(null);
  };

  const avgSeaCm = useMemo(() => {
    const vals = gates.map((g) => g.tideSeaCm).filter((v): v is number => v !== null);
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : data?.reference?.levelCm ?? null;
  }, [gates, data]);

  const avgLagoonCm = data?.reference?.levelCm ?? null;

  return (
    <div className="flex flex-col gap-4">
      {showDashboardLink && (
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <p className="text-xs text-[var(--ink-2)] flex items-center gap-1.5">
            <Waves className="w-4 h-4 text-blue-400 shrink-0" />
            <span>{t('ui.moseDashboard.indicatorsIntro')}</span>
          </p>
          <Link
            href="/mose"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35"
          >
            <span>{t('ui.mose.openDashboard')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      <MoseLiveBarriersCard moseGates={gates} operations={ops} />
      <MoseBarrierDiagram
        moseGates={gates}
        liveSeaCm={avgSeaCm}
        liveLagoonCm={avgLagoonCm}
        activeEvent={activeEvent}
        isReplaying={isReplaying}
        onToggleReplay={handleToggleReplay}
        onClearActiveEvent={handleClearActiveEvent}
        totalEventsCount={chronoEvents.length}
      />
      {chronoEvents.length > 0 && (
        <MoseEventsTimelineChart
          events={chronoEvents}
          activeEventNumber={selectedEventNumber}
          isReplaying={isReplaying}
          onSelectEvent={handleSelectEvent}
          onToggleReplay={handleToggleReplay}
        />
      )}
      <MoseOperatingCostWidget operations={ops} />
      <MoseClosuresStatsWidget
        operations={ops}
        compact={compact}
        activeEventNumber={selectedEventNumber}
        onSelectEvent={handleSelectEvent}
      />
    </div>
  );
};
