import { NextRequest, NextResponse } from 'next/server';
import { ChangePasswordInputSchema } from '@klyro/types';
import { checkRateLimit, changePassword } from '@klyro/core';
import { getSession, setSessionCookie, dropVersionCache } from '@/lib/session';

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = ChangePasswordInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const { tokenVersion } = await changePassword(
      session.sub,
      parsed.data.currentPassword,
      parsed.data.newPassword,
      session.jti || 'unknown'
    );
    // Keep this device signed in on the fresh version; drop the cache now.
    dropVersionCache(session.sub);
    await setSessionCookie({ ...session, tokenVersion });
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to change password' }, { status: 400 });
  }
}
