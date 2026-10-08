export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { JoinTaskInputSchema } from '@klyro/types';
import { checkRateLimit, joinTaskByKey } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §17-19: Join Task — creates TaskAccess, never duplicates the task.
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
    const parsed = JoinTaskInputSchema.safeParse(body);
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

    const result = await joinTaskByKey(session.sub, parsed.data.key);
    return NextResponse.json({ data: result }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to join task' }, { status: err.status || 400 });
  }
}
