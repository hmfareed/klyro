export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateTaskShareLinkInputSchema } from '@klyro/types';
import { checkRateLimit, resolveTaskAccess, taskRoleCan, createTaskShareLink, listTaskShareLinks, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §14-16: Share — list active links + generate KLY-TASK-XXXXXX keys.
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const access = await resolveTaskAccess(task, session.sub);
    if (!taskRoleCan(access?.role, 'view')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const links = await listTaskShareLinks(id);
    return NextResponse.json({ data: links });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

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

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    // Only editors+ can mint share keys; only owner can mint edit keys.
    const access = await resolveTaskAccess(task, session.sub);
    if (!taskRoleCan(access?.role, 'edit')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const parsed = CreateTaskShareLinkInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }
    if (parsed.data.permission === 'edit' && access?.role !== 'owner') {
      return NextResponse.json({ error: 'Only the owner can create edit keys' }, { status: 403 });
    }

    const link = await createTaskShareLink(id, session.sub, parsed.data);
    return NextResponse.json({ data: link }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
