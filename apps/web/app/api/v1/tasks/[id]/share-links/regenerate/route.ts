export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { resolveTaskAccess, taskRoleCan, regenerateShareKey, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §50: regenerate — old keys die, existing collaborators keep access.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const access = await resolveTaskAccess(task, session.sub);
    if (!taskRoleCan(access?.role, 'manage')) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const link = await regenerateShareKey(id, session.sub, {
      permission: body.permission || 'view',
      expiresInHours: body.expiresInHours || 0,
      maxUses: body.maxUses || 0,
    });
    return NextResponse.json({ data: link }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
