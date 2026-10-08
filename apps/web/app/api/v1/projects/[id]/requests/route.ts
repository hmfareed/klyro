export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { SubmitRequestInputSchema } from '@klyro/types';
import { checkRateLimit, submitProjectRequest } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * Portal submission: anyone who can read the project files a request.
 * Applies the request type's defaults and creates the task with the
 * submitter as reporter. Agents triage it in Queues.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { id } = await params;
    const body = await req.json();
    const parsed = SubmitRequestInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }
    const task = await submitProjectRequest(session.sub, id, parsed.data as any);
    return NextResponse.json({ data: task }, { status: 201 });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to submit request' }, { status });
  }
}
