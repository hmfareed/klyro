export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { unreadNotificationCount } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const unread = await unreadNotificationCount(session.sub);
    return NextResponse.json({ data: { unread } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load unread count' }, { status: 500 });
  }
}
