import { NextResponse } from 'next/server';
import { getAnprResidents } from '@/server/sources/anprResidents';

export const revalidate = 3600;

export async function GET() {
  const data = await getAnprResidents();
  return NextResponse.json(data, {
    headers: {
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}
