export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, previewTeamJoinLink, JoinLinkError } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * §21 — preview a join link before acting on it. Safe for signed-out
 * visitors (§22), so it never requires a session.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params;
    // §49 — abuse protection: unauthenticated preview is rate limited by IP.
    const ip = _req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
    const rl = await checkRateLimit(`rl:joinlink.preview:${ip}`, 'teamJoinLink');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const session = await getSession();
    const preview = await previewTeamJoinLink(token, session?.sub || '');
    return NextResponse.json({ data: preview });
  } catch (err: any) {
    if (err instanceof JoinLinkError) {
      return NextResponse.json({ error: err.message, reason: err.reason }, { status: 410 });
    }
    return NextResponse.json({ error: err.message || 'Invalid join link' }, { status: 400 });
  }
}
