export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, isMongoAvailable, devStore } from '@klyro/core';
import { getSession } from '@/lib/session';

// In-memory / dev fallback store for user team stars
const devStarredTeams = new Map<string, Set<string>>();

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { teamId } = await params;

    const userStars = devStarredTeams.get(session.sub);
    const isStarred = userStars?.has(teamId) ?? false;
    return NextResponse.json({ isStarred });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const body = await req.json().catch(() => ({}));

    if (!devStarredTeams.has(session.sub)) {
      devStarredTeams.set(session.sub, new Set<string>());
    }
    const userStars = devStarredTeams.get(session.sub)!;
    const shouldStar = typeof body.starred === 'boolean' ? body.starred : !userStars.has(teamId);

    if (shouldStar) {
      userStars.add(teamId);
    } else {
      userStars.delete(teamId);
    }

    return NextResponse.json({ isStarred: shouldStar });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
