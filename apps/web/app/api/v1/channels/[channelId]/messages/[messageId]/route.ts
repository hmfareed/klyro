export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { EditChannelMessageInputSchema } from '@klyro/types';
import { checkRateLimit, editChannelMessage, deleteChannelMessage } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * PATCH /api/v1/channels/[channelId]/messages/[messageId]
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ channelId: string; messageId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { channelId, messageId } = await params;
    const body = await req.json();
    const parsed = EditChannelMessageInputSchema.safeParse(body);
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

    const updated = await editChannelMessage(session.sub, channelId, messageId, parsed.data.body);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to edit message' }, { status });
  }
}

/**
 * DELETE /api/v1/channels/[channelId]/messages/[messageId]
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ channelId: string; messageId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { channelId, messageId } = await params;
    await deleteChannelMessage(session.sub, channelId, messageId);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to delete message' }, { status });
  }
}
