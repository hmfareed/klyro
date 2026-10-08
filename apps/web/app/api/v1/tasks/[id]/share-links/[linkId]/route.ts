export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { resolveTaskAccess, taskRoleCan, revokeShareLink, getTaskById } from '@klyro/core';
import { getSession } from '@/lib/session';

// Spec §51: revoke an individual link. Existing members keep access.
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; linkId: string }> }
) {
  try {
    const { id, linkId } = await params;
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

    const revoked = await revokeShareLink(linkId);
    if (!revoked) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ data: revoked });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
