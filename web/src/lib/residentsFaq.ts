import {
  ANPR_FALLBACK_PAYLOAD,
  formatIsoDateShort,
  formatYearMonth,
  type AnprResidentsPayload,
} from './anprResidents';
import { RESIDENTS_HISTORY } from './residentsHistory';

export interface ResidentsFaqItem {
  question: string;
  answer: string;
}

const D = RESIDENTS_HISTORY;

function fmt(n: number, locale: 'it-IT' | 'en-GB'): string {
  return n.toLocaleString(locale);
}

/**
 * Domande frequenti generate dalla stima giornaliera VOD (ANPR + bilanci mensili) e dai dati
 * ufficiali dell'Anagrafe del Comune di Venezia: usate sia per il blocco HTML visibile sia per
 * il JSON-LD schema.org FAQPage (coerenza 100%).
 */
export function getResidentsFaq(
  lang: 'it' | 'en',
  anpr: AnprResidentsPayload = ANPR_FALLBACK_PAYLOAD,
): ResidentsFaqItem[] {
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  const yr = D.referenceYear;
  const est = anpr.estimate;
  const estYear = Number(anpr.date.slice(0, 4)) || yr;
  const estDate = formatIsoDateShort(anpr.date, locale);
  const estCount = fmt(est.estimatedResidents, locale);
  const estMargin = fmt(est.uncertaintyMargin, locale);
  const estLow = fmt(est.rangeLow, locale);
  const estHigh = fmt(est.rangeHigh, locale);
  const anchorLabel = formatYearMonth(est.anchorYear, est.anchorMonth, locale);
  const anchorCs = fmt(est.anchorHistoricCentre, locale);
  const anprTotal = fmt(anpr.venice.residents, locale);
  const backtestErr = fmt(est.backtestMedianAbsError, locale);

  const cs = fmt(D.latest.historicCentre, locale);
  const deltaAbs = fmt(Math.abs(D.latest.deltaHistoricCentre), locale);
  const deltaPct = Math.abs(D.latest.deltaHistoricCentrePct).toLocaleString(locale, { maximumFractionDigits: 2 });
  const peak = fmt(D.peak.historicCentre, locale);
  const peakPct = Math.abs(
    ((est.estimatedResidents - D.peak.historicCentre) / D.peak.historicCentre) * 100,
  ).toLocaleString(locale, { maximumFractionDigits: 1 });
  const estuary = fmt(D.latest.estuary, locale);
  const mainland = fmt(D.latest.mainland, locale);
  const total = fmt(D.latest.municipality, locale);
  const share = D.latest.historicCentreSharePct.toLocaleString(locale, { maximumFractionDigits: 1 });

  const byId = (arr: typeof D.sestieri, id: string) => fmt(arr.find((x) => x.id === id)?.latest ?? 0, locale);

  if (lang === 'en') {
    return [
      {
        question: `How many residents live in Venice Historic Centre today (${estYear})?`,
        answer: `According to the VOD daily estimate updated on ${estDate}, Venice Historic Centre has roughly ~${estCount} residents (±${estMargin}, range ${estLow}–${estHigh}). The estimate is anchored to the latest official City of Venice monthly balance (${anchorLabel}: ${anchorCs} residents) and updated with the daily ANPR total for the Municipality of Venice (${anprTotal} residents). The latest consolidated official year-end figure as of 31 December ${yr} is ${cs} residents (${deltaAbs} fewer than in ${yr - 1}, −${deltaPct}%).`,
      },
      {
        question: 'How is the VOD daily estimate of Venice residents calculated?',
        answer: `VOD anchors the model to the latest official monthly Civil Registry balance published by the City of Venice (${anchorLabel}: ${anchorCs} in the Historic Centre), adjusts the daily ANPR municipal total for the statistical offset measured in the same month between ANPR and the Municipality, and projects the Historic Centre share over the elapsed days using the post-2001 structural trend. In backtesting the median error is ~${backtestErr} residents; it is a statistical estimate and does not replace official Civil Registry records.`,
      },
      {
        question: 'When did Venice reach its historical population peak?',
        answer: `Venice Historic Centre peaked in ${D.peak.year} with ${peak} residents. Compared to ${D.peak.year}, today's estimated population (~${estCount}) is ${peakPct}% lower.`,
      },
      {
        question: 'Which is the most populated sestiere in Venice?',
        answer: `Cannaregio is the most populated sestiere with ${byId(D.sestieri, 'cannaregio')} residents in ${yr}, followed by Castello (${byId(D.sestieri, 'castello')}, plus ${byId(D.sestieri, 'sant-elena')} in Sant'Elena), Dorsoduro (${byId(D.sestieri, 'dorsoduro')}), Santa Croce (${byId(D.sestieri, 'santa-croce')}), San Polo (${byId(D.sestieri, 'san-polo')}), Giudecca (${byId(D.sestieri, 'giudecca')}) and San Marco (${byId(D.sestieri, 'san-marco')}).`,
      },
      {
        question: 'How many residents live on Murano, Burano, Lido and Pellestrina?',
        answer: `The Estuary (lagoon islands and barrier beaches) counts ${estuary} official residents in ${yr}: Lido (${byId(D.estuaryIslands, 'lido')}, including Malamocco and Alberoni), Murano (${byId(D.estuaryIslands, 'murano')}), Pellestrina (${byId(D.estuaryIslands, 'pellestrina')}), Burano (${byId(D.estuaryIslands, 'burano')}), Sant'Erasmo (${byId(D.estuaryIslands, 'sant-erasmo')}), Mazzorbo (${byId(D.estuaryIslands, 'mazzorbo')}), Vignole and Torcello.`,
      },
      {
        question: 'What is the total population of the Municipality of Venice including Mestre and Marghera?',
        answer: `According to daily ANPR data as of ${estDate}, the entire Municipality of Venice has ${anprTotal} residents. In the ${yr} consolidated official breakdown (${total} total), ${cs} live in the Historic Centre (${share}%), ${estuary} in the Estuary islands and ${mainland} on the Mainland (Mestre, Marghera, Favaro, Chirignago, Zelarino).`,
      },
      {
        question: 'Where do the resident figures on Venice Open Data come from?',
        answer: `Official historical series (1871–${yr}) and monthly balances (.ods files) come from the City of Venice Statistics and Research Office (Civil Registry). Daily municipal totals come from ANPR Open Data (Italian Ministry of the Interior, CC0 1.0) and power the VOD daily estimate for the Historic Centre.`,
      },
    ];
  }

  return [
    {
      question: `Quanti residenti ha Venezia centro storico oggi (${estYear})?`,
      answer: `Secondo la stima giornaliera VOD aggiornata al ${estDate}, Venezia Centro Storico conta circa ~${estCount} residenti (±${estMargin}, intervallo ${estLow}–${estHigh}). La stima è ancorata all'ultimo bilancio mensile ufficiale del Comune di Venezia (${anchorLabel}: ${anchorCs} abitanti) e aggiornata col totale giornaliero ANPR dell'intero Comune (${anprTotal} residenti). L'ultimo dato annuale consolidato al 31 dicembre ${yr} è di ${cs} abitanti (−${deltaAbs} rispetto al ${yr - 1}, −${deltaPct}%).`,
    },
    {
      question: 'Come viene calcolata la stima giornaliera VOD dei residenti di Venezia?',
      answer: `VOD parte dall'ultimo bilancio mensile ufficiale pubblicato dall'Anagrafe del Comune di Venezia (${anchorLabel}: ${anchorCs} residenti nel Centro Storico), riallinea il totale comunale giornaliero ANPR eliminando lo scarto statistico misurato nello stesso mese tra ANPR e Comune e proietta la quota del Centro Storico sui soli giorni trascorsi con il trend strutturale dal 2001. Nei backtest l'errore mediano è di ~${backtestErr} abitanti: è una stima statistica e non sostituisce il dato anagrafico ufficiale.`,
    },
    {
      question: `Quanti abitanti aveva Venezia nel ${D.peak.year}?`,
      answer: `Nel ${D.peak.year}, anno del picco storico del dopoguerra, il Centro Storico di Venezia contava ${peak} residenti. Rispetto ad allora la popolazione stimata oggi (~${estCount}) si è ridotta del ${peakPct}%.`,
    },
    {
      question: 'Qual è il sestiere più popoloso di Venezia?',
      answer: `Il sestiere più popoloso è Cannaregio con ${byId(D.sestieri, 'cannaregio')} residenti nel ${yr}, seguito da Castello (${byId(D.sestieri, 'castello')}, cui si aggiungono i ${byId(D.sestieri, 'sant-elena')} di Sant'Elena), Dorsoduro (${byId(D.sestieri, 'dorsoduro')}), Santa Croce (${byId(D.sestieri, 'santa-croce')}), San Polo (${byId(D.sestieri, 'san-polo')}), Giudecca (${byId(D.sestieri, 'giudecca')}) e San Marco (${byId(D.sestieri, 'san-marco')}).`,
    },
    {
      question: 'Quanti abitanti vivono a Murano, Burano, Lido e Pellestrina?',
      answer: `Le isole e i litorali dell'Estuario contano complessivamente ${estuary} residenti ufficiali al 31 dicembre ${yr}: Lido ${byId(D.estuaryIslands, 'lido')} (con Malamocco e Alberoni), Murano ${byId(D.estuaryIslands, 'murano')}, Pellestrina ${byId(D.estuaryIslands, 'pellestrina')} (con San Pietro in Volta e Santa Maria del Mare), Burano ${byId(D.estuaryIslands, 'burano')}, Sant'Erasmo ${byId(D.estuaryIslands, 'sant-erasmo')}, Mazzorbo ${byId(D.estuaryIslands, 'mazzorbo')}, Vignole e Torcello.`,
    },
    {
      question: 'Quanti abitanti ha il Comune di Venezia in totale (con Mestre e Marghera)?',
      answer: `Secondo i dati giornalieri ANPR al ${estDate}, l'intero Comune di Venezia conta ${anprTotal} residenti. Nel consolidato annuale ${yr} (${total} abitanti) la ripartizione ufficiale è di ${cs} residenti nel Centro Storico (${share}%), ${estuary} nell'Estuario (isole e litorali) e ${mainland} in Terraferma (Mestre, Marghera, Favaro Veneto, Chirignago, Zelarino).`,
    },
    {
      question: 'Qual è la fonte dei dati sui residenti di Venezia?',
      answer: `Le serie storiche ufficiali (1871–${yr}) e i bilanci mensili (.ods) provengono dal Servizio Statistica e Ricerca del Comune di Venezia (Anagrafe Comunale). Il totale comunale aggiornato ogni giorno proviene da ANPR Open Data (Ministero dell'Interno, licenza CC0 1.0) ed è la base della stima giornaliera VOD per il Centro Storico.`,
    },
  ];
}
