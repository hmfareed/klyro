import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMeetingById, endMeeting, checkRateLimit } from '@klyro/core';

/**
 * POST /api/v1/meetings/[id]/end
 * Ends the meeting for all participants and triggers AI meeting intelligence synthesis (§12.2, §12.4).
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
    const rl = await checkRateLimit(`rl:meeting.end:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const meeting = await getMeetingById(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    const hostId = meeting.hostId?.toString?.() || meeting.hostId;
    const isHost = hostId === session.sub;
    const isCoHost = (meeting.participants || []).some(
      (p: any) => (p.userId?.toString?.() || p.userId) === session.sub && p.role === 'co-host'
    );

    if (!isHost && !isCoHost) {
      return NextResponse.json({ error: 'Forbidden: Only host or co-host can end the meeting' }, { status: 403 });
    }

    const updated = await endMeeting(id);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to end meeting' }, { status: 500 });
  }
}
