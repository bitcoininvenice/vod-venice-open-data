'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  ExternalLink,
  Info,
  ShieldCheck,
  Sparkles,
  Ticket,
} from 'lucide-react';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { useTranslation } from '@/lib/i18n';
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
  buildMonthGrid,
  checkAccessFeeDate,
  estimateAccessFeeTariff,
  getAccessFeeFaqs,
  toIsoDate,
} from '@/lib/accessFeeCalendar';

const WEEKDAYS_IT = ['L', 'M', 'M', 'G', 'V', 'S', 'D'];
const WEEKDAYS_EN = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function todayIsoRome(): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Rome',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '2027';
  const m = parts.find((p) => p.type === 'month')?.value ?? '01';
  const d = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${y}-${m}-${d}`;
}

function addDaysIso(iso: string, delta: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return toIsoDate(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

function formatReadableDate(iso: string, isEn: boolean): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return new Intl.DateTimeFormat(isEn ? 'en-GB' : 'it-IT', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

interface ExemptionProfile {
  id: string;
  titleIt: string;
  titleEn: string;
  detailIt: string;
  detailEn: string;
  badgeIt: string;
  badgeEn: string;
  tone: 'emerald' | 'cyan';
}

const EXEMPTION_PROFILES: ExemptionProfile[] = [
  {
    id: 'resident-venice',
    titleIt: 'Residente nel Comune di Venezia',
    titleEn: 'Resident of the City of Venice',
    detailIt: 'Residenti e nati nel Comune non pagano e non richiedono voucher: basta un documento.',
    detailEn: 'Residents or people born in Venice pay nothing and need no voucher — just an ID card.',
    badgeIt: 'Nessun voucher',
    badgeEn: 'No voucher',
    tone: 'emerald',
  },
  {
    id: 'overnight',
    titleIt: 'Pernotto in hotel, B&B o appartamento',
    titleEn: 'Staying overnight in Venice',
    detailIt: 'Chi paga l\'imposta di soggiorno è esente ma registra il voucher gratuito su cda.ve.it.',
    detailEn: 'Overnight guests are exempt but register a free exemption voucher on cda.ve.it.',
    badgeIt: 'Voucher gratuito',
    badgeEn: 'Free voucher',
    tone: 'cyan',
  },
  {
    id: 'veneto-work-study',
    titleIt: 'Residente Veneto, lavoro, studio o ospite',
    titleEn: 'Veneto resident, worker, student or guest',
    detailIt: 'Residenti in Veneto, lavoratori, studenti, ospiti di residenti e visite mediche: voucher gratuito.',
    detailEn: 'Veneto residents, commuters, students, guests of residents and medical visits: free voucher.',
    badgeIt: 'Voucher gratuito',
    badgeEn: 'Free voucher',
    tone: 'cyan',
  },
  {
    id: 'minor-islands',
    titleIt: 'Solo isole minori (Lido, Murano, Burano)',
    titleEn: 'Minor islands only (Lido, Murano, Burano)',
    detailIt: 'Il ticket vale solo per la Città Antica: Lido, Murano, Burano, Pellestrina e Torcello sono escluse.',
    detailEn: 'The fee covers Old City Venice only: Lido, Murano, Burano, Pellestrina and Torcello are excluded.',
    badgeIt: 'Escluse',
    badgeEn: 'Excluded',
    tone: 'emerald',
  },
];

export function AccessFeeCalendarView() {
  const { language } = useTranslation();
  const isEn = language === 'en';

  const todayIso = useMemo(() => todayIsoRome(), []);
  const tomorrowIso = useMemo(() => addDaysIso(todayIso, 1), [todayIso]);

  const [selectedIso, setSelectedIso] = useState<string>(todayIso);
  const status = useMemo(() => checkAccessFeeDate(selectedIso), [selectedIso]);
  const tariff = useMemo(
    () => (status.active ? estimateAccessFeeTariff(selectedIso, todayIso) : null),
    [status.active, selectedIso, todayIso],
  );
  const faqs = useMemo(() => getAccessFeeFaqs(isEn ? 'en' : 'it'), [isEn]);

  const weekdays = isEn ? WEEKDAYS_EN : WEEKDAYS_IT;

  const quickDates: { label: string; iso: string }[] = [
    { label: isEn ? 'Today' : 'Oggi', iso: todayIso },
    { label: isEn ? 'Tomorrow' : 'Domani', iso: tomorrowIso },
    { label: isEn ? 'Easter' : 'Pasqua', iso: '2027-03-28' },
    { label: '25 Apr', iso: '2027-04-25' },
    { label: '2 Giu', iso: '2027-06-02' },
    { label: '15 Ago', iso: '2027-08-15' },
  ];

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col">
      <SiteHeader
        page="accessFee"
        subtitle={isEn ? 'Venice Access Fee · 2027 Calendar' : 'Contributo di Accesso · Calendario 2027'}
      />

      {/* Hero compatto blu VOD */}
      <section className="w-full bg-gradient-to-r from-[#06182c] via-[#0a2a4a] to-[#0c3b5e] text-white border-b border-cyan-400/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <Link
              href="/domandime"
              className="inline-flex items-center gap-1.5 text-[11px] font-mono text-cyan-300 hover:text-white transition-colors w-max"
            >
              <ArrowLeft className="w-3 h-3" aria-hidden />
              <span>{isEn ? 'Back to Domandime' : 'Torna a Domandime'}</span>
            </Link>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {isEn
                ? `Venice Access Fee · ${ACCESS_FEE_YEAR} Calendar`
                : `Contributo di Accesso a Venezia · Calendario ${ACCESS_FEE_YEAR}`}
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-mono font-bold text-white">
              <Clock className="w-3.5 h-3.5 text-cyan-300" aria-hidden />
              <span>{ACCESS_FEE_HOURS}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-400/15 border border-cyan-300/35 text-xs font-mono font-bold text-cyan-200">
              <Calendar className="w-3.5 h-3.5" aria-hidden />
              <span>
                {ACCESS_FEE_2027_TOTAL_DAYS} {isEn ? 'days' : 'giornate'}
              </span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400/15 border border-amber-300/35 text-xs font-mono font-bold text-amber-200">
              <Ticket className="w-3.5 h-3.5" aria-hidden />
              <span>
                {ACCESS_FEE_PRICE_EARLY_EUR} € / {ACCESS_FEE_PRICE_LATE_EUR} €
              </span>
            </span>

            <a
              href={ACCESS_FEE_PAY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-[#06182c] text-xs font-bold uppercase tracking-wide shadow-sm transition-colors"
            >
              <Ticket className="w-3.5 h-3.5" aria-hidden />
              <span>{isEn ? 'Pay access fee' : 'Paga il contributo'}</span>
              <ExternalLink className="w-3 h-3" aria-hidden />
            </a>

            <a
              href={ACCESS_FEE_OFFICIAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/25 text-xs font-mono font-semibold transition-colors"
            >
              <span>cda.ve.it</span>
              <ExternalLink className="w-3 h-3 text-cyan-300" aria-hidden />
            </a>
          </div>
        </div>
      </section>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 flex flex-col gap-5">
        {/* Verificatore istantaneo compatto */}
        <section className="p-4 rounded-2xl bg-[var(--rule)]/18 border border-[var(--rule)] flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-wider text-cyan-400">
              <Sparkles className="w-3.5 h-3.5" aria-hidden />
              <span>{isEn ? 'Check date' : 'Verifica data'}</span>
            </span>

            <label htmlFor="cda-date-picker" className="sr-only">
              {isEn ? 'Pick a date' : 'Scegli una data'}
            </label>
            <input
              id="cda-date-picker"
              type="date"
              value={selectedIso}
              min="2027-01-01"
              max="2027-12-31"
              onChange={(e) => {
                if (e.target.value) setSelectedIso(e.target.value);
              }}
              className="px-3 py-1.5 rounded-lg bg-[var(--ground)] border border-[var(--rule)] focus:border-cyan-400/70 focus:outline-none text-xs font-mono text-[var(--ink)] cursor-pointer"
            />

            <div className="flex items-center gap-1 flex-wrap">
              {quickDates.map((q) => {
                const isSel = selectedIso === q.iso;
                return (
                  <button
                    key={q.iso + q.label}
                    type="button"
                    onClick={() => setSelectedIso(q.iso)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/45 font-semibold'
                        : 'bg-[var(--ground)] text-[var(--ink-2)] hover:text-cyan-400 border-[var(--rule)]'
                    }`}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Esito semaforo compatto */}
          <div
            className={`px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 lg:min-w-[390px] ${
              status.active
                ? 'bg-cyan-500/12 border-cyan-500/40'
                : 'bg-emerald-500/12 border-emerald-500/35'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {status.active ? (
                <Ticket className="w-4 h-4 text-cyan-400 shrink-0" aria-hidden />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden />
              )}
              <div className="flex flex-col min-w-0">
                <strong
                  className={`text-xs sm:text-sm font-bold leading-tight ${
                    status.active ? 'text-cyan-300' : 'text-emerald-400'
                  }`}
                >
                  {status.active
                    ? isEn
                      ? `Access Fee active (${ACCESS_FEE_HOURS})`
                      : `Contributo attivo (${ACCESS_FEE_HOURS})`
                    : isEn
                    ? 'Free entry — no fee'
                    : 'Ingresso libero — nessun ticket'}
                </strong>
                <span className="text-[11px] font-mono text-[var(--ink-2)] capitalize truncate">
                  {formatReadableDate(selectedIso, isEn)}
                  {status.isHoliday ? ` · ${isEn ? status.holidayEn : status.holidayIt}` : ''}
                  {tariff
                    ? ` · ${tariff.priceEur} € (${
                        tariff.tier === 'early'
                          ? isEn
                            ? 'advance'
                            : 'anticipato'
                          : 'last minute'
                      })`
                    : ''}
                </span>
              </div>
            </div>

            {status.active && (
              <a
                href={ACCESS_FEE_PAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-mono font-semibold shrink-0 transition-colors"
              >
                <span>{isEn ? 'Pay now' : 'Paga ora'}</span>
                <ExternalLink className="w-3 h-3" aria-hidden />
              </a>
            )}
          </div>
        </section>

        {/* Tariffe e costi compatti */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-semibold">
                {isEn ? 'Advance booking' : 'Prenotazione anticipata'}
              </span>
              <span className="text-[11px] text-[var(--ink-2)] leading-snug">
                {isEn
                  ? `At least ${ACCESS_FEE_EARLY_ADVANCE_DAYS} days before`
                  : `Almeno ${ACCESS_FEE_EARLY_ADVANCE_DAYS} giorni prima`}
              </span>
            </div>
            <span className="text-lg sm:text-xl font-bold font-mono text-cyan-400 tabular-nums shrink-0">
              {ACCESS_FEE_PRICE_EARLY_EUR} €
            </span>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-semibold">
                Last minute
              </span>
              <span className="text-[11px] text-[var(--ink-2)] leading-snug">
                {isEn ? 'Within 3 days or same day' : 'Nei 3 giorni prima o in giornata'}
              </span>
            </div>
            <span className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums shrink-0">
              {ACCESS_FEE_PRICE_LATE_EUR} €
            </span>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-semibold">
                {isEn ? `Under ${ACCESS_FEE_MIN_AGE}` : `Minori di ${ACCESS_FEE_MIN_AGE} anni`}
              </span>
              <span className="text-[11px] text-[var(--ink-2)] leading-snug">
                {isEn ? 'Exempt by age' : 'Esenti per età'}
              </span>
            </div>
            <span className="text-lg sm:text-xl font-bold font-mono text-emerald-400 tabular-nums shrink-0">
              0 €
            </span>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex items-center justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="text-[10px] font-mono uppercase tracking-wider text-rose-400 font-semibold">
                {isEn ? 'Fine without QR' : 'Sanzione senza QR'}
              </span>
              <span className="text-[11px] text-[var(--ink-2)] leading-snug">
                {isEn
                  ? `+ €${ACCESS_FEE_PRICE_LATE_EUR} access fee`
                  : `+ ${ACCESS_FEE_PRICE_LATE_EUR} € di contributo`}
              </span>
            </div>
            <span className="text-base sm:text-lg font-bold font-mono text-rose-400 tabular-nums shrink-0">
              {ACCESS_FEE_FINE_MIN_EUR}–{ACCESS_FEE_FINE_MAX_EUR} €
            </span>
          </div>
        </section>

        {/* Calendario compatto 6 mesi (Marzo – Agosto 2027) */}
        <section className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h2 className="text-sm sm:text-base font-bold text-[var(--ink)]">
              {isEn ? '2027 Calendar (March – August)' : 'Calendario 2027 (Marzo – Agosto)'}
            </h2>

            <div className="flex items-center gap-3.5 flex-wrap text-[11px] font-mono text-[var(--ink-2)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-cyan-600 inline-block" aria-hidden />
                <span>{isEn ? 'Active day' : 'Applicazione'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-cyan-600 ring-2 ring-amber-400 ring-offset-1 ring-offset-[var(--ground)] inline-block" aria-hidden />
                <span>{isEn ? 'Holiday' : 'Festività'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded bg-[var(--rule)]/50 border border-[var(--rule)] inline-block" aria-hidden />
                <span>{isEn ? 'Free' : 'Libero'}</span>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {ACCESS_FEE_2027_MONTHS.map((m) => {
              const cells = buildMonthGrid(ACCESS_FEE_YEAR, m.month);
              const activeSet = new Set(m.days);
              return (
                <div
                  key={m.month}
                  className="p-3.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--rule)]/50">
                    <h3 className="text-sm font-bold text-[var(--ink)]">
                      {isEn ? m.nameEn : m.nameIt}
                    </h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold bg-cyan-500/12 text-cyan-400 border border-cyan-500/30 tabular-nums">
                      {m.days.length} {isEn ? 'days' : 'giornate'}
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-1 text-center">
                    {weekdays.map((w, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] font-mono font-semibold text-[var(--ink-3)] py-0.5"
                      >
                        {w}
                      </span>
                    ))}

                    {cells.map((day, idx) => {
                      if (day === null) return <span key={`empty-${idx}`} />;
                      const iso = toIsoDate(ACCESS_FEE_YEAR, m.month, day);
                      const isActive = activeSet.has(day);
                      const holiday = m.holidays[day];
                      const isSelected = selectedIso === iso;
                      const isToday = todayIso === iso;

                      return (
                        <button
                          key={iso}
                          type="button"
                          onClick={() => setSelectedIso(iso)}
                          title={
                            holiday
                              ? `${day} ${isEn ? m.nameEn : m.nameIt} · ${isEn ? holiday.en : holiday.it}`
                              : `${day} ${isEn ? m.nameEn : m.nameIt}`
                          }
                          className={`relative h-7 sm:h-8 rounded-md text-[11px] font-mono transition-all cursor-pointer flex items-center justify-center ${
                            isActive
                              ? 'bg-cyan-600 hover:bg-cyan-500 text-white font-bold'
                              : 'text-[var(--ink-2)] hover:bg-[var(--rule)]/50'
                          } ${
                            holiday
                              ? 'ring-2 ring-amber-400 ring-offset-1 ring-offset-[var(--ground)]'
                              : ''
                          } ${
                            isSelected && !holiday
                              ? 'ring-2 ring-white/90 ring-offset-1 ring-offset-[var(--ground)]'
                              : ''
                          }`}
                        >
                          <span>{day}</span>
                          {isToday && (
                            <span
                              className="absolute bottom-0.5 w-1 h-1 rounded-full bg-amber-300"
                              aria-hidden
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Esenzioni + Evoluzione 2024-2027 in una riga compatta */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 flex flex-col gap-2.5">
            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
              <ShieldCheck className="w-4 h-4 text-cyan-400" aria-hidden />
              <span>{isEn ? 'Main exemptions' : 'Principali esenzioni'}</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EXEMPTION_PROFILES.map((p) => (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl bg-[var(--ground)] border border-[var(--rule)] flex flex-col gap-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-xs font-bold text-[var(--ink)] leading-snug">
                      {isEn ? p.titleEn : p.titleIt}
                    </h3>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-mono shrink-0 border ${
                        p.tone === 'emerald'
                          ? 'bg-emerald-500/12 text-emerald-400 border-emerald-500/30'
                          : 'bg-cyan-500/12 text-cyan-400 border-cyan-500/30'
                      }`}
                    >
                      {isEn ? p.badgeEn : p.badgeIt}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--ink-2)] leading-relaxed">
                    {isEn ? p.detailEn : p.detailIt}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-4 p-4 rounded-xl bg-[var(--rule)]/18 border border-[var(--rule)] flex flex-col justify-between gap-3">
            <h2 className="text-sm font-bold text-[var(--ink)]">
              {isEn ? '2024 – 2027 days trend' : 'Evoluzione giornate 2024 – 2027'}
            </h2>

            <div className="flex flex-col gap-2">
              {ACCESS_FEE_HISTORY_DAYS.map((row) => {
                const pct = Math.round((row.days / ACCESS_FEE_2027_TOTAL_DAYS) * 100);
                const isCurrent = row.year === ACCESS_FEE_YEAR;
                return (
                  <div key={row.year} className="flex items-center gap-2.5 text-xs font-mono">
                    <span className={`w-10 shrink-0 ${isCurrent ? 'font-bold text-cyan-400' : 'text-[var(--ink-2)]'}`}>
                      {row.year}
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-[var(--rule)]/50 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${isCurrent ? 'bg-cyan-500' : 'bg-cyan-500/45'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className={`w-16 text-right tabular-nums shrink-0 ${isCurrent ? 'font-bold text-[var(--ink)]' : 'text-[var(--ink-2)]'}`}>
                      {row.days} {isEn ? 'd' : 'gg'}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="text-[11px] text-[var(--ink-3)] leading-snug flex items-start gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-cyan-400" aria-hidden />
              <span>
                {isEn
                  ? 'Calendar from cda.ve.it. Official City of Venice portal prevails for tariffs and rules.'
                  : 'Calendario da cda.ve.it. Per tariffe e regole fanno sempre fede i canali ufficiali del Comune.'}
              </span>
            </p>
          </div>
        </section>

        {/* FAQ compatte (allineate al JSON-LD FAQPage) */}
        <section className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-[var(--ink)]">
            {isEn ? 'Frequently asked questions' : 'Domande frequenti sul Contributo di Accesso'}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {faqs.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl bg-[var(--ground)] border border-[var(--rule)] px-3.5 py-2.5"
              >
                <summary className="flex items-center justify-between gap-2 text-xs font-semibold text-[var(--ink)] cursor-pointer list-none">
                  <span>{item.q}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--ink-3)] group-open:rotate-180 transition-transform shrink-0" aria-hidden />
                </summary>
                <p className="mt-2 text-xs text-[var(--ink-2)] leading-relaxed">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
