export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { switchAccountType, checkRateLimit } from '@klyro/core';
import { getSession, issueSessionCookie } from '@/lib/session';

// Switch account type. Upgrade (personal → team) is always allowed;
// downgrade requires zero organization ties (enforced in-core).
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json().catch(() => ({}));
    const target = body?.accountType;
    if (target !== 'personal' && target !== 'team') {
      return NextResponse.json({ error: 'accountType must be personal or team' }, { status: 422 });
    }
    const user = await switchAccountType(session.sub, target);
    await issueSessionCookie({
      ...session,
      accountType: (user as any).accountType === 'personal' ? 'personal' : 'team',
      onboardingCompleted: Boolean((user as any).onboardingCompleted),
    });
    return NextResponse.json({ data: user });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to switch account type' }, { status: 400 });
  }
}
