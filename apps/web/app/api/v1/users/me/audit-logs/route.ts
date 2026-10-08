export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getUserAuditTrail } from '@klyro/core';

/**
 * GET /api/v1/users/me/audit-logs
 *
 * Returns recent security events for the logged-in user (§58, §71):
 * - Logins and logouts
 * - Password changes
 * - Two-factor authentication updates
 * - Session revocations
 */
export async function GET() {
  const session = await getSession();
  if (!session?.sub) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const logs = await getUserAuditTrail(session.sub, 20);
  return NextResponse.json({ success: true, data: logs });
}
