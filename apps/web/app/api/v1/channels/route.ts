export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateChannelInputSchema } from '@klyro/types';
import { checkRateLimit, getChannels, createChannel } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/channels?workspaceId=...&projectId=...&teamId=...&type=...
 * Lists accessible channels in the scope.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { searchParams } = new URL(req.url);
    const workspaceId = searchParams.get('workspaceId');
    if (!workspaceId) {
      return NextResponse.json({ error: 'workspaceId query parameter is required' }, { status: 400 });
    }

    const projectId = searchParams.get('projectId');
    const teamId = searchParams.get('teamId');
    const type = (searchParams.get('type') as any) || undefined;

    const channels = await getChannels(session.sub, workspaceId, {
      projectId: projectId || undefined,
      teamId: teamId || undefined,
      type,
    });

    return NextResponse.json({ data: channels });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to list channels' }, { status: 400 });
  }
}

/**
 * POST /api/v1/channels
 * Creates a new channel.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = CreateChannelInputSchema.safeParse(body);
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

    const channel = await createChannel(session.sub, parsed.data);
    return NextResponse.json({ data: channel }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create channel' }, { status: 400 });
  }
}
