export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { JoinKeyInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  previewJoinProject,
  previewJoinTask,
  isJoinProjectKey,
  isJoinTaskKey,
} from '@klyro/core';
import { getSession } from '@/lib/session';

// One join box: KLY-PROJ-… previews the project, KLY-TASK-… previews the task.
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
    const parsed = JoinKeyInputSchema.safeParse(body);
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

    const key = parsed.data.key;
    if (isJoinProjectKey(key)) {
      const preview = await previewJoinProject(key, session.sub);
      return NextResponse.json({ data: { kind: 'project', ...preview } });
    }
    if (isJoinTaskKey(key)) {
      const preview = await previewJoinTask(key, session.sub);
      return NextResponse.json({ data: { kind: 'task', ...preview } });
    }
    return NextResponse.json(
      { error: 'Unknown key format. Project keys look like KLY-OWNER-PROJ-….' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Invalid key' }, { status: err.status || 400 });
  }
}
