import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, listTeamJoinRequests } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §52 — pending join requests for the team admin UI. */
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
    const requests = await listTeamJoinRequests(session.sub, teamId);
    return NextResponse.json({ data: requests });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load join requests' }, { status });
  }
}
