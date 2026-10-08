export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, regenerateTeamJoinLink, disableTeamJoinLink } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §24 — regenerate. The previous link stops working immediately. */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string; linkId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId, linkId } = await params;
    const link = await regenerateTeamJoinLink(session.sub, teamId, linkId);
    return NextResponse.json({ data: link });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to regenerate join link' }, { status });
  }
}

/** §20/§24 — disable a link. */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string; linkId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId, linkId } = await params;
    await disableTeamJoinLink(session.sub, teamId, linkId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to disable join link' }, { status });
  }
}
