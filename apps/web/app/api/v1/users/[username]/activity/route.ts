export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listProfileActivity } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { username } = await params;
    const url = new URL(req.url);
    const res = await listProfileActivity(decodeURIComponent(username), session.sub, {
      limit: Number(url.searchParams.get('limit') || '10'),
      cursor: url.searchParams.get('cursor') || undefined,
      includeHidden: url.searchParams.get('includeHidden') === '1',
    });
    return NextResponse.json(res);
  } catch (err: any) {
    if ((err as any).status === 403) {
      return NextResponse.json({ error: err.message || 'Activity is private', private: true }, { status: 403 });
    }
    return NextResponse.json({ error: err.message || 'Failed to load activity' }, { status: 400 });
  }
}
