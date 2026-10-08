export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getTeam, listTeamProjects, canReadTeam } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §31 — projects associated with the team. */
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
    if (!team || (team as any).forbidden) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    if (!(await canReadTeam(session.sub, team))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const projects = await listTeamProjects(session.sub, teamId);
    return NextResponse.json({ data: projects });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load team projects' }, { status: 400 });
  }
}
