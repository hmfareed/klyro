export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, approveTeamJoinRequest, rejectTeamJoinRequest } from '@klyro/core';
import { getSession } from '@/lib/session';

type Action = 'approve' | 'reject';

/** §52 — approve or reject a pending join request. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string; requestId: string; action: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId, requestId, action } = await params;
    if (action !== 'approve' && action !== 'reject') {
      return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
    }

    const result =
      (action as Action) === 'approve'
        ? await approveTeamJoinRequest(session.sub, teamId, requestId)
        : await rejectTeamJoinRequest(session.sub, teamId, requestId);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to review join request' }, { status });
  }
}
