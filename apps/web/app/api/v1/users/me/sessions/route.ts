export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { listSessions } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const sessions = await listSessions(session.sub);
    const currentJti = session.jti || null;
    return NextResponse.json({
      data: sessions
        .filter((s) => !s.revoked)
        .map((s) => ({ ...s, current: currentJti ? s.jti === currentJti : false })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load sessions' }, { status: 500 });
  }
}
