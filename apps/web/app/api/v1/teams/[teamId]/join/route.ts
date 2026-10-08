export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getTeam, addTeamMembers } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Doc 23 §9.3 & §13: Self-serve joining for open teams.
 * POST /api/v1/teams/:teamId/join
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const team = await getTeam(teamId, session.sub);
    if (!team || (team as any).forbidden) {
      return NextResponse.json({ error: 'Team not found' }, { status: 404 });
    }

    if (team.visibility !== 'open') {
      return NextResponse.json(
        { error: 'Team is invite-only. Please submit a request to join.' },
        { status: 400 }
      );
    }

    const result = await addTeamMembers(session.sub, teamId, {
      userIds: [session.sub],
      role: 'member',
    });

    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to join team' }, { status: 400 });
  }
}
