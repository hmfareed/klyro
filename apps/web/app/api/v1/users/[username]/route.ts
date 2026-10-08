export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getProfileByUsername, touchLastActive } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const { username } = await params;
    if (!username || username.length > 40) {
      return NextResponse.json({ error: 'Invalid username' }, { status: 400 });
    }

    const profile = await getProfileByUsername(session.sub, decodeURIComponent(username));
    if (!profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    if ((profile as any).forbidden) {
      return NextResponse.json({ error: 'This profile is private' }, { status: 403 });
    }

    // Best-effort presence touch for viewer (Step 1 §7)
    void touchLastActive(session.sub);

    return NextResponse.json({ data: profile });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load profile' }, { status: 500 });
  }
}
