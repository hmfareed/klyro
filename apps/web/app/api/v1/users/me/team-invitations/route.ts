export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { listIncomingTeamInvitations } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const invitations = await listIncomingTeamInvitations(session.sub);
    return NextResponse.json({ data: invitations });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load team invitations' }, { status: 500 });
  }
}
