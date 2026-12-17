'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Accessibility,
  AlertTriangle,
  ArrowRight,
  Building2,
  Construction,
  Download,
  Footprints as WalkIcon,
  Fuel,
  HeartPulse,
  Landmark,
  Navigation,
  Search,
  ShieldCheck,
  Timer,
  Trash2,
  Waves,
  Zap,
} from 'lucide-react';
import { downloadBlob } from '@/lib/dataExport';
import { MunicipalProfile } from '@/components/metrics/MunicipalProfile';
import { PublicWorksMonitor } from '@/components/metrics/PublicWorksMonitor';
import { ResidentsCensus } from '@/components/metrics/ResidentsCensus';
import { ScheduleSpeedTable, ServiceNowTable } from '@/components/metrics/TransitNow';
import { FuelPrices } from '@/components/metrics/FuelPrices';
import { CalliCuriosities } from '@/components/metrics/CalliCuriosities';
import { TourismAirbnbMetrics } from '@/components/metrics/TourismAirbnbMetrics';
import { BdsrCinMetrics } from '@/components/metrics/BdsrCinMetrics';
import { RegisteredStaysMetrics } from '@/components/metrics/RegisteredStaysMetrics';
import { MobilityEmissionsMetrics } from '@/components/metrics/MobilityEmissionsMetrics';
import { AccessibilityAltimetricMetrics } from '@/components/metrics/AccessibilityAltimetricMetrics';
import { WasteManagementMetrics } from '@/components/metrics/WasteManagementMetrics';
import { MoseOperationsPanel } from '@/components/mose/MoseOperationsWidgets';
import {
  BASIS_STYLE,
  BasisBadge,
  GroupHeader,
  Highlight,
  MethodologySection,
  SectionHeader,
  Stat,
  getJson,
  sectionBtnCls,
} from '@/components/metrics/metricsUi';
import { AIRBNB_DATA, getAirbnbDetailedStats } from '@/lib/airbnb';
import { BDSR_DATA } from '@/lib/bdsrCin';
import { CENSUS, mostEmptiedSestiere } from '@/lib/census';
import type { PropulsionReport } from '@/lib/mobilityEmissions';
import { SiteFooter, SiteHeader } from '@/components/site/SiteChrome';
import { useTranslation } from '@/lib/i18n';
import {
  calculateBarrierFreeIndex,
  calculateEmergencyAccessibility,
  calculateTransitPunctuality,
} from '@/lib/spatialAnalytics';

const KPI_GROUPS = ['society', 'tourism', 'mobility', 'services', 'city'] as const;
type KpiGroup = (typeof KPI_GROUPS)[number];

const KPI_GROUP_KEYWORDS: Record<KpiGroup, string> = {
  society: 'comune municipality profilo profile cruscotto residenti residents censimento census famiglie households abitazioni homes sestiere',
  tourism: 'turismo tourism airbnb insideairbnb b&b bnb locazioni brevi short-term rentals alloggi prezzo medio mediano price mean median sestiere san marco cannaregio castello dorsoduro san polo santa croce mestre lido murano burano multi-host cin cir overtourism strutture registrate geoids imposta di soggiorno alberghi hotel posti letto beds',
  mobility: 'trasporti transport transit actv vaporetti waterbus bus servizio service ritardi delay velocita speed orario timetable puntualita punctuality emissions emissioni /api/emissions co2 flotta fleet mezzi treni busitalia flixbus veicoli elettrici carbonio ispra green sostenibilita',
  services: 'emergenza emergency dae defibrillatori farmacie pharmacies idroambulanze ambulance carburanti fuel benzina petrol gasolio diesel distributori stations prezzi prices altimetria altimetric marea tide ospedali hospital ss giovanni paolo isolamento anziani fragili',
  city: 'opere works bdap cantieri ponti bridges accessibilita accessibility calli calle fondamenta sotoporteghi curiosita curiosities rifiuti waste differenziata veritas forsu riciclo organico secco compost arpav /api/waste mose paratoie chiusure barriere laguna',
};

export default function IndicatorsPage() {
  const { t, language } = useTranslation();
  const m = (key: string, params?: Record<string, string | number>) => t(`ui.metricsPage.${key}`, params);
  const ind = (key: string, params?: Record<string, string | number>) => t(`ui.indicatorsPage.${key}`, params);
  const locale = language === 'it' ? 'it-IT' : 'en-GB';

  const [emissionsData, setEmissionsData] = useState<PropulsionReport | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [kpiGroup, setKpiGroup] = useState<KpiGroup | 'all'>('all');

  useEffect(() => {
    let cancelled = false;
    getJson('/api/emissions')
      .then((res) => {
        if (!cancelled && res?.success) setEmissionsData(res.data);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const accessibility = useMemo(() => calculateEmergencyAccessibility(), []);
  const transit = useMemo(() => calculateTransitPunctuality(), []);
  const barrierFree = useMemo(() => calculateBarrierFreeIndex(), []);
  const emptiest = mostEmptiedSestiere();

  const exportJsonData = () => {
    const report = {
      platform: 'Venice Open Data (VOD) – Civic Indicators',
      exportTimestampIso: new Date().toISOString(),
      notes: {
        basis: 'Ogni sezione riporta basis (calcolato / stima / illustrativo) e basisNote.',
        licenses: 'Ogni dato segue la licenza della fonte originale (vedi /sources).',
      },
      spatialAnalytics: {
        emergencyAccessibility: accessibility,
        residentsCensus2021: {
          city: CENSUS.city,
          historicCentre: CENSUS.historicCentre,
          sestieri: CENSUS.sestieri,
          source: CENSUS.source,
          license: CENSUS.license,
        },
        insideAirbnbTourism: {
          snapshotDate: AIRBNB_DATA.snapshotDate,
          totalListings: AIRBNB_DATA.totalListings,
          city: AIRBNB_DATA.city,
          historicCentre: AIRBNB_DATA.historicCentre,
          zones: AIRBNB_DATA.zones,
          detailedStats: getAirbnbDetailedStats(),
          source: AIRBNB_DATA.source,
          license: AIRBNB_DATA.license,
        },
        bdsrMinisteroTurismo: BDSR_DATA,
        transitPunctuality: transit,
        barrierFreeBridges: barrierFree,
      },
      mobilityEmissions24h: {
        endpoint: '/api/emissions',
        data: emissionsData,
      },
    };

    downloadBlob(
      new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' }),
      `vod-venice-indicators-${new Date().toISOString().slice(0, 10)}.json`,
    );
  };

  const query = searchQuery.toLowerCase().trim();
  const matches = (...texts: string[]) => !query || texts.some((tx) => tx.toLowerCase().includes(query));

  const showGroup = (g: KpiGroup) =>
    (kpiGroup === 'all' || kpiGroup === g) &&
    matches(KPI_GROUP_KEYWORDS[g], m(`group_${g}`), m(`groupDesc_${g}`));

  const showGroupHeader = kpiGroup === 'all';
  const anyVisible = KPI_GROUPS.some((g) => showGroup(g));

  return (
    <div className="min-h-screen bg-[var(--ground)] text-[var(--ink)] flex flex-col justify-between selection:bg-cyan-500/30">
      <SiteHeader
        page="indicators"
        subtitle={ind('brandSubtitle')}
        actions={
          <button
            type="button"
            onClick={exportJsonData}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono bg-cyan-500 hover:bg-cyan-600 text-white font-semibold transition-all cursor-pointer shadow-sm shadow-cyan-500/20"
            title={m('exportTitle')}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{m('export')}</span>
          </button>
        }
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 flex flex-col gap-6">
        {/* Intestazione */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[var(--rule)] pb-6">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-[10px] uppercase font-mono tracking-wider text-cyan-400 font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30">
                {ind('kicker')}
              </span>
              <span className="text-[10px] font-mono flex items-center gap-1">
                {(['calcolato', 'stima', 'illustrativo'] as const).map((b) => (
                  <span key={b} className={`px-1.5 rounded border ${BASIS_STYLE[b]}`}>{m(`basis_${b}`)}</span>
                ))}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[var(--ink)]">{ind('title')}</h1>
            <p className="text-xs sm:text-sm text-[var(--ink-2)] mt-1 max-w-3xl leading-relaxed">{ind('intro')}</p>
          </div>

          <Link
            href="/metrics"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-mono font-semibold bg-[var(--rule)]/50 hover:bg-[var(--rule)] text-[var(--ink)] border border-[var(--rule)] transition-colors shrink-0 self-start md:self-end"
          >
            <span>{ind('switchToMetrics')}</span>
            <ArrowRight className="w-3.5 h-3.5 text-cyan-400" />
          </Link>
        </div>

        {/* Highlight civici */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <Highlight
            icon={Building2}
            tone="emerald"
            label={m('hlEmptyHomes', { sestiere: emptiest.name })}
            value={`${(emptiest.pctDwellingsEmptyOrNonResident ?? 0).toLocaleString(locale)}%`}
            note={m('hlEmptyHomesNote', { centre: `${(CENSUS.historicCentre.pctDwellingsEmptyOrNonResident ?? 0).toLocaleString(locale)}%` })}
          />
          <Highlight
            icon={HeartPulse}
            tone="rose"
            label={m('hlDae')}
            value={`${accessibility.daeCoverage200mPercent}%`}
            note={m('hlDaeNote', { n: accessibility.totalDae })}
          />
          <Highlight
            icon={Zap}
            tone="emerald"
            label={m('hlEmissions')}
            value={emissionsData && emissionsData.total ? `${Math.round((emissionsData.totals.electric / emissionsData.total) * 100)}%` : '…'}
            note={m('hlEmissionsNote', { total: emissionsData ? emissionsData.total.toLocaleString(locale) : '–' })}
          />
          <Highlight icon={Timer} tone="cyan" label={m('hlTransit')} value={`${transit.onTimePercent}%`} note={m('illustrativeNoData')} illustrative />
          <Highlight icon={Accessibility} tone="purple" label={m('hlBridges')} value={`${barrierFree.accessibilityPercentage}%`} note={m('illustrativeNoData')} illustrative />
        </div>

        {/* Filtri per area civica + ricerca */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 p-2 rounded-2xl bg-[var(--rule)]/40 border border-[var(--rule)]">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar" role="group" aria-label={m('groupsLabel')} data-testid="metrics-groups">
            {(['all', ...KPI_GROUPS] as const).map((g) => (
              <button
                key={g}
                type="button"
                aria-pressed={kpiGroup === g}
                onClick={() => setKpiGroup(g)}
                className={sectionBtnCls(
                  kpiGroup === g,
                  g === 'tourism' ? 'bg-rose-500' : g === 'mobility' ? 'bg-emerald-600' : 'bg-cyan-500',
                )}
              >
                {m(`group_${g}`)}
              </button>
            ))}
          </div>

          <div className="relative min-w-[220px]">
            <Search className="w-4 h-4 text-[var(--ink-3)] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={m('searchPlaceholder')}
              aria-label={m('searchPlaceholder')}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl bg-[var(--ground)] border border-[var(--rule)] text-[var(--ink)] placeholder-[var(--ink-3)] focus:outline-none focus:border-cyan-500"
            />
          </div>
        </div>

        {/* SOCIETÀ */}
        {showGroup('society') && (
          <div className="flex flex-col gap-8" data-testid="metrics-group-society">
            {showGroupHeader && <GroupHeader title={m('group_society')} description={m('groupDesc_society')} />}
            <section className="flex flex-col gap-5">
              <SectionHeader icon={Landmark} iconCls="text-cyan-400" title={t('ui.municipalProfile.title')} aside={t('ui.municipalProfile.aside')} />
              <MunicipalProfile />
            </section>
            <section className="flex flex-col gap-5">
              <ResidentsCensus badge={<BasisBadge basis="calcolato" note={m('note_census')} t={t} />} />
            </section>
          </div>
        )}

        {/* TURISMO */}
        {showGroup('tourism') && (
          <div className="flex flex-col gap-8" data-testid="metrics-group-tourism">
            {showGroupHeader && <GroupHeader title={m('group_tourism')} description={m('groupDesc_tourism')} />}
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={Building2}
                iconCls="text-rose-400"
                title={t('ui.airbnbMetrics.sectionTitle')}
                aside={t('ui.airbnbMetrics.sectionAside', { date: AIRBNB_DATA.snapshotDate })}
              />
              <TourismAirbnbMetrics
                badge={<BasisBadge basis="calcolato" note={m('note_airbnb', { date: AIRBNB_DATA.snapshotDate })} t={t} />}
              />
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={ShieldCheck}
                iconCls="text-emerald-400"
                title={t('ui.bdsrMetrics.sectionTitle')}
                aside={t('ui.bdsrMetrics.sectionAside', { date: BDSR_DATA.metadata.snapshotDate })}
              />
              <BdsrCinMetrics
                badge={<BasisBadge basis="calcolato" note={t('ui.bdsrMetrics.basisNote', { date: BDSR_DATA.metadata.snapshotDate })} t={t} />}
              />
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={ShieldCheck}
                iconCls="text-rose-400"
                title={t('ui.registeredStays.sectionTitle')}
                aside={t('ui.registeredStays.sectionAside')}
              />
              <RegisteredStaysMetrics badge={<BasisBadge basis="calcolato" note={t('ui.registeredStays.basisNote')} t={t} />} />
            </section>
          </div>
        )}

        {/* MOBILITÀ */}
        {showGroup('mobility') && (
          <div className="flex flex-col gap-8" data-testid="metrics-group-mobility">
            {showGroupHeader && <GroupHeader title={m('group_mobility')} description={m('groupDesc_mobility')} />}
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={Zap}
                iconCls="text-emerald-400"
                title={t('ui.mobilityEmissions.sectionTitle')}
                aside={t('ui.mobilityEmissions.sectionAside')}
              />
              <MobilityEmissionsMetrics
                data={emissionsData}
                badge={<BasisBadge basis="calcolato" note={t('ui.mobilityEmissions.basisNote')} t={t} />}
              />
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader icon={Navigation} iconCls="text-emerald-400" title={t('ui.serviceNow.sectionTitle')} aside={t('ui.serviceNow.sectionAside')} />
              <ServiceNowTable />
              <SectionHeader icon={Timer} iconCls="text-red-400" title={t('ui.scheduleSpeed.sectionTitle')} aside={t('ui.scheduleSpeed.sectionAside')} />
              <ScheduleSpeedTable />
            </section>
            <section className="flex flex-col gap-5">
              <div className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Timer className="w-4 h-4 text-cyan-400" />
                    <h3 className="text-base font-bold text-[var(--ink)]">{m('transitTitle')}</h3>
                    <BasisBadge basis={transit.basis} note={m('note_transit')} t={t} />
                  </div>
                  <p className="text-xs text-[var(--ink-3)]">{m('note_transit')}</p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <Stat label={m('onTime')} value={`${transit.onTimePercent}%`} valueCls="text-emerald-400 text-xl" boxCls="bg-emerald-500/10 border-emerald-500/30" />
                  <Stat label={m('delayMinor')} value={`${transit.minorDelayPercent}%`} valueCls="text-amber-400 text-xl" boxCls="bg-amber-500/10 border-amber-500/30" />
                  <Stat label={m('delayMajor')} value={`${transit.majorDelayPercent}%`} valueCls="text-rose-400 text-xl" boxCls="bg-rose-500/10 border-rose-500/30" />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-mono text-[var(--ink-3)] uppercase font-semibold">{m('criticalLines')}</span>
                  {transit.criticalLines.map((l) => (
                    <div key={l.line} className="p-2.5 rounded-lg bg-[var(--ground)] border border-[var(--rule)] flex flex-col gap-0.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="text-[var(--ink)]">{l.line}</strong>
                        <span className="font-mono text-amber-400 font-bold">{m('avgDelay', { n: l.avgDelayMinutes })}</span>
                      </div>
                      <span className="text-[11px] text-[var(--ink-3)]">{l.bottleneckCause}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        )}

        {/* SERVIZI */}
        {showGroup('services') && (
          <div className="flex flex-col gap-8" data-testid="metrics-group-services">
            {showGroupHeader && <GroupHeader title={m('group_services')} description={m('groupDesc_services')} />}
            <section className="flex flex-col gap-5">
              <SectionHeader icon={Fuel} iconCls="text-emerald-400" title={t('ui.fuel.metricsTitle')} aside={t('ui.fuel.metricsAside')} />
              <FuelPrices />
            </section>
            <section className="flex flex-col gap-5">
              <div className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col gap-4">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[var(--ink)] flex items-center gap-2">
                      <HeartPulse className="w-4 h-4 text-rose-400" />
                      {m('emergencyTitle')}
                      <BasisBadge basis={accessibility.basis} note={m('note_emergency')} t={t} />
                    </h3>
                    <p className="text-xs text-[var(--ink-3)] mt-0.5">{m('note_emergency')}</p>
                  </div>
                  <span className="text-[11px] font-mono px-2.5 py-1 rounded bg-rose-500/20 text-rose-300 font-bold border border-rose-500/30">
                    {m('emergencyRadius')}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <Stat label={m('daeLabel')} value={m('daeValue', { n: accessibility.totalDae })} valueCls="text-rose-400" note={m('daeNote')} />
                  <Stat
                    label={m('daeCoverageLabel')}
                    value={`${accessibility.daeCoverage200mPercent}%`}
                    valueCls="text-emerald-400"
                    note={m('daeCoverageNote', { n: accessibility.referencePointsCount })}
                  />
                  <Stat
                    label={m('pharmLabel')}
                    value={m('pharmValue', { n: accessibility.totalPharmacies })}
                    valueCls="text-cyan-400"
                    note={m('within', { m: 350, pct: accessibility.pharmacyCoverage350mPercent })}
                  />
                  <Stat
                    label={m('docksLabel')}
                    value={m('docksValue', { n: accessibility.totalEmergencyDocks })}
                    valueCls="text-blue-400"
                    note={m('within', { m: 400, pct: accessibility.emergencyDockPerimeterCoveragePercent })}
                  />
                </div>

                <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col gap-2">
                  <span className="text-xs font-mono font-bold text-amber-400 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4" />
                    {m('farthestTitle')}
                  </span>
                  <p className="text-[11px] text-[var(--ink-2)] leading-relaxed">{m('farthestNote')}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
                    {accessibility.underservedAreas.map((area) => (
                      <div key={area.area} className="p-3 rounded-lg bg-[var(--ground)] border border-[var(--rule)] flex flex-col justify-between gap-1 text-xs">
                        <div className="flex items-center justify-between mb-1 gap-2">
                          <strong className="text-[var(--ink)] text-sm">{area.area}</strong>
                          <span className="text-[11px] font-mono text-rose-400 font-bold">{area.distanceToNearestDaeMeters} m</span>
                        </div>
                        <p className="text-[11px] text-[var(--ink-3)]">{m('farthestAction')}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={HeartPulse}
                iconCls="text-rose-400"
                title={t('ui.altimetricAccessibility.sectionTitle')}
                aside={t('ui.altimetricAccessibility.sectionAside')}
              />
              <AccessibilityAltimetricMetrics />
            </section>
          </div>
        )}

        {/* CITTÀ */}
        {showGroup('city') && (
          <div className="flex flex-col gap-8" data-testid="metrics-group-city">
            {showGroupHeader && <GroupHeader title={m('group_city')} description={m('groupDesc_city')} />}
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={Waves}
                iconCls="text-blue-400"
                title={t('ui.moseDashboard.title')}
                aside={t('ui.moseDashboard.brandSubtitle')}
              />
              <MoseOperationsPanel compact showDashboardLink />
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader icon={Construction} iconCls="text-orange-400" title={t('ui.bdap.metricsTitle')} aside={t('ui.bdap.metricsAside')} />
              <PublicWorksMonitor />
            </section>
            <section className="flex flex-col gap-5">
              <div className="p-5 rounded-2xl bg-[var(--rule)]/20 border border-[var(--rule)] flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Accessibility className="w-4 h-4 text-purple-400" />
                    <h3 className="text-base font-bold text-[var(--ink)]">{m('bridgesTitle')}</h3>
                    <BasisBadge basis={barrierFree.basis} note={m('note_bridges')} t={t} />
                  </div>
                  <p className="text-xs text-[var(--ink-3)]">{m('note_bridges')}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Stat
                    label={m('bridgesEquipped')}
                    value={`${barrierFree.accessibleBridgesCount} / ${barrierFree.totalHistoricBridges}`}
                    valueCls="text-emerald-400"
                    boxCls="bg-emerald-500/10 border-emerald-500/30"
                    note={m('exampleValuePct', { pct: barrierFree.accessibilityPercentage })}
                  />
                  <Stat
                    label={m('bridgesStepped')}
                    value={m('bridgesValue', { n: barrierFree.steppedBridgesCount })}
                    valueCls="text-rose-400"
                    boxCls="bg-rose-500/10 border-rose-500/30"
                    note={m('exampleValuePct', { pct: barrierFree.inaccessiblePercentage })}
                  />
                </div>
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-mono text-[var(--ink-3)] uppercase font-semibold">{m('bridgesRefsTitle')}</span>
                  <p className="text-[11px] text-[var(--ink-3)]">{m('bridgesRefsNote')}</p>
                  {barrierFree.officialReferences.map((r) => (
                    <a
                      key={r.url}
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2.5 rounded-lg bg-[var(--ground)] border border-[var(--rule)] text-xs text-cyan-400 hover:underline"
                    >
                      {m(`ref_${r.id}`)}
                    </a>
                  ))}
                </div>
              </div>
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader icon={WalkIcon} iconCls="text-amber-400" title={t('ui.calli.title')} aside={t('ui.calli.aside')} />
              <CalliCuriosities />
            </section>
            <section className="flex flex-col gap-5">
              <SectionHeader
                icon={Trash2}
                iconCls="text-emerald-400"
                title={t('ui.wasteMetrics.sectionTitle')}
                aside={t('ui.wasteMetrics.sectionAside')}
              />
              <WasteManagementMetrics
                badge={<BasisBadge basis="calcolato" note={t('ui.wasteMetrics.basisNote')} t={t} />}
              />
            </section>
          </div>
        )}

        {!anyVisible && <p className="text-xs font-mono text-[var(--ink-3)]">{m('noResults')}</p>}

        <MethodologySection m={m} />
      </main>

      <SiteFooter />
    </div>
  );
}
