export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { JoinProjectInputSchema } from '@klyro/types';
import { checkRateLimit, previewJoinProject } from '@klyro/core';
import { getSession } from '@/lib/session';

// Validate a project key and show the project before joining.
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = JoinProjectInputSchema.safeParse(body);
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

    const preview = await previewJoinProject(parsed.data.key, session.sub);
    return NextResponse.json({ data: preview });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Invalid project key' }, { status: err.status || 400 });
  }
}
