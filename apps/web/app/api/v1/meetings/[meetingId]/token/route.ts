import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, generateMeetingLiveKitToken } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/meetings/[meetingId]/token
 * Generates a signed WebRTC LiveKit token for the authenticated user.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ meetingId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { meetingId } = await params;
    const tokenData = await generateMeetingLiveKitToken(session.sub, meetingId);

    return NextResponse.json({ data: tokenData });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to generate meeting token' }, { status });
  }
}
