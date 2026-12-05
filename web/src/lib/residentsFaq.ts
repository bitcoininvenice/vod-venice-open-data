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
 * Domande frequenti generate dai dati ufficiali dell'Anagrafe del Comune di Venezia:
 * usate sia per il blocco HTML visibile sia per il JSON-LD schema.org FAQPage (coerenza 100%).
 */
export function getResidentsFaq(lang: 'it' | 'en'): ResidentsFaqItem[] {
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  const yr = D.referenceYear;
  const cs = fmt(D.latest.historicCentre, locale);
  const deltaAbs = fmt(Math.abs(D.latest.deltaHistoricCentre), locale);
  const deltaPct = Math.abs(D.latest.deltaHistoricCentrePct).toLocaleString(locale, { maximumFractionDigits: 2 });
  const peak = fmt(D.peak.historicCentre, locale);
  const peakPct = Math.abs(D.peak.deltaFromPeakPct).toLocaleString(locale, { maximumFractionDigits: 1 });
  const est = fmt(D.latest.estuary, locale);
  const mainland = fmt(D.latest.mainland, locale);
  const total = fmt(D.latest.municipality, locale);
  const share = D.latest.historicCentreSharePct.toLocaleString(locale, { maximumFractionDigits: 1 });

  const byId = (arr: typeof D.sestieri, id: string) => fmt(arr.find((x) => x.id === id)?.latest ?? 0, locale);

  if (lang === 'en') {
    return [
      {
        question: `How many residents live in Venice Historic Centre in ${yr}?`,
        answer: `As of 31 December ${yr}, Venice Historic Centre has ${cs} official residents (${deltaAbs} fewer than in ${yr - 1}, a ${deltaPct}% decline in one year). The official City of Venice figure includes the six historic sestieri plus Giudecca, Sant'Elena, Sacca Fisola and minor islands of Quarters 1 and 2.`,
      },
      {
        question: 'When did Venice reach its historical population peak?',
        answer: `Venice Historic Centre peaked in ${D.peak.year} with ${peak} residents. Compared to ${D.peak.year}, the historic city has lost ${peakPct}% of its population.`,
      },
      {
        question: 'Which is the most populated sestiere in Venice?',
        answer: `Cannaregio is the most populated sestiere with ${byId(D.sestieri, 'cannaregio')} residents in ${yr}, followed by Castello (${byId(D.sestieri, 'castello')}, plus ${byId(D.sestieri, 'sant-elena')} in Sant'Elena), Dorsoduro (${byId(D.sestieri, 'dorsoduro')}), Santa Croce (${byId(D.sestieri, 'santa-croce')}), San Polo (${byId(D.sestieri, 'san-polo')}), Giudecca (${byId(D.sestieri, 'giudecca')}) and San Marco (${byId(D.sestieri, 'san-marco')}).`,
      },
      {
        question: 'How many residents live on Murano, Burano, Lido and Pellestrina?',
        answer: `The Estuary (lagoon islands and barrier beaches) counts ${est} residents in ${yr}: Lido (${byId(D.estuaryIslands, 'lido')}, including Malamocco and Alberoni), Murano (${byId(D.estuaryIslands, 'murano')}), Pellestrina (${byId(D.estuaryIslands, 'pellestrina')}), Burano (${byId(D.estuaryIslands, 'burano')}), Sant'Erasmo (${byId(D.estuaryIslands, 'sant-erasmo')}), Mazzorbo (${byId(D.estuaryIslands, 'mazzorbo')}), Vignole and Torcello.`,
      },
      {
        question: 'What is the total population of the Municipality of Venice including Mestre and Marghera?',
        answer: `In ${yr} the entire Municipality of Venice has ${total} residents: ${cs} in the Historic Centre (${share}%), ${est} in the Estuary islands and ${mainland} on the Mainland (Mestre, Marghera, Favaro, Chirignago, Zelarino).`,
      },
      {
        question: 'Where do the resident figures on Venice Open Data come from?',
        answer: `All figures are extracted directly from the official historical series (.ods files) published by the City of Venice Statistics and Research Office (Civil Registry, data as of 31 December ${yr}).`,
      },
    ];
  }

  return [
    {
      question: `Quanti residenti ha Venezia centro storico nel ${yr}?`,
      answer: `Al 31 dicembre ${yr} i residenti ufficiali di Venezia Centro Storico sono ${cs}, con un calo di ${deltaAbs} abitanti rispetto al ${yr - 1} (−${deltaPct}%). Il totale ufficiale del Comune comprende i Quartieri 1 e 2: i sei sestieri storici più Giudecca, Sant'Elena, Sacca Fisola e le isole minori.`,
    },
    {
      question: `Quanti abitanti aveva Venezia nel ${D.peak.year}?`,
      answer: `Nel ${D.peak.year}, anno del picco storico del dopoguerra, il Centro Storico di Venezia contava ${peak} residenti. Rispetto ad allora la popolazione si è ridotta del ${peakPct}%.`,
    },
    {
      question: 'Qual è il sestiere più popoloso di Venezia?',
      answer: `Il sestiere più popoloso è Cannaregio con ${byId(D.sestieri, 'cannaregio')} residenti nel ${yr}, seguito da Castello (${byId(D.sestieri, 'castello')}, cui si aggiungono i ${byId(D.sestieri, 'sant-elena')} di Sant'Elena), Dorsoduro (${byId(D.sestieri, 'dorsoduro')}), Santa Croce (${byId(D.sestieri, 'santa-croce')}), San Polo (${byId(D.sestieri, 'san-polo')}), Giudecca (${byId(D.sestieri, 'giudecca')}) e San Marco (${byId(D.sestieri, 'san-marco')}).`,
    },
    {
      question: 'Quanti abitanti vivono a Murano, Burano, Lido e Pellestrina?',
      answer: `Le isole e i litorali dell'Estuario contano complessivamente ${est} residenti al 31 dicembre ${yr}: Lido ${byId(D.estuaryIslands, 'lido')} (con Malamocco e Alberoni), Murano ${byId(D.estuaryIslands, 'murano')}, Pellestrina ${byId(D.estuaryIslands, 'pellestrina')} (con San Pietro in Volta e Santa Maria del Mare), Burano ${byId(D.estuaryIslands, 'burano')}, Sant'Erasmo ${byId(D.estuaryIslands, 'sant-erasmo')}, Mazzorbo ${byId(D.estuaryIslands, 'mazzorbo')}, Vignole e Torcello.`,
    },
    {
      question: 'Quanti abitanti ha il Comune di Venezia in totale (con Mestre e Marghera)?',
      answer: `Nel ${yr} l'intero Comune di Venezia conta ${total} residenti: ${cs} nel Centro Storico (${share}%), ${est} nell'Estuario (isole e litorali) e ${mainland} in Terraferma (Mestre, Marghera, Favaro Veneto, Chirignago, Zelarino).`,
    },
    {
      question: 'Qual è la fonte ufficiale dei dati sui residenti di Venezia?',
      answer: `Tutti i valori provengono dai file ufficiali delle serie storiche (.ods) pubblicati dal Servizio Statistica e Ricerca del Comune di Venezia su dati di Anagrafe Comunale, aggiornati al 31 dicembre ${yr} (dal 1871 al 1936 dati censuari).`,
    },
  ];
}
