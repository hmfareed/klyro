import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { joinWaitingRoom, admitWaitingParticipant, checkRateLimit } from '@klyro/core';

/**
 * POST /api/v1/meetings/[id]/waiting-room
 * Handles waiting room registration or host admit/deny moderation (§12.3, §12.4).
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const rl = await checkRateLimit(`rl:meeting.waiting:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action || 'join';

    if (action === 'join') {
      const userName = body.name || session.name || session.email || 'Guest';
      const updated = await joinWaitingRoom(id, session.sub, userName);
      return NextResponse.json({ data: updated });
    }

    if (action === 'admit' || action === 'deny') {
      if (!body.targetUserId) {
        return NextResponse.json({ error: 'targetUserId is required' }, { status: 400 });
      }
      const updated = await admitWaitingParticipant(
        id,
        session.sub,
        body.targetUserId,
        action === 'admit'
      );
      return NextResponse.json({ data: updated });
    }

    return NextResponse.json({ error: 'Invalid action. Supported: join, admit, deny' }, { status: 400 });
  } catch (err: any) {
    if (err.message?.includes('Forbidden')) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message || 'Waiting room action failed' }, { status: 500 });
  }
}
