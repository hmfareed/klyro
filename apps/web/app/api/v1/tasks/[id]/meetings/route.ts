export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getTaskById,
  canReadTask,
  canUpdateTask,
  listTaskMeetings,
  linkTaskToMeeting,
  getMeetingById,
} from '@klyro/core';
import { getSession } from '@/lib/session';

async function gate(taskId: string, userId: string, write: boolean) {
  const task = await getTaskById(taskId);
  if (!task) return { error: 'Not found' as const, status: 404 };
  const ok = write ? await canUpdateTask(userId, task) : await canReadTask(userId, task);
  if (!ok) return { error: 'Not found' as const, status: 404 };
  return { task };
}

/** GET /api/v1/tasks/:id/meetings — meetings connected to this work item. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }
    const g = await gate(id, session.sub, false);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const meetings = await listTaskMeetings(id);
    return NextResponse.json({ data: meetings });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load meetings' }, { status: 500 });
  }
}

/** POST /api/v1/tasks/:id/meetings — link via { meetingId, text? }. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }
    const g = await gate(id, session.sub, true);
    if ('error' in g) return NextResponse.json({ error: g.error }, { status: g.status });
    const body = await req.json();
    if (!body.meetingId) {
      return NextResponse.json({ error: 'meetingId is required' }, { status: 422 });
    }
    const meeting = await getMeetingById(body.meetingId);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }
    const task = (g as any).task;
    const taskWs = task.workspaceId?.toString?.() || String(task.workspaceId || '');
    const meetingWs =
      (meeting as any).workspaceId?.toString?.() || String((meeting as any).workspaceId || '');
    if (taskWs && meetingWs && taskWs !== meetingWs) {
      return NextResponse.json(
        { error: 'Meetings can only link within the same workspace.' },
        { status: 400 }
      );
    }
    const updated = await linkTaskToMeeting(
      body.meetingId,
      id,
      body.text || `${task.key || 'Task'}: ${task.title || ''}`
    );
    return NextResponse.json({ data: updated }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Could not link meeting' }, { status: 400 });
  }
}
