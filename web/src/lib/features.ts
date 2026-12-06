/**
 * Funzionalità di VOD mostrate nella pagina /features: gruppo, icona, link «Prova» (la mappa già nello
 * stato giusto: ?open= apre uno strumento, ?preset= / ?layers= accendono i livelli) ed eventuale link
 * di approfondimento. Titoli e descrizioni sono in ui.featuresPage.<id>_title / <id>_desc.
 */
export type FeatureIcon =
  | 'route' | 'radio' | 'navigation' | 'anchor' | 'palette' | 'ship' | 'waves' | 'droplets' | 'search' | 'mapPin'
  | 'clock' | 'layers' | 'sun' | 'box' | 'thermometer' | 'share' | 'chart' | 'users' | 'construction' | 'download'
  | 'activity' | 'code' | 'bot' | 'package' | 'shield' | 'alert';

interface Feature {
  id: string;
  icon: FeatureIcon;
  /** link «Prova» */
  href: string;
  /** link di approfondimento facoltativo (pagina o documentazione) */
  more?: string;
}

export interface FeatureGroup {
  id: 'move' | 'water' | 'search' | 'explore' | 'data' | 'developers' | 'trust';
  features: Feature[];
}

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: 'move',
    features: [
      { id: 'planner', icon: 'route', href: '/map?open=planner' },
      { id: 'realtime', icon: 'radio', href: '/map?layers=vaporetti_realtime', more: '/layers#vaporetti_realtime' },
      { id: 'tripHighlight', icon: 'navigation', href: '/map?layers=vaporetti_realtime,vaporetti_live,rotte_actv' },
      { id: 'arrivals', icon: 'anchor', href: '/map?layers=fermate_actv' },
      { id: 'lineColors', icon: 'palette', href: '/map?layers=rotte_actv,vaporetti_live' },
      { id: 'fleet', icon: 'ship', href: '/map?layers=alilaguna,navi_ais,voli_vce' },
    ],
  },
  {
    id: 'water',
    features: [
      { id: 'tide', icon: 'waves', href: '/map?preset=acqua-alta' },
      { id: 'floodSim', icon: 'droplets', href: '/map?open=tide' },
    ],
  },
  {
    id: 'search',
    features: [
      { id: 'globalSearch', icon: 'search', href: '/map?open=search' },
      { id: 'civic', icon: 'mapPin', href: '/map?open=search&q=Cannaregio%203450' },
    ],
  },
  {
    id: 'explore',
    features: [
      { id: 'layers', icon: 'layers', href: '/map?preset=citta', more: '/layers' },
      { id: 'timeline', icon: 'clock', href: '/map?layers=vaporetti_live,rotte_actv' },
      { id: 'themes', icon: 'sun', href: '/map' },
      { id: 'view3d', icon: 'box', href: '/map' },
      { id: 'weather', icon: 'thermometer', href: '/map' },
      { id: 'share', icon: 'share', href: '/map?preset=servizi' },
    ],
  },
  {
    id: 'data',
    features: [
      { id: 'metrics', icon: 'chart', href: '/metrics' },
      { id: 'residents', icon: 'users', href: '/residenti' },
      { id: 'spatial', icon: 'construction', href: '/map?open=spatial' },
      { id: 'export', icon: 'download', href: '/map?open=export' },
      { id: 'sources', icon: 'activity', href: '/sources' },
    ],
  },
  {
    id: 'developers',
    features: [
      { id: 'api', icon: 'code', href: '/api/datasets', more: '/llms.txt' },
      { id: 'mcp', icon: 'bot', href: '/mcp' },
      { id: 'skill', icon: 'package', href: '/downloads/venice-open-data-skill.zip', more: '/mcp' },
    ],
  },
  {
    id: 'trust',
    features: [
      { id: 'provenance', icon: 'shield', href: '/layers' },
      { id: 'curated', icon: 'alert', href: '/layers' },
    ],
  },
];

export const FEATURE_COUNT = FEATURE_GROUPS.reduce((n, g) => n + g.features.length, 0);
