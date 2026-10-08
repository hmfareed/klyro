export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getTeam, listInvitablePeople, canManageTeamMembers } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §23/§25 — workspace members eligible to be added to this team. */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const team = await getTeam(teamId, session.sub);
    if (!team || (team as any).forbidden) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!(await canManageTeamMembers(session.sub, team))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const q = req.nextUrl.searchParams.get('q') || undefined;
    const people = await listInvitablePeople(session.sub, teamId, q);
    return NextResponse.json({ data: people });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load people' }, { status: 400 });
  }
}
