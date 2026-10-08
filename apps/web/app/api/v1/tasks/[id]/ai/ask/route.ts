export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getTaskById, canReadTask, askWorkItem } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/tasks/:id/ai/ask — work-item-aware Q&A. The assistant only
 * sees permission-scoped context for this task. { question }.
 */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'AI rate limit exceeded' }, { status: 429 });
    }
    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (!(await canReadTask(session.sub, task))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const body = await req.json();
    const result = await askWorkItem(id, session.sub, body.question);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Kai could not answer.' }, { status: 400 });
  }
}
