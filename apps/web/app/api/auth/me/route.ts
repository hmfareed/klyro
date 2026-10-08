export const dynamic = 'force-dynamic';
import { NextResponse } from 'next/server';
import { getCurrentUser, getSession } from '@/lib/session';
import { touchSession } from '@klyro/core';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  // Throttled presence touch for the Active Sessions list (§48).
  if (session.jti) {
    void touchSession(session.jti, session.sub);
  }

  return NextResponse.json({ user, sessionId: session.jti || null });
}
