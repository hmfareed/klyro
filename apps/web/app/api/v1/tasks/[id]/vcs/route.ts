export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canReadTask,
  canUpdateTask,
  getTaskById,
  getTaskVcsInfo,
  addBranchToTask,
  addPullRequestToTask,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (!(await canReadTask(session.sub, task))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const vcsInfo = await getTaskVcsInfo(id);
    return NextResponse.json({ data: vcsInfo });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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

    const task = await getTaskById(id);
    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (!(await canUpdateTask(session.sub, task))) {
      return NextResponse.json({ error: 'Forbidden: Cannot edit this task' }, { status: 403 });
    }

    const body = await req.json();
    const { type } = body;

    if (type === 'branch') {
      if (!body.name) {
        return NextResponse.json({ error: 'Branch name is required' }, { status: 400 });
      }
      const branch = await addBranchToTask(id, { name: body.name, url: body.url });
      return NextResponse.json({ data: branch }, { status: 201 });
    }

    if (type === 'pr') {
      if (!body.number || !body.title || !body.url) {
        return NextResponse.json({ error: 'PR number, title, and url are required' }, { status: 400 });
      }
      const pr = await addPullRequestToTask(id, {
        number: Number(body.number),
        title: String(body.title),
        url: String(body.url),
        state: body.state || 'open',
        checksStatus: body.checksStatus || 'pending',
        branch: body.branch || 'main',
      });
      return NextResponse.json({ data: pr }, { status: 201 });
    }

    return NextResponse.json({ error: 'Invalid vcs type (expected "branch" or "pr")' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

