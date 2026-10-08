export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { listInvitableTeams } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const teams = await listInvitableTeams(session.sub);
    return NextResponse.json({ data: teams });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load teams' }, { status: 500 });
  }
}
