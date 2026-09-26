import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getTeam } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const team = await getTeam(teamId, session.sub);
    if (!team) return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    if ((team as any).forbidden) return NextResponse.json({ error: 'You do not have access to this team' }, { status: 403 });
    return NextResponse.json({ data: team });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load team' }, { status: 500 });
  }
}
