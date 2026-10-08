export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listNotifications } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const url = new URL(req.url);
    const res = await listNotifications(
      session.sub,
      Number(url.searchParams.get('limit') || '20'),
      url.searchParams.get('cursor') || undefined,
      url.searchParams.get('unreadOnly') === '1'
    );
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load notifications' }, { status: 500 });
  }
}
