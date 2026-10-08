export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { leaveTask, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §48: Leave Task — owner must transfer first.
export async function POST(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const task = await getTaskById(id);
    if (!task) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    await leaveTask(id, session.sub);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: err.status || 400 });
  }
}
