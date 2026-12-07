export type EcosystemCategory = 'mobility' | 'finance' | 'civic';

export interface EcosystemLink {
  labelIt: string;
  labelEn: string;
  url: string;
}

export interface EcosystemProject {
  id: string;
  name: string;
  organization?: string;
  category: EcosystemCategory;
  url: string;
  extraLinks?: EcosystemLink[];
  descriptionIt: string;
  descriptionEn: string;
  focusIt: string;
  focusEn: string;
}

/**
 * Altri progetti e applicazioni indipendenti basati su open data dedicati a Venezia e alla laguna.
 */
export const VENICE_OPEN_DATA_ECOSYSTEM: EcosystemProject[] = [
  {
    id: 'venice-project-center',
    name: 'Venice Project Center',
    organization: 'SerenDPT – Serenissima Development and Preservation through Technology',
    category: 'civic',
    url: 'https://veniceprojectcenter.org',
    descriptionIt:
      'Centro di ricerca e mappatura civica attivo da decenni su Venezia: dataset storici, cataloghi urbani, studi su mobilità, patrimonio, ambiente e tecnologie per la sostenibilità della città.',
    descriptionEn:
      'Long-standing civic research and urban mapping hub in Venice publishing historic datasets, urban catalogues and studies on mobility, heritage, environment and city sustainability.',
    focusIt: 'Ricerca urbana e dati civici',
    focusEn: 'Urban research & civic data',
  },
  {
    id: 'minivenice',
    name: 'miniVenice',
    category: 'mobility',
    url: 'https://andreafrison.com/app/mini-venice/',
    descriptionIt:
      'Web app gratuita in tempo reale che visualizza sulla mappa i mezzi ACTV (vaporetti, bus e tram) tra Venezia, Mestre, Lido e Chioggia con percorsi, linee e ritardi da GTFS-RT.',
    descriptionEn:
      'Free real-time web app tracking ACTV waterbuses, buses and trams across Venice, Mestre, Lido and Chioggia with routes, lines and delays from official GTFS-RT feeds.',
    focusIt: 'Trasporti ACTV in tempo reale',
    focusEn: 'Real-time ACTV transit',
  },
  {
    id: 'venimove',
    name: 'Veni Move',
    category: 'mobility',
    url: 'https://venimove.it',
    descriptionIt:
      'Applicazione dedicata alla mobilità veneziana basata sui dati aperti dei trasporti pubblici locali per orientarsi tra fermate, linee e spostamenti in città.',
    descriptionEn:
      'Application dedicated to Venetian mobility built on local public transport open data to navigate stops, lines and trips across the city.',
    focusIt: 'Mobilità e trasporti',
    focusEn: 'Mobility & transit',
  },
  {
    id: 'move-in',
    name: 'MoVe-In',
    category: 'mobility',
    url: 'https://www.mo-ve.in',
    descriptionIt:
      'Strumento dedicato alla mobilità accessibile a Venezia: aiuta a individuare percorsi privi di barriere architettoniche e ponti con gradini per carrozzine, passeggini e persone con mobilità ridotta.',
    descriptionEn:
      'Tool dedicated to accessible mobility in Venice, helping find step-free routes avoiding stair-only bridges for wheelchairs, strollers and reduced-mobility visitors.',
    focusIt: 'Percorsi accessibili senza gradini',
    focusEn: 'Step-free accessible routes',
  },
  {
    id: 'rivo',
    name: 'Rivo',
    category: 'mobility',
    url: 'https://rivo.ve.it',
    descriptionIt:
      'Progetto indipendente su dati aperti dedicato alla navigazione e agli spostamenti nella laguna di Venezia, con attenzione a vaporetti e linee ACTV.',
    descriptionEn:
      'Independent open-data project focused on navigation and public transport across the Venetian lagoon and ACTV waterbus lines.',
    focusIt: 'Navigazione e vaporetti',
    focusEn: 'Waterbus & lagoon mobility',
  },
  {
    id: 'moveve',
    name: 'MoveVE',
    category: 'mobility',
    url: 'https://moveve.it',
    descriptionIt:
      'Piattaforma digitale indipendente basata su open data per supportare gli spostamenti e l’infomobilità nell’area veneziana.',
    descriptionEn:
      'Independent open-data digital platform supporting everyday mobility and transit information in the Venice area.',
    focusIt: 'Infomobilità veneziana',
    focusEn: 'Venice transit info',
  },
  {
    id: 'dove-vanno-i-nostri-soldi',
    name: 'Dove vanno i nostri soldi?',
    category: 'finance',
    url: 'https://dovevannoinostrisoldi.com',
    extraLinks: [
      {
        labelIt: 'Comune di Venezia',
        labelEn: 'City of Venice',
        url: 'https://lnkd.in/dxtfw5_z',
      },
      {
        labelIt: 'Città Metropolitana di Venezia',
        labelEn: 'Metropolitan City of Venice',
        url: 'https://lnkd.in/dvCN_ZGr',
      },
    ],
    descriptionIt:
      'Piattaforma civica gratuita per esplorare i bilanci e la spesa pubblica italiana (dati SIOPE, appalti, PNRR e flussi di cassa), con viste dedicate al Comune e alla Città Metropolitana di Venezia.',
    descriptionEn:
      'Free civic platform to explore Italian public budgets and spending (SIOPE cash flows, procurement and PNRR), including dedicated views for the City and Metropolitan City of Venice.',
    focusIt: 'Bilanci e spesa pubblica',
    focusEn: 'Public budgets & spending',
  },
  {
    id: 'dove-investe-venezia',
    name: 'Dove investe Venezia?',
    category: 'finance',
    url: 'https://lnkd.in/dZNiRtK4',
    descriptionIt:
      'Progetto di analisi civica sugli investimenti e sull’allocazione delle risorse pubbliche sul territorio veneziano a partire da dati aperti.',
    descriptionEn:
      'Civic analysis project examining public investments and resource allocation across Venice using open data.',
    focusIt: 'Investimenti pubblici',
    focusEn: 'Public investments',
  },
  {
    id: 'ocio',
    name: 'OCIO – Osservatorio Civico sulla Casa e la Residenza',
    category: 'civic',
    url: 'https://ocio-venezia.it',
    descriptionIt:
      'Osservatorio civico indipendente che analizza e pubblica dati, inchieste e serie storiche su residenzialità, affitti brevi, patrimonio abitativo pubblico e trasformazioni urbane a Venezia.',
    descriptionEn:
      'Independent civic observatory publishing open analyses, research and data on housing, short-term rentals, public housing stock and demographic shifts in Venice.',
    focusIt: 'Casa, residenza e affitti brevi',
    focusEn: 'Housing, residency & rentals',
  },
];
