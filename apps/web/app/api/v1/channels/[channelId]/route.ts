export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateChannelInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  getChannelById,
  updateChannel,
  joinChannel,
  leaveChannel,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/channels/[channelId]
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ channelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { channelId } = await params;
    const channel = await getChannelById(session.sub, channelId);
    if (!channel) return NextResponse.json({ error: 'Channel not found' }, { status: 404 });

    return NextResponse.json({ data: channel });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to get channel' }, { status });
  }
}

/**
 * PATCH /api/v1/channels/[channelId]
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ channelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { channelId } = await params;
    const body = await req.json();
    const parsed = UpdateChannelInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message,
            details: parsed.error.issues,
          },
        },
        { status: 422 }
      );
    }

    const updated = await updateChannel(session.sub, channelId, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to update channel' }, { status });
  }
}

/**
 * POST /api/v1/channels/[channelId]?action=join|leave
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ channelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { channelId } = await params;
    const { searchParams } = new URL(req.url);
    const action = searchParams.get('action');

    if (action === 'join') {
      await joinChannel(session.sub, channelId);
      return NextResponse.json({ data: { success: true, joined: true } });
    } else if (action === 'leave') {
      await leaveChannel(session.sub, channelId);
      return NextResponse.json({ data: { success: true, left: true } });
    }

    return NextResponse.json({ error: 'Invalid action parameter (expected ?action=join or ?action=leave)' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to perform action' }, { status: 400 });
  }
}
