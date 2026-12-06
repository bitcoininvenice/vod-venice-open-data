import { SITE_URL } from '@/lib/site';

// Generato staticamente al build: include Content Signals (https://contentsignals.org)
export const dynamic = 'force-static';

export function GET() {
  const body = [
    '# VOD – Venice Open Data',
    '# Content Signals: https://contentsignals.org',
    'User-agent: *',
    'Content-Signal: search=yes, ai-input=yes, ai-train=yes',
    'Allow: /',
    'Disallow: /api/',
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
