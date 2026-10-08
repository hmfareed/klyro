export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { listFollowRequests } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const requests = await listFollowRequests(session.sub);
    return NextResponse.json({ data: requests });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load follow requests' }, { status: 500 });
  }
}
