export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, requestToJoinViaTeamLink, JoinLinkError } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §23/§52 — request to join via a REQUEST-mode link. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { token } = await params;

    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
    const rlUser = await checkRateLimit(`rl:joinlink.request:${session.sub}`, 'teamJoinLink');
    const rlIp = await checkRateLimit(`rl:joinlink.requestip:${ip}`, 'teamJoinLink');
    if (!rlUser.allowed || !rlIp.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const result = await requestToJoinViaTeamLink(token, session.sub);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err: any) {
    if (err instanceof JoinLinkError) {
      return NextResponse.json({ error: err.message, reason: err.reason }, { status: 410 });
    }
    const msg = err.message || 'Could not request to join';
    const status = /organization before|does not accept|guests cannot/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
