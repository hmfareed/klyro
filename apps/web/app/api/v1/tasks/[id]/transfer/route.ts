export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TransferTaskOwnershipInputSchema } from '@klyro/types';
import { resolveTaskAccess, taskRoleCan, transferTaskOwnership, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §11, §23: transfer ownership — owner only.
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

    const body = await req.json();
    const parsed = TransferTaskOwnershipInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const updated = await transferTaskOwnership(id, parsed.data.newOwnerId);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
