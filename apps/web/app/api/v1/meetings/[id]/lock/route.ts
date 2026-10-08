import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { toggleMeetingLock, checkRateLimit } from '@klyro/core';

/**
 * POST /api/v1/meetings/[id]/lock
 * Host/co-host control: locks or unlocks the meeting room (§12.3, §12.4).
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
    const rl = await checkRateLimit(`rl:meeting.lock:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const updated = await toggleMeetingLock(id, session.sub, body.locked);

    return NextResponse.json({ data: updated });
  } catch (err: any) {
    if (err.message?.includes('Forbidden')) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message || 'Failed to toggle meeting lock' }, { status: 500 });
  }
}
