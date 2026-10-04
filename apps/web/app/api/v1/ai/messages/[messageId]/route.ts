import { NextRequest, NextResponse } from 'next/server';
import { attachScheduledMeetingToMessage } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * PATCH /api/v1/ai/messages/[messageId]
 * Attaches a confirmed calendar meeting to an assistant message so the
 * "Added to Calendar" state survives reloads (prevents double-booking).
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ messageId: string }> }
) {
  try {
    const { messageId } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json().catch(() => ({}));
    const attached = await attachScheduledMeetingToMessage(messageId, session.sub, body.scheduledMeeting ?? null);
    if (!attached) {
      return NextResponse.json({ error: 'Message not found' }, { status: 404 });
    }

    return NextResponse.json({ data: { attached: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to attach meeting' }, { status: 400 });
  }
}
