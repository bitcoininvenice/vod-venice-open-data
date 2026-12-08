import React from 'react';
import { buildLedMatrix } from '@/lib/ledDotMatrix';

export type LedDisplayVariant = 'compact' | 'card' | 'board' | 'hero';

/**
 * Display a matrice di LED rossi rotondi (stile tabellone della farmacia in Campo San Bortolo):
 * ogni punto spento resta leggermente visibile sullo sfondo scuro, mentre i LED accesi emettono
 * bagliore rosso acceso con nucleo caldo.
 */
export function LedDotMatrixDisplay({
  value,
  variant,
}: {
  value: string;
  variant: LedDisplayVariant;
}) {
  const padX = variant === 'compact' ? 1 : 2;
  const padY = 1;
  const matrix = buildLedMatrix(value, padX, padY);
  const pitch = 10;
  const vbWidth = matrix.cols * pitch;
  const vbHeight = matrix.rows * pitch;

  const containerCls =
    variant === 'board'
      ? 'w-full max-w-4xl rounded-2xl border-2 border-[#3b1216] bg-[#070203] px-3 py-3 sm:px-6 sm:py-5 shadow-[inset_0_0_40px_rgba(0,0,0,0.95),0_0_55px_rgba(255,24,24,0.22)]'
      : variant === 'hero'
        ? 'w-full max-w-2xl sm:max-w-3xl rounded-2xl border-2 border-[#3b1216] bg-[#070203] px-3 py-3 sm:px-6 sm:py-5 shadow-[inset_0_0_40px_rgba(0,0,0,0.95),0_0_55px_rgba(255,24,24,0.24)]'
        : variant === 'compact'
          ? 'inline-flex rounded-lg border border-[#3a1216] bg-[#070203] px-2 py-1 shadow-[inset_0_0_12px_rgba(0,0,0,0.95),0_0_18px_rgba(255,24,24,0.22)]'
          : 'inline-flex rounded-xl border border-[#3d1317] bg-[#070203] px-3 py-2 shadow-[inset_0_0_24px_rgba(0,0,0,0.95),0_0_28px_rgba(255,24,24,0.20)]';

  const svgCls =
    variant === 'board' || variant === 'hero'
      ? 'w-full h-auto block'
      : variant === 'compact'
        ? 'h-8 sm:h-9 w-auto block'
        : 'h-12 sm:h-14 w-auto max-w-full block';

  return (
    <div className={containerCls} role="img" aria-label={value}>
      <svg
        viewBox={`0 0 ${vbWidth} ${vbHeight}`}
        className={svgCls}
        preserveAspectRatio="xMidYMid meet"
      >
        {matrix.cells.map((cell) => {
          const cx = cell.col * pitch + pitch / 2;
          const cy = cell.row * pitch + pitch / 2;
          if (!cell.on) {
            return (
              <circle
                key={`${cell.col}-${cell.row}`}
                cx={cx}
                cy={cy}
                r={3.1}
                fill="#1d090b"
              />
            );
          }
          return (
            <g key={`${cell.col}-${cell.row}`}>
              <circle cx={cx} cy={cy} r={5.4} fill="#ff1e1e" fillOpacity={0.28} />
              <circle cx={cx} cy={cy} r={3.5} fill="#ff2424" />
              <circle cx={cx} cy={cy} r={1.55} fill="#ff9c9c" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}
