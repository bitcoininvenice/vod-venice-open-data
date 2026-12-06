import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { SITE_URL } from '@/lib/site';

// Agent Skills Discovery Index (https://agentskills.io)
export const dynamic = 'force-static';

function skillDigest(): string | undefined {
  try {
    const buf = readFileSync(join(process.cwd(), 'public', 'downloads', 'venice-open-data-skill.zip'));
    return `sha256:${createHash('sha256').update(buf).digest('hex')}`;
  } catch {
    return undefined;
  }
}

export function GET() {
  const digest = skillDigest();
  const payload = {
    $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json',
    skills: [
      {
        name: 'venice-open-data',
        type: 'archive',
        description:
          'Answers questions about Venice and its lagoon with verified public open data from VOD: ACTV and Alilaguna multimodal routing, next stop departures, tide and acqua alta simulation, 1871–2026 residents history and daily ANPR estimate, air/water quality, pharmacies, fountains, and municipal statistics.',
        url: `${SITE_URL}/downloads/venice-open-data-skill.zip`,
        ...(digest ? { digest } : {}),
        homepage: `${SITE_URL}/mcp`,
      },
    ],
  };

  return new Response(JSON.stringify(payload, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
