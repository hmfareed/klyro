export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, markChannelRead } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/channels/[channelId]/read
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
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional
    }

    await markChannelRead(session.sub, channelId, body?.lastReadMessageId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to mark channel as read' }, { status: 400 });
  }
}
