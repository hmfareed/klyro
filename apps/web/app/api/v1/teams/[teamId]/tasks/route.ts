export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TeamTasksQuerySchema } from '@klyro/types';
import { checkRateLimit, getTeam, listTeamTasks, canReadTeam } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §34 — tasks from the team's projects plus tasks held by its members. */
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
    if (!(await canReadTeam(session.sub, team))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const sp = req.nextUrl.searchParams;
    const parsed = TeamTasksQuerySchema.safeParse({
      status: sp.get('status') ?? undefined,
      assigneeId: sp.get('assigneeId') ?? undefined,
      limit: sp.get('limit') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const tasks = await listTeamTasks(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: tasks });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load team tasks' }, { status: 400 });
  }
}
