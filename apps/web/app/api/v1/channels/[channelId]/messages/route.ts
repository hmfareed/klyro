export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { SendChannelMessageInputSchema } from '@klyro/types';
import { checkRateLimit, getChannelMessages, sendChannelMessage } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/channels/[channelId]/messages?threadRootId=...&limit=...&cursor=...
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ channelId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { channelId } = await params;
    const { searchParams } = new URL(req.url);
    const threadRootId = searchParams.get('threadRootId') || undefined;
    const cursor = searchParams.get('cursor') || undefined;
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!, 10) : undefined;

    const result = await getChannelMessages(session.sub, channelId, {
      threadRootId,
      cursor,
      limit,
    });

    return NextResponse.json({ data: result.messages, hasMore: result.hasMore });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to get messages' }, { status });
  }
}

/**
 * POST /api/v1/channels/[channelId]/messages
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
    const body = await req.json();
    const parsed = SendChannelMessageInputSchema.safeParse(body);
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

    const message = await sendChannelMessage(session.sub, channelId, parsed.data);
    return NextResponse.json({ data: message }, { status: 201 });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to send message' }, { status });
  }
}
