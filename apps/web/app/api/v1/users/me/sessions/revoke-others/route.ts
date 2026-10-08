export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, revokeOtherSessions } from '@klyro/core';
import { getSession, setSessionCookie, dropVersionCache } from '@/lib/session';

export async function POST(_req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { tokenVersion } = await revokeOtherSessions(session.sub, session.jti || 'unknown');
    dropVersionCache(session.sub);
    await setSessionCookie({ ...session, tokenVersion });
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to sign out other sessions' }, { status: 400 });
  }
}
