'use client';

import React from 'react';
import { Info } from 'lucide-react';
import type { MetricBasis } from '@/lib/spatialAnalytics';

export type Translate = (path: string, params?: Record<string, string | number>) => string;

export const BASIS_STYLE: Record<MetricBasis, string> = {
  calcolato: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  stima: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
  illustrativo: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
};

/** Etichetta di attendibilità: ogni indicatore dichiara se è calcolato, stimato o di esempio. */
export function BasisBadge({ basis, note, t }: { basis: MetricBasis; note: string; t: Translate }) {
  return (
    <span title={note} className={`px-1.5 py-0.5 rounded text-[10px] font-mono border shrink-0 ${BASIS_STYLE[basis]}`}>
      {t(`ui.metricsPage.basis_${basis}`)}
    </span>
  );
}

/** fetch JSON che fallisce sugli status HTTP di errore (429, 5xx) invece di leggerne il corpo. */
export const getJson = async (url: string) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
};

export const sectionBtnCls = (active: boolean, activeCls: string) =>
  `px-3 py-1.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
    active ? `${activeCls} text-white shadow-md` : 'text-[var(--ink-2)] hover:text-[var(--ink)] hover:bg-[var(--rule)]/60'
  }`;

const HIGHLIGHT_TONES = {
  blue: { box: 'from-blue-950/20 to-blue-900/10 border-blue-500/30', head: 'text-blue-400', value: 'text-cyan-400' },
  rose: { box: 'from-rose-950/20 to-rose-900/10 border-rose-500/30', head: 'text-rose-400', value: 'text-emerald-400' },
  cyan: { box: 'from-cyan-950/20 to-teal-900/10 border-cyan-500/30', head: 'text-cyan-400', value: 'text-cyan-300' },
  amber: { box: 'from-amber-950/20 to-amber-900/10 border-amber-500/30', head: 'text-amber-400', value: 'text-amber-300' },
  purple: { box: 'from-purple-950/20 to-purple-900/10 border-purple-500/30', head: 'text-purple-400', value: 'text-purple-300' },
  emerald: { box: 'from-emerald-950/20 to-emerald-900/10 border-emerald-500/30', head: 'text-emerald-400', value: 'text-rose-400' },
} as const;

export function Highlight({
  icon: Icon,
  tone,
  label,
  value,
  note,
  illustrative = false,
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone: keyof typeof HIGHLIGHT_TONES;
  label: string;
  value: string;
  note: string;
  illustrative?: boolean;
}) {
  const c = HIGHLIGHT_TONES[tone];
  return (
    <div className={`p-3.5 rounded-2xl bg-gradient-to-br border ${c.box} flex flex-col justify-between`}>
      <div className={`flex items-center justify-between mb-1 gap-1 ${c.head}`}>
        <span className="text-[10px] font-mono uppercase font-bold">{label}</span>
        <Icon className="w-4 h-4 shrink-0" />
      </div>
      <strong className={`text-2xl font-mono font-extrabold ${c.value} ${illustrative ? 'opacity-60' : ''}`}>{value}</strong>
      <span className={`text-[10px] mt-1 ${illustrative ? 'text-amber-400 font-mono' : 'text-[var(--ink-3)]'}`}>{note}</span>
    </div>
  );
}

/** Separatore di un contesto degli indicatori territoriali */
export function GroupHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="flex flex-col gap-0.5 pt-2">
      <span className="text-[11px] uppercase font-mono tracking-wider text-cyan-400 font-bold">{title}</span>
      <span className="text-xs text-[var(--ink-3)]">{description}</span>
    </div>
  );
}

export function SectionHeader({
  icon: Icon,
  iconCls,
  title,
  aside,
}: {
  icon: React.ComponentType<{ className?: string }>;
  iconCls: string;
  title: string;
  aside: string;
}) {
  return (
    <div className="flex items-center justify-between border-b border-[var(--rule)] pb-2 flex-wrap gap-2">
      <div className="flex items-center gap-2">
        <Icon className={`w-5 h-5 ${iconCls}`} />
        <h2 className="text-lg font-bold text-[var(--ink)]">{title}</h2>
      </div>
      <span className="text-[11px] font-mono text-[var(--ink-3)]">{aside}</span>
    </div>
  );
}

export function Stat({
  label,
  value,
  valueCls,
  note,
  boxCls = 'bg-[var(--ground)]/80 border-[var(--rule)]',
}: {
  label: string;
  value: string;
  valueCls: string;
  note?: string;
  boxCls?: string;
}) {
  return (
    <div className={`p-3.5 rounded-xl border flex flex-col ${boxCls}`}>
      <span className="text-[10px] font-mono text-[var(--ink-3)] uppercase">{label}</span>
      <strong className={`text-2xl font-mono font-bold ${valueCls}`}>{value}</strong>
      {note && <span className="text-[10px] text-[var(--ink-3)] mt-1">{note}</span>}
    </div>
  );
}

export function MiniStat({ label, value, valueCls = 'text-[var(--ink)]' }: { label: string; value: string; valueCls?: string }) {
  return (
    <div>
      <span className="text-[var(--ink-3)] block text-[10px]">{label}</span>
      <strong className={`font-bold ${valueCls}`}>{value}</strong>
    </div>
  );
}

export function MethodBox({ title, aside, items }: { title: string; aside: string; items: Array<[string, string]> }) {
  return (
    <div className="p-3.5 rounded-xl bg-[var(--ground)]/90 border border-[var(--rule)] flex flex-col gap-2 text-xs">
      <div className="flex items-center justify-between border-b border-[var(--rule)] pb-1.5 gap-2 flex-wrap">
        <span className="font-mono font-bold text-cyan-400 uppercase text-[10px]">{title}</span>
        <span className="text-[10px] font-mono text-amber-300">{aside}</span>
      </div>
      <div className={`grid grid-cols-1 ${items.length === 3 ? 'md:grid-cols-3' : 'sm:grid-cols-2'} gap-2.5 text-[11px] leading-relaxed`}>
        {items.map(([k, v]) => (
          <div key={k}>
            <strong className="text-[var(--ink)] block">{k}</strong>
            <span className="text-[var(--ink-2)]">{v}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MethodologySection({ m }: { m: (key: string) => string }) {
  return (
    <section className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <Info className="w-4 h-4 text-cyan-400" />
        <h3 className="text-sm font-bold text-[var(--ink)]">{m('methodologyTitle')}</h3>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs leading-relaxed text-[var(--ink-2)]">
        {(['Labels', 'Methods', 'Missing'] as const).map((k) => (
          <div key={k} className="p-3 rounded-xl bg-[var(--ground)] border border-[var(--rule)]">
            <strong className="block text-[var(--ink)] mb-1">{m(`methodology${k}Title`)}</strong>
            {m(`methodology${k}Body`)}
          </div>
        ))}
      </div>
    </section>
  );
}
