export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, resolveUserId, listSocialLinks } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { username } = await params;
    const targetId = await resolveUserId(decodeURIComponent(username), session.sub);
    if (!targetId) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const links = await listSocialLinks(targetId, session.sub);
    return NextResponse.json({ data: links });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load social links' }, { status: 500 });
  }
}
