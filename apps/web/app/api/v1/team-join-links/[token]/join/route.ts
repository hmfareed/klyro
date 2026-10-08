export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, joinViaTeamLink, JoinLinkError } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §21/§23 — join a team directly via a DIRECT-mode link. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { token } = await params;

    // §49 — rate limit joins per user and per IP.
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
    const rlUser = await checkRateLimit(`rl:joinlink.join:${session.sub}`, 'teamJoinLink');
    const rlIp = await checkRateLimit(`rl:joinlink.joinip:${ip}`, 'teamJoinLink');
    if (!rlUser.allowed || !rlIp.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const result = await joinViaTeamLink(token, session.sub);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    if (err instanceof JoinLinkError) {
      return NextResponse.json({ error: err.message, reason: err.reason }, { status: 410 });
    }
    const msg = err.message || 'Could not join team';
    const status = /organization before|does not accept|guests cannot|requires approval/i.test(msg)
      ? 403
      : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
