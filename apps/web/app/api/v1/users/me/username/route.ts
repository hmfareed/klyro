export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { ChangeUsernameInputSchema } from '@klyro/types';
import { checkRateLimit, changeUsername } from '@klyro/core';
import { getSession, setSessionCookie } from '@/lib/session';

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = ChangeUsernameInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const profile = await changeUsername(session.sub, parsed.data.username);
    // Keep the session cookie in sync — it carries the username.
    await setSessionCookie({ ...session, username: (profile as any).username || session.username });
    return NextResponse.json({ data: profile });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to change username' }, { status: 400 });
  }
}
