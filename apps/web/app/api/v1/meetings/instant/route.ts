import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, createInstantMeeting } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/meetings/instant
 * Immediately launches a live WebRTC meeting / huddle.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json().catch(() => ({}));
    const { workspaceId, projectId, title } = body;

    if (!workspaceId) {
      return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
    }

    const meeting = await createInstantMeeting(session.sub, workspaceId, {
      projectId,
      title,
    });

    return NextResponse.json({ data: meeting }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create instant meeting' }, { status: 400 });
  }
}
