/**
 * Calendario ufficiale 2027 del Contributo di Accesso a Venezia (cda.ve.it).
 * 72 giornate di applicazione da marzo ad agosto 2027, fascia oraria 08:30 – 16:30.
 */

export const ACCESS_FEE_YEAR = 2027;
export const ACCESS_FEE_HOURS = '08:30 – 16:30';
export const ACCESS_FEE_OFFICIAL_URL = 'https://cda.ve.it/it/';
export const ACCESS_FEE_PAY_URL = 'https://cda.veneziaunica.it/scegli-la-data';

/** Tariffe di riferimento del Contributo di Accesso (regolamento Comune di Venezia). */
export const ACCESS_FEE_PRICE_EARLY_EUR = 5;
export const ACCESS_FEE_PRICE_LATE_EUR = 10;
export const ACCESS_FEE_EARLY_ADVANCE_DAYS = 4;
export const ACCESS_FEE_MIN_AGE = 14;
export const ACCESS_FEE_FINE_MIN_EUR = 50;
export const ACCESS_FEE_FINE_MAX_EUR = 300;

export interface AccessFeeMonthConfig {
  month: number; // 1..12
  nameIt: string;
  nameEn: string;
  days: number[];
  holidays: Record<number, { it: string; en: string }>;
}

export const ACCESS_FEE_2027_MONTHS: AccessFeeMonthConfig[] = [
  {
    month: 3,
    nameIt: 'Marzo',
    nameEn: 'March',
    days: [26, 27, 28, 29],
    holidays: {
      28: { it: 'Pasqua', en: 'Easter Sunday' },
      29: { it: 'Lunedì dell\'Angelo (Pasquetta)', en: 'Easter Monday' },
    },
  },
  {
    month: 4,
    nameIt: 'Aprile',
    nameEn: 'April',
    days: [2, 3, 4, 9, 10, 11, 16, 17, 18, 23, 24, 25, 26, 27, 28, 29, 30],
    holidays: {
      25: { it: 'Festa della Liberazione', en: 'Liberation Day' },
    },
  },
  {
    month: 5,
    nameIt: 'Maggio',
    nameEn: 'May',
    days: [1, 2, 7, 8, 9, 14, 15, 16, 21, 22, 23, 28, 29, 30, 31],
    holidays: {
      1: { it: 'Festa dei Lavoratori', en: 'Labour Day' },
    },
  },
  {
    month: 6,
    nameIt: 'Giugno',
    nameEn: 'June',
    days: [1, 2, 3, 4, 5, 6, 11, 12, 13, 18, 19, 20, 25, 26, 27],
    holidays: {
      2: { it: 'Festa della Repubblica', en: 'Republic Day' },
    },
  },
  {
    month: 7,
    nameIt: 'Luglio',
    nameEn: 'July',
    days: [2, 3, 4, 9, 10, 11, 16, 17, 18, 23, 24, 25, 30, 31],
    holidays: {},
  },
  {
    month: 8,
    nameIt: 'Agosto',
    nameEn: 'August',
    days: [1, 6, 7, 8, 13, 14, 15],
    holidays: {
      15: { it: 'Ferragosto (Assunzione)', en: 'Ferragosto (Assumption Day)' },
    },
  },
];

export const ACCESS_FEE_HISTORY_DAYS: { year: number; days: number }[] = [
  { year: 2024, days: 29 },
  { year: 2025, days: 54 },
  { year: 2026, days: 54 },
  { year: 2027, days: 72 },
];

const ACTIVE_MAP = new Map<string, { holidayIt?: string; holidayEn?: string }>();
for (const m of ACCESS_FEE_2027_MONTHS) {
  const mm = String(m.month).padStart(2, '0');
  for (const d of m.days) {
    const dd = String(d).padStart(2, '0');
    const hol = m.holidays[d];
    ACTIVE_MAP.set(`${ACCESS_FEE_YEAR}-${mm}-${dd}`, {
      holidayIt: hol?.it,
      holidayEn: hol?.en,
    });
  }
}

export const ACCESS_FEE_2027_TOTAL_DAYS = ACTIVE_MAP.size;

export interface AccessFeeDayStatus {
  isoDate: string;
  active: boolean;
  isHoliday: boolean;
  holidayIt?: string;
  holidayEn?: string;
  hours: string | null;
}

/** Verifica se una data YYYY-MM-DD rientra tra le giornate di applicazione del Contributo di Accesso 2027. */
export function checkAccessFeeDate(isoDate: string): AccessFeeDayStatus {
  const hit = ACTIVE_MAP.get(isoDate);
  if (!hit) {
    return {
      isoDate,
      active: false,
      isHoliday: false,
      hours: null,
    };
  }
  return {
    isoDate,
    active: true,
    isHoliday: Boolean(hit.holidayIt),
    holidayIt: hit.holidayIt,
    holidayEn: hit.holidayEn,
    hours: ACCESS_FEE_HOURS,
  };
}

/** Costruisce le celle (con offset lunedi = 0) per un mese del calendario. */
export function buildMonthGrid(year: number, month: number): (number | null)[] {
  const firstDayUtc = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(); // 0=Sun..6=Sat
  const mondayOffset = (firstDayUtc + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (number | null)[] = Array(mondayOffset).fill(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);
  return cells;
}

export function toIsoDate(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export interface AccessFeeTariffEstimate {
  priceEur: number;
  tier: 'early' | 'late';
  daysUntilVisit: number;
}

/** Stima la tariffa applicabile (5 € almeno 4 giorni prima, 10 € nei 3 giorni precedenti o il giorno stesso). */
export function estimateAccessFeeTariff(
  visitIso: string,
  todayIso: string,
): AccessFeeTariffEstimate | null {
  const [vy, vm, vd] = visitIso.split('-').map(Number);
  const [ty, tm, td] = todayIso.split('-').map(Number);
  if (!vy || !vm || !vd || !ty || !tm || !td) return null;
  const visitUtc = Date.UTC(vy, vm - 1, vd);
  const todayUtc = Date.UTC(ty, tm - 1, td);
  const daysUntilVisit = Math.round((visitUtc - todayUtc) / 86_400_000);
  if (daysUntilVisit < 0) return null;
  const isEarly = daysUntilVisit >= ACCESS_FEE_EARLY_ADVANCE_DAYS;
  return {
    priceEur: isEarly ? ACCESS_FEE_PRICE_EARLY_EUR : ACCESS_FEE_PRICE_LATE_EUR,
    tier: isEarly ? 'early' : 'late',
    daysUntilVisit,
  };
}

export interface AccessFeeFaqItem {
  q: string;
  a: string;
}

export function getAccessFeeFaqs(lang: 'it' | 'en'): AccessFeeFaqItem[] {
  if (lang === 'en') {
    return [
      {
        q: 'When does the Venice Access Fee apply in 2027?',
        a: `In ${ACCESS_FEE_YEAR} the Venice Access Fee applies on ${ACCESS_FEE_2027_TOTAL_DAYS} days from March 26 to August 15, between ${ACCESS_FEE_HOURS} (4 days in March, 17 in April, 15 in May, 15 in June, 14 in July and 7 in August).`,
      },
      {
        q: 'How much does the Venice Access Fee cost?',
        a: `The standard advance tariff is €${ACCESS_FEE_PRICE_EARLY_EUR} per person when booked at least ${ACCESS_FEE_EARLY_ADVANCE_DAYS} days before the visit, and €${ACCESS_FEE_PRICE_LATE_EUR} for last-minute bookings (within 3 days or on the same day). Children under ${ACCESS_FEE_MIN_AGE} enter free; fines for entering without a valid QR code range from €${ACCESS_FEE_FINE_MIN_EUR} to €${ACCESS_FEE_FINE_MAX_EUR} plus the €${ACCESS_FEE_PRICE_LATE_EUR} fee.`,
      },
      {
        q: 'What are the enforcement hours for the Venice Access Fee?',
        a: `The Access Fee applies from ${ACCESS_FEE_HOURS} on active days. Outside those hours and on non-active days entry to Venice Old City is free without registration.`,
      },
      {
        q: 'Who is exempt from paying the Venice Access Fee?',
        a: 'Residents and people born in the City of Venice do not need a voucher. Overnight guests, Veneto residents, commuters, students, guests of residents and medical visitors are exempt by registering a free voucher on cda.ve.it. Visits limited to minor islands (Lido, Murano, Burano, Pellestrina) are excluded.',
      },
      {
        q: 'Where do I pay or register an exemption for the Venice Access Fee?',
        a: 'Payments and free exemption vouchers are handled exclusively on the official City of Venice portal at cda.ve.it. Domandime / VOD provides an independent interactive calendar and quick date checker.',
      },
    ];
  }
  return [
    {
      q: 'In quali giorni si paga il Contributo di Accesso a Venezia nel 2027?',
      a: `Nel ${ACCESS_FEE_YEAR} il Contributo di Accesso si applica in ${ACCESS_FEE_2027_TOTAL_DAYS} giornate dal 26 marzo al 15 agosto, dalle ${ACCESS_FEE_HOURS} (4 giornate a marzo, 17 ad aprile, 15 a maggio, 15 a giugno, 14 a luglio e 7 ad agosto).`,
    },
    {
      q: 'Quanto costa il Contributo di Accesso a Venezia?',
      a: `La tariffa ridotta è di ${ACCESS_FEE_PRICE_EARLY_EUR} € a persona se si paga con almeno ${ACCESS_FEE_EARLY_ADVANCE_DAYS} giorni di anticipo (entro il quart'ultimo giorno prima della visita), mentre sale a ${ACCESS_FEE_PRICE_LATE_EUR} € per i pagamenti last minute nei 3 giorni precedenti o il giorno stesso. I minori di ${ACCESS_FEE_MIN_AGE} anni non pagano; la sanzione per mancato pagamento va da ${ACCESS_FEE_FINE_MIN_EUR} € a ${ACCESS_FEE_FINE_MAX_EUR} € più ${ACCESS_FEE_PRICE_LATE_EUR} € di contributo.`,
    },
    {
      q: 'Qual è la fascia oraria di applicazione del Contributo di Accesso?',
      a: `Il contributo è attivo dalle ${ACCESS_FEE_HOURS} nelle sole giornate indicate in calendario. Prima delle 08:30, dopo le 16:30 e in tutte le altre giornate l'ingresso è libero senza pagamento né esenzione.`,
    },
    {
      q: 'Chi è esente dal pagamento del Contributo di Accesso?',
      a: 'Residenti e nati nel Comune di Venezia sono esenti senza dover richiedere alcun voucher. Chi pernotta a Venezia, i residenti in Veneto, lavoratori, studenti, ospiti di residenti e chi accede per cure mediche sono esenti registrando il voucher gratuito su cda.ve.it. Le isole minori (Lido, Murano, Burano, Pellestrina) sono escluse.',
    },
    {
      q: 'Dove si paga il ticket o si richiede il voucher di esenzione?',
      a: 'Il pagamento e la registrazione delle esenzioni avvengono esclusivamente sul portale ufficiale del Comune di Venezia (cda.ve.it). Questa pagina VOD offre un calendario interattivo e una verifica rapida delle date.',
    },
  ];
}
