export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  listTeamJoinRequests,
  requestToJoinTeam,
  getUserTeamJoinRequestStatus,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/** §52 — pending join requests for the team admin UI + user join status. */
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
    const userStatus = await getUserTeamJoinRequestStatus(teamId, session.sub);

    let requests: any[] = [];
    try {
      requests = await listTeamJoinRequests(session.sub, teamId);
    } catch {
      // Non-admins cannot view all requests; they only see their own status
    }

    return NextResponse.json({
      data: requests,
      userStatus,
    });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load join requests' }, { status });
  }
}

/** Submit a direct request to join a team. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const body = await req.json().catch(() => ({}));
    const result = await requestToJoinTeam(teamId, session.sub, body?.message);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to submit join request' }, { status: 400 });
  }
}
