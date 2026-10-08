export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { JoinKeyInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  joinProjectByKey,
  joinTaskByKey,
  isJoinProjectKey,
  isJoinTaskKey,
} from '@klyro/core';
import { getSession } from '@/lib/session';

// One join box: project keys grant the whole project (tasks + roadmaps),
// task keys grant a single task.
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
      const result = await joinProjectByKey(session.sub, key);
      return NextResponse.json({ data: { kind: 'project', ...result } }, { status: 201 });
    }
    if (isJoinTaskKey(key)) {
      const result = await joinTaskByKey(session.sub, key);
      return NextResponse.json({ data: { kind: 'task', ...result } }, { status: 201 });
    }
    return NextResponse.json(
      { error: 'Unknown key format. Project keys look like KLY-OWNER-PROJ-….' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to join' }, { status: err.status || 400 });
  }
}
