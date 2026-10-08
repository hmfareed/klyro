export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { SetInitialPasswordInputSchema } from '@klyro/types';
import { checkRateLimit, setInitialPassword, recordAuditEvent } from '@klyro/core';
import { getSession, setSessionCookie, dropVersionCache } from '@/lib/session';

/**
 * Set the first password for a passwordless account (e.g. Google-created).
 * The active session authorizes the write; refuses if a password exists.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  try {
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = SetInitialPasswordInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const { tokenVersion } = await setInitialPassword(
      session.sub,
      parsed.data.newPassword,
      session.jti || 'unknown'
    );
    dropVersionCache(session.sub);
    await setSessionCookie({ ...session, tokenVersion });

    await recordAuditEvent({
      userId: session.sub,
      event: 'PASSWORD_SET',
      actor: {
        userId: session.sub,
        email: session.email,
        ip: req.headers.get('x-forwarded-for') || undefined,
        userAgent: req.headers.get('user-agent') || undefined,
      },
      status: 'success',
    });

    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to set password' }, { status: 400 });
  }
}
