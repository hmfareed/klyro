export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, searchGlobalUsers } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/users/search?q=
 * Searches active users by username, email, or name for invitations and mentions.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const url = new URL(req.url);
    const q = url.searchParams.get('q') || '';
    const limit = Number(url.searchParams.get('limit') || '10');

    const result = await searchGlobalUsers(q, limit, session.sub);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'User search failed' }, { status: 500 });
  }
}
