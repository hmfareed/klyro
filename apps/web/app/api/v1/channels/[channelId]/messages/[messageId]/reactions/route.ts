export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { ToggleReactionInputSchema } from '@klyro/types';
import { checkRateLimit, toggleChannelReaction } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/channels/[channelId]/messages/[messageId]/reactions
 */
export async function POST(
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
    const parsed = ToggleReactionInputSchema.safeParse(body);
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

    const updated = await toggleChannelReaction(session.sub, channelId, messageId, parsed.data.emoji);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to toggle reaction' }, { status: 400 });
  }
}
