import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';
import { allGuidePairs, GUIDE_PATHS } from '@/lib/guides/paths';
import { getAnprResidents } from '@/server/sources/anprResidents';

export const revalidate = 3600;

type Entry = Pick<MetadataRoute.Sitemap[number], 'changeFrequency' | 'priority'>;

const PAGES: Record<string, Entry> = {
  '': { changeFrequency: 'daily', priority: 1.0 },
  '/map': { changeFrequency: 'hourly', priority: 0.95 },
  '/residenti': { changeFrequency: 'daily', priority: 0.95 },
  '/mose': { changeFrequency: 'hourly', priority: 0.9 },
  '/contributo-accesso': { changeFrequency: 'weekly', priority: 0.9 },
  '/domandime': { changeFrequency: 'weekly', priority: 0.85 },
  '/residenti/widget': { changeFrequency: 'monthly', priority: 0.7 },
  '/features': { changeFrequency: 'weekly', priority: 0.8 },
  '/layers': { changeFrequency: 'weekly', priority: 0.8 },
  '/indicators': { changeFrequency: 'daily', priority: 0.75 },
  '/metrics': { changeFrequency: 'daily', priority: 0.7 },
  '/sources': { changeFrequency: 'daily', priority: 0.5 },
  '/mcp': { changeFrequency: 'monthly', priority: 0.6 },
  '/ecosistema': { changeFrequency: 'monthly', priority: 0.6 },
  '/privacy': { changeFrequency: 'yearly', priority: 0.2 },
};

/** Guide che cambiano con i dati: marea (misura), percorsi (orario del prossimo giorno feriale) */
const GUIDE_ENTRY: Record<string, Entry> = {
  [GUIDE_PATHS.tide.it]: { changeFrequency: 'hourly', priority: 0.9 },
  [GUIDE_PATHS.vaporetti.it]: { changeFrequency: 'weekly', priority: 0.9 },
  [GUIDE_PATHS.hub.it]: { changeFrequency: 'weekly', priority: 0.8 },
  [GUIDE_PATHS.gettingTo.it]: { changeFrequency: 'weekly', priority: 0.8 },
};
const GUIDE_DEFAULT: Entry = { changeFrequency: 'weekly', priority: 0.7 };

const abs = (path: string) => `${SITE_URL}${path}`;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const anpr = await getAnprResidents().catch(() => null);
  const anprLastMod = anpr?.date ? new Date(`${anpr.date}T10:15:00Z`) : undefined;

  const pages = Object.entries(PAGES).map(([path, entry]) => ({
    url: abs(path),
    ...entry,
    ...(path === '/residenti' && anprLastMod ? { lastModified: anprLastMod } : {}),
  }));
  // Ogni guida compare in entrambe le lingue, con le gemelle indicate come alternative (hreflang)
  const guides = allGuidePairs().flatMap((pair) => {
    const languages = { it: abs(pair.it), en: abs(pair.en), 'x-default': abs(pair.it) };
    const entry = GUIDE_ENTRY[pair.it] ?? GUIDE_DEFAULT;
    return [
      { url: abs(pair.it), ...entry, alternates: { languages } },
      { url: abs(pair.en), ...entry, priority: (entry.priority ?? 0.7) - 0.1, alternates: { languages } },
    ];
  });
  return [...pages, ...guides];
}
