export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, toggleCommentReaction, getTaskById, canReadTask } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/tasks/:id/comments/:commentId/reactions — toggle an emoji
 * reaction ({ emoji }). Returns the updated reactions map.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    const { id, commentId } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (!(await canReadTask(session.sub, task))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const reactions = await toggleCommentReaction(commentId, session.sub, body.emoji);
    return NextResponse.json({ data: reactions });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not react' }, { status: 400 });
  }
}
