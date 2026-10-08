import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/session';
import { updateMeetingRecording, checkRateLimit } from '@klyro/core';

/**
 * POST /api/v1/meetings/[id]/recording
 * Starts or stops meeting recording and records metadata (§12.3, §12.4).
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
    const rl = await checkRateLimit(`rl:meeting.rec:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action === 'stop' ? 'stop' : 'start';

    const updated = await updateMeetingRecording(
      id,
      session.sub,
      action,
      body.recordingUrl,
      body.duration
    );

    return NextResponse.json({ data: updated });
  } catch (err: any) {
    if (err.message?.includes('Forbidden')) {
      return NextResponse.json({ error: err.message }, { status: 403 });
    }
    return NextResponse.json({ error: err.message || 'Recording action failed' }, { status: 500 });
  }
}
