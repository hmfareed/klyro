export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { listConversations } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const conversations = await listConversations(session.sub);
    return NextResponse.json({ data: conversations });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load conversations' }, { status: 500 });
  }
}
