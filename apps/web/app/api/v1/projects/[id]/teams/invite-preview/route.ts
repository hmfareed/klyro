export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, previewSpaceTeamInvites } from '@klyro/core';
import { getSession } from '@/lib/session';
import { z } from 'zod';

const PreviewInviteSchema = z.object({
  teamId: z.string().min(1),
  invites: z.array(z.string().trim().min(1)).min(1).max(50),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = PreviewInviteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message || 'Invalid input',
          },
        },
        { status: 422 }
      );
    }

    const preview = await previewSpaceTeamInvites(
      session.sub,
      parsed.data.teamId,
      parsed.data.invites
    );
    return NextResponse.json({ data: preview });
  } catch (err: any) {
    const status = /not found/i.test(err.message)
      ? 404
      : /permission|access/i.test(err.message)
      ? 403
      : 400;
    return NextResponse.json({ error: err.message || 'Failed to preview invites' }, { status });
  }
}
