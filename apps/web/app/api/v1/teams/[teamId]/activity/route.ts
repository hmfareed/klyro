export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TeamActivityQuerySchema } from '@klyro/types';
import { checkRateLimit, getTeam, listTeamActivity, canReadTeam } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §39/§40 — team activity, reusing the existing activity system. */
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
    const parsed = TeamActivityQuerySchema.safeParse({
      limit: sp.get('limit') ?? undefined,
      cursor: sp.get('cursor') ?? undefined,
    });
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const result = await listTeamActivity(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: result.data, nextCursor: result.nextCursor });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load team activity' }, { status: 400 });
  }
}
