export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, openDirectConversation } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const username = typeof body?.username === 'string' ? body.username.trim() : '';
    if (!username) return NextResponse.json({ error: 'Username is required' }, { status: 422 });

    const conversation = await openDirectConversation(session.sub, username);
    return NextResponse.json({ data: { conversation } });
  } catch (err: any) {
    if ((err as any).code === 'REQUEST_REQUIRED') {
      return NextResponse.json({ data: { requestRequired: true } });
    }
    if ((err as any).code === 'MESSAGE_NOT_ALLOWED') {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message || 'Failed to open conversation' }, { status: 400 });
  }
}
