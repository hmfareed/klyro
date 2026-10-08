export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { verifySessionJWT, SESSION_COOKIE_NAME, recordAuditEvent } from '@klyro/core';
import { UserSession } from '@klyro/db';
import { clearSessionCookie } from '@/lib/session';
import { isMongoAvailable, devStore } from '@klyro/core';

export async function POST() {
  try {
    // Read the current session cookie before clearing it
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (token) {
      const payload = await verifySessionJWT(token);
      const jti = payload?.jti;

      if (jti) {
        // Revoke the session server-side so the JWT cannot be reused (§9)
        const mongoOk = await isMongoAvailable();
        if (mongoOk) {
          await UserSession.updateOne({ jti }, { $set: { revokedAt: new Date() } });
        } else {
          const row = devStore.userSessions.get(jti);
          if (row) {
            row.revokedAt = new Date();
            devStore.userSessions.set(jti, row);
          }
        }

        // Record logout audit event (§58)
        void recordAuditEvent({
          userId: payload?.sub,
          event: 'LOGOUT',
          actor: { userId: payload?.sub },
          metadata: { jti },
          status: 'success',
        });
      }
    }
  } catch {
    // Best-effort: always clear the cookie even if revocation fails
  }

  await clearSessionCookie();
  return NextResponse.json({ success: true, redirectUrl: '/auth/login' });
}
