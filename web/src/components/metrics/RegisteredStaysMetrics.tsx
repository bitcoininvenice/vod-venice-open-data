'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from '@/lib/i18n';
import {
  BUSINESS_STAY_KINDS,
  PRIVATE_STAY_KINDS,
  computeBedsPerResident,
  staysTotals,
  type RegisteredStaysData,
  type StayKind,
} from '@/lib/registeredStays';
import { AIRBNB_DATA } from '@/lib/airbnb';
import { BDSR_DATA } from '@/lib/bdsrCin';
import { LATEST_MONTHLY_OFFICIAL, RESIDENTS_HISTORY } from '@/lib/residentsHistory';

const KINDS: StayKind[] = [...BUSINESS_STAY_KINDS, ...PRIVATE_STAY_KINDS];

/**
 * Strutture ricettive registrate al Comune (GeoIDS) per municipalità e zona dell'imposta di soggiorno, con i posti
 * letto, e il confronto con il registro del Ministero (BDSR) e gli annunci di Inside Airbnb. Solo totali: nessun
 * confronto annuncio per annuncio.
 */
export const RegisteredStaysMetrics: React.FC<{ badge?: React.ReactNode }> = ({ badge }) => {
  const { t, language } = useTranslation();
  const r = (k: string, p?: Record<string, string | number>) => t(`ui.registeredStays.${k}`, p);
  const locale = language === 'it' ? 'it-IT' : 'en-GB';
  const n = (v: number) => v.toLocaleString(locale);
  const [data, setData] = useState<RegisteredStaysData | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/strutture-registrate')
      .then((res) => (res.ok ? res.json() : null))
      .then((j) => alive && j?.success && setData(j.data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  if (!data) return <p className="text-xs text-[var(--ink-3)]" data-testid="registered-stays-metrics">{r('loading')}</p>;
  const tot = staysTotals(data);
  const officialRes = LATEST_MONTHLY_OFFICIAL ?? RESIDENTS_HISTORY.latest;
  const resDate = (LATEST_MONTHLY_OFFICIAL?.endDate ?? RESIDENTS_HISTORY.referenceDate)
    .split('-')
    .reverse()
    .join('/');
  const geoidsDate = data.extractedAt.split('-').reverse().join('/');
  const ratioRows = computeBedsPerResident(data.zones, officialRes);
  const centreRow = ratioRows[0];
  const fmtRatio = (v: number) => v.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtPct = (v: number) => v.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const comparison: [string, number][] = [
    [r('cmpGeoids'), data.total],
    [r('cmpBdsr'), BDSR_DATA.veneziaMunicipality.totalStructures],
    [r('cmpAirbnb'), AIRBNB_DATA.totalListings],
  ];
  return (
    <div className="flex flex-col gap-4" data-testid="registered-stays-metrics">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <p className="text-xs text-[var(--ink-2)] max-w-3xl">{r('intro')}</p>
        {badge}
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {([
          [r('kpiBusinesses'), tot.businesses, r('kpiBeds', { beds: n(tot.businessBeds) })],
          [r('kpiPrivate'), tot.privateStays, r('kpiBeds', { beds: n(tot.privateBeds) })],
          [r('kpiTotal'), data.total, r('kpiBeds', { beds: n(tot.businessBeds + tot.privateBeds) })],
          [r('kpiDate'), data.extractedAt.split('-').reverse().join('/'), r('kpiDateNote')],
        ] as [string, number | string, string][]).map(([label, value, note]) => (
          <div key={label} className="p-4 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-1">
            <span className="text-[10px] uppercase font-mono text-[var(--ink-3)]">{label}</span>
            <span className="text-xl font-bold font-mono text-[var(--ink)]">{typeof value === 'number' ? n(value) : value}</span>
            <span className="text-[11px] text-[var(--ink-3)]">{note}</span>
          </div>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs min-w-[640px]">
          <thead>
            <tr className="text-[10px] uppercase font-mono text-[var(--ink-3)] text-left">
              <th className="p-2">{r('colZone')}</th>
              {KINDS.map((k) => (
                <th key={k} className="p-2 text-right">{t(`ui.stays.kind_${k}`).split(' (')[0]}</th>
              ))}
              <th className="p-2 text-right">{r('colBeds')}</th>
            </tr>
          </thead>
          <tbody>
            {data.zones.map((z) => (
              <tr key={`${z.municipality}-${z.taxZone}`} className="border-t border-[var(--rule)]">
                <td className="p-2 text-[var(--ink)]">
                  {z.municipality}
                  <span className="block text-[10px] text-[var(--ink-3)]">{r('taxZone', { zone: (z.taxZone ?? '–').toLowerCase(), pct: z.taxReductionPct })}</span>
                </td>
                {KINDS.map((k) => (
                  <td key={k} className="p-2 text-right font-mono">{n(z.byKind[k] ?? 0)}</td>
                ))}
                <td className="p-2 text-right font-mono">{n(KINDS.reduce((a, k) => a + (z.beds[k] ?? 0), 0))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Posti letto turistici per residente (GeoIDS ÷ Anagrafe Comune di Venezia) */}
      <div className="p-4 sm:p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="text-sm sm:text-base font-bold text-[var(--ink)] tracking-tight">
            {r('ratioTitle')}
          </h3>
          <p className="text-xs text-[var(--ink-3)]">
            {r('ratioSubtitle', { geoidsDate, resDate })}
          </p>
        </div>

        {/* Evidenza Centro Storico + barra composizione LBT vs altre strutture */}
        <div className="p-3.5 rounded-xl bg-[var(--ground)]/70 border border-[var(--rule)] flex flex-col gap-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-sm sm:text-base font-bold font-mono text-amber-400 tabular-nums">
              {r('ratioCentreHighlight', { ratio: fmtRatio(centreRow.bedsPerResident) })}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-2)] leading-relaxed tabular-nums">
            {r('ratioCentreSub', {
              beds: n(centreRow.totalBeds),
              lbt: n(centreRow.lbtBeds),
              lbtPct: fmtPct(centreRow.lbtSharePct),
              residents: n(centreRow.residents),
              lbtRatio: fmtRatio(centreRow.lbtBedsPerResident),
            })}
          </p>
          <div className="h-2 rounded-full bg-[var(--rule)] overflow-hidden flex" aria-hidden="true">
            <div
              className="h-full bg-amber-400"
              style={{ width: `${Math.min(100, Math.max(0, centreRow.lbtSharePct))}%` }}
            />
            <div
              className="h-full bg-cyan-400/80"
              style={{ width: `${Math.min(100, Math.max(0, 100 - centreRow.lbtSharePct))}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-[var(--ink-3)]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden />
              {r('ratioBarLbt', { pct: fmtPct(centreRow.lbtSharePct) })}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-cyan-400/80" aria-hidden />
              {r('ratioBarOther', { pct: fmtPct(100 - centreRow.lbtSharePct) })}
            </span>
          </div>
        </div>

        {/* Tabella per macro-zona */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs min-w-[560px]">
            <thead>
              <tr className="text-[10px] uppercase font-mono text-[var(--ink-3)] text-left">
                <th className="p-2">{r('ratioColArea')}</th>
                <th className="p-2 text-right">{r('ratioColResidents')}</th>
                <th className="p-2 text-right">{r('ratioColBeds')}</th>
                <th className="p-2 text-right">{r('ratioColLbt')}</th>
                <th className="p-2 text-right">{r('ratioColPerRes')}</th>
                <th className="p-2 text-right">{r('ratioColLbtPerRes')}</th>
              </tr>
            </thead>
            <tbody>
              {ratioRows.map((row) => {
                const isCentre = row.key === 'historicCentre';
                const isTotal = row.key === 'municipality';
                return (
                  <tr
                    key={row.key}
                    className={`border-t border-[var(--rule)] ${isTotal ? 'font-semibold bg-[var(--rule)]/15' : ''}`}
                  >
                    <td className="p-2 text-[var(--ink)]">{r(`ratioZone_${row.key}`)}</td>
                    <td className="p-2 text-right font-mono tabular-nums text-[var(--ink-2)]">{n(row.residents)}</td>
                    <td className="p-2 text-right font-mono tabular-nums text-[var(--ink)]">{n(row.totalBeds)}</td>
                    <td className="p-2 text-right font-mono tabular-nums text-[var(--ink-2)]">
                      {n(row.lbtBeds)}{' '}
                      <span className="text-[10px] text-[var(--ink-3)]">({fmtPct(row.lbtSharePct)}%)</span>
                    </td>
                    <td
                      className={`p-2 text-right font-mono font-bold tabular-nums ${
                        isCentre ? 'text-amber-400' : 'text-[var(--ink)]'
                      }`}
                    >
                      {fmtRatio(row.bedsPerResident)}
                    </td>
                    <td className="p-2 text-right font-mono tabular-nums text-[var(--ink-2)]">
                      {fmtRatio(row.lbtBedsPerResident)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="text-[11px] text-[var(--ink-3)] leading-relaxed flex flex-col gap-1">
          <p className="font-mono">{r('ratioFormula')}</p>
          <p>
            {r('ratioCaveat')}{' '}
            <a
              href="https://ocio-venezia.it/report/aggiornamento-lbt"
              target="_blank"
              rel="noopener noreferrer"
              title="Report LBT – OCIO Venezia"
              className="inline-flex items-center gap-1 text-cyan-400 hover:underline font-mono"
            >
              <span>{r('ratioOcioLink')}</span>
              <ExternalLink className="w-3 h-3" aria-hidden />
            </a>
            .
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-[10px] uppercase font-mono text-[var(--ink-3)]">{r('cmpTitle')}</span>
        {comparison.map(([label, v]) => (
          <div key={label} className="flex items-center justify-between text-xs border-t border-[var(--rule)] pt-1">
            <span className="text-[var(--ink-2)]">{label}</span>
            <span className="font-mono text-[var(--ink)]">{n(v)}</span>
          </div>
        ))}
      </div>
      <p className="text-[11px] text-[var(--ink-3)] leading-relaxed">{r('note')}</p>
    </div>
  );
};
