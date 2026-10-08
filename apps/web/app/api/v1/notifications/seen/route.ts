export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { markNotificationsSeen } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(_req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    await markNotificationsSeen(session.sub);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to mark seen' }, { status: 400 });
  }
}
