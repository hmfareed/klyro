export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkUsernameAvailability, checkRateLimit } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for') || '127.0.0.1';
    const rateCheck = await checkRateLimit(`rl:checkUsername:${ip}`, 'auth.checkUsername');
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { available: false, reason: 'Too many username checks. Please wait a moment.' },
        { status: 429 }
      );
    }

    const { searchParams } = new URL(req.url);
    const username = searchParams.get('username') || '';

    if (!username) {
      return NextResponse.json(
        { available: false, reason: 'Username query parameter is required.' },
        { status: 400 }
      );
    }

    const session = await getSession();
    const result = await checkUsernameAvailability(username, session?.sub);

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { available: false, reason: err.message || 'Failed to verify username availability.' },
      { status: 500 }
    );
  }
}
