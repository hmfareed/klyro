import { NextRequest, NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import * as crypto from 'node:crypto';
import { getSession } from '@/lib/session';
import { getMeetingById, canReadMeeting, checkRateLimit } from '@klyro/core';

/**
 * POST /api/v1/meetings/[id]/token
 *
 * Mints a secure, short-lived LiveKit video room access token server-side (§21):
 * 1. Authenticates session.
 * 2. Enforces meeting access authorization (host, participant, or active workspace member).
 * 3. Constructs a deterministic, collision-resistant room identifier.
 * 4. Signs a short-lived Access Token with LIVEKIT_API_SECRET (server-side only, secret never exposed).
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
    const rl = await checkRateLimit(`rl:meeting.token:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const meeting = await getMeetingById(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // 1. Authorize user access to the meeting (§15, §21)
    const isAllowed = await canReadMeeting(session.sub, meeting);
    if (!isAllowed) {
      return NextResponse.json({ error: 'Access denied: You do not have permission to join this meeting.' }, { status: 403 });
    }

    // 2. Deterministic, secure room name identifier: klyro_<workspaceId>_<meetingId>
    const roomName = meeting.roomName || `klyro_${meeting.workspaceId}_${meeting.id || id}`;

    const apiKey = process.env.LIVEKIT_API_KEY || 'devkey';
    const apiSecret = process.env.LIVEKIT_API_SECRET || 'secret';
    const livekitUrl = process.env.LIVEKIT_URL || 'ws://localhost:7880';

    // 3. Mint short-lived LiveKit JWT AccessToken (valid for 2 hours)
    const secretKey = new TextEncoder().encode(apiSecret);
    const now = Math.floor(Date.now() / 1000);

    const token = await new SignJWT({
      video: {
        room: roomName,
        roomJoin: true,
        canPublish: true,
        canSubscribe: true,
        canPublishData: true,
      },
      name: session.name || session.email,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(apiKey)
      .setSubject(session.sub)
      .setIssuedAt(now)
      .setNotBefore(now)
      .setExpirationTime(now + 2 * 60 * 60) // 2 hours expiry
      .sign(secretKey);

    return NextResponse.json({
      success: true,
      data: {
        token,
        roomName,
        url: livekitUrl,
      },
    });
  } catch (err: any) {
    console.error('[meetings:token] Error generating token:', err);
    return NextResponse.json({ error: err.message || 'Failed to generate meeting token' }, { status: 500 });
  }
}
