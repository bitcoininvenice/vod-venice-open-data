import type { MoseOperationsSnapshot } from '@/lib/contracts/moseOperations';

export interface MoseFaqItem {
  question: string;
  answer: string;
}

/**
 * FAQ ufficiali per la pagina /mose (renderizzate in <details> e nel JSON-LD FAQPage).
 * I numeri vengono aggiornati dinamicamente dal registro ufficiale dell'Autorità per la Laguna.
 */
export function getMoseFaq(lang: 'it' | 'en', ops?: MoseOperationsSnapshot | null): MoseFaqItem[] {
  const total = ops?.totalClosures ?? 166;
  const exceptional = ops ? ops.events.filter((e) => (e.maxSeaCm ?? 0) >= 140).length : null;
  const maxCm = ops
    ? ops.events.reduce<number | null>((acc, e) => (e.maxSeaCm !== null && (acc === null || e.maxSeaCm > acc) ? e.maxSeaCm : acc), null)
    : null;
  const latestYear = ops && ops.years.length > 0 ? ops.years[ops.years.length - 1] : null;

  if (lang === 'en') {
    return [
      {
        question: 'Are the Venice MOSE floodgates raised today?',
        answer:
          'This page displays the live operating status of all 4 MOSE barrier rows (Treporti, San Nicolò, Malamocco, and Chioggia — 78 mobile floodgates) published directly by the Venice Lagoon Authority (autoritalaguna.it/operativita-m-o-s-e/) alongside live CPSM tide levels.',
      },
      {
        question: 'At what tide level does the MOSE system activate?',
        answer:
          'The indicative activation threshold for MOSE is a forecast tide of +110 cm (ZMPS) at Punta della Salute, although the Lagoon Authority may trigger partial or preventive closures at slightly lower peaks depending on wind, atmospheric pressure, and wave conditions.',
      },
      {
        question: 'How many times has the MOSE been raised since 2020?',
        answer: `According to the official Venice Lagoon Authority log, MOSE has completed ${total} barrier closures since October 2020${
          latestYear ? ` (including ${latestYear.closures} in ${latestYear.year})` : ''
        }${exceptional !== null ? `, blocking ${exceptional} exceptional tides (>= +140 cm)` : ''}${
          maxCm !== null ? ` up to a peak sea level of +${maxCm} cm ZMPS` : ''
        }.`,
      },
      {
        question: 'How much does a single MOSE raising and annual maintenance cost?',
        answer:
          'Institutional figures (Special Commissioner, Ministry of Infrastructure, Court of Auditors) estimate €200,000–250,000 per full barrier raising (power, technical crews, maritime safety) and €100–114 million per year for fixed operations and cyclic anti-corrosion maintenance of the 78 gates.',
      },
      {
        question: 'How much flood damage has the MOSE prevented?',
        answer:
          'The Italian Ministry of Infrastructure and Transport (MIT) estimates over €3 billion in avoided flood damages to Venice businesses, homes, cultural heritage, and tourism since 2020 (over €2.6 billion already at the 100th raising), making the operating balance clearly positive while total construction payback (~€6.2B) remains long-term.',
      },
    ];
  }

  return [
    {
      question: 'Il MOSE di Venezia è alzato oggi? Dove si vede lo stato reale?',
      answer:
        'In questa pagina è mostrato lo stato operativo reale delle 4 schiere del MOSE (Treporti, San Nicolò, Malamocco e Chioggia, 78 paratoie mobili) pubblicato dall’Autorità per la Laguna di Venezia (autoritalaguna.it/operativita-m-o-s-e/), affiancato dai livelli di marea CPSM in tempo reale.',
    },
    {
      question: 'A quanti centimetri di marea si alza il MOSE?',
      answer:
        'La soglia indicativa di attivazione del MOSE è una previsione di marea di +110 cm sul medio mare (ZMPS) a Punta della Salute. L’Autorità per la Laguna può comunque decidere chiusure parziali o preventive anche con picchi leggermente inferiori in presenza di forte scirocco o moto ondoso.',
    },
    {
      question: 'Quante volte si è alzato il MOSE dal 2020 ad oggi?',
      answer: `Secondo il registro ufficiale dell’Autorità per la Laguna di Venezia, il MOSE ha effettuato ${total} chiusure dall’ottobre 2020${
        latestYear ? ` (di cui ${latestYear.closures} nel ${latestYear.year})` : ''
      }${exceptional !== null ? `, bloccando ${exceptional} maree eccezionali (>= +140 cm)` : ''}${
        maxCm !== null ? ` fino a un picco massimo in mare di +${maxCm} cm ZMPS` : ''
      }.`,
    },
    {
      question: 'Quanto costa un sollevamento del MOSE e la manutenzione annua?',
      answer:
        'Le stime istituzionali (Commissario Straordinario / Provveditorato OO.PP., MIT, Corte dei Conti) indicano 200.000–250.000 € per singola manovra completa (energia compressori, squadre operative, sicurezza marittima) e 100–114 milioni €/anno di fabbisogno fisso per gestione h24 e manutenzione ciclica delle 78 paratoie contro la corrosione.',
    },
    {
      question: 'Quanti danni da acqua alta ha evitato il MOSE?',
      answer:
        'Il Ministero delle Infrastrutture e dei Trasporti (MIT) stima oltre 3 miliardi di euro di danni evitati alla città (negozi, abitazioni, patrimonio culturale e turismo) dal 2020 (oltre 2,6 miliardi già ai primi 100 sollevamenti). Il bilancio operativo 2020–oggi è quindi positivo, mentre il recupero del costo di costruzione (~6,2 miliardi €) è un orizzonte di lungo periodo.',
    },
  ];
}
