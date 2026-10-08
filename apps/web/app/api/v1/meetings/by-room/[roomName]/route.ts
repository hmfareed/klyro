import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { getMeetingLobbyDetails, canReadMeeting, checkRateLimit } from '@klyro/core';

/**
 * GET /api/v1/meetings/by-room/[roomName]
 * Resolves meeting metadata and lobby authorization from the unguessable roomName (§12.2).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ roomName: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { roomName } = await params;
    if (!roomName) {
      return NextResponse.json({ error: 'Room name is required' }, { status: 400 });
    }

    const rl = await checkRateLimit(`rl:meeting.room:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const details = await getMeetingLobbyDetails(roomName, session.sub);
    if (!details) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    const allowed = await canReadMeeting(session.sub, details.meeting);
    if (!allowed) {
      return NextResponse.json(
        { error: 'Forbidden: You do not have permission to access this meeting.' },
        { status: 403 }
      );
    }

    return NextResponse.json({ data: details });
  } catch (err: any) {
    console.error('[meetings:by-room] Error:', err);
    return NextResponse.json({ error: err.message || 'Failed to fetch meeting room' }, { status: 500 });
  }
}
