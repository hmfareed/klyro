export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { attachScheduledMeetingToMessage, attachCreatedTaskToMessage } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * PATCH /api/v1/ai/messages/[messageId]
 * Attaches a confirmed calendar meeting or created task to an assistant message so the
 * confirmed state survives reloads.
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
    let attached = false;

    if (body.scheduledMeeting !== undefined) {
      attached = await attachScheduledMeetingToMessage(messageId, session.sub, body.scheduledMeeting ?? null);
    }

    if (body.createdTask !== undefined) {
      attached = await attachCreatedTaskToMessage(messageId, session.sub, body.createdTask ?? null);
    }

    if (!attached) {
      return NextResponse.json({ error: 'Message not found or update failed' }, { status: 404 });
    }

    return NextResponse.json({ data: { attached: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update message' }, { status: 400 });
  }
}
