export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, updateMeeting, addAgendaItem, toggleAgendaItem, addActionItem, convertActionItemToTask } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * PATCH /api/v1/meetings/[id]/notes
 */
export async function PATCH(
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

    if (body.action === 'add-agenda') {
      const updated = await addAgendaItem(id, body.text);
      return NextResponse.json({ data: updated });
    } else if (body.action === 'toggle-agenda') {
      const updated = await toggleAgendaItem(id, body.agendaId);
      return NextResponse.json({ data: updated });
    } else if (body.action === 'add-action-item') {
      const updated = await addActionItem(id, body.text, body.assigneeId, body.dueDate);
      return NextResponse.json({ data: updated });
    } else if (body.action === 'convert-to-task') {
      const result = await convertActionItemToTask(id, body.actionItemId, body.projectId, session.sub);
      return NextResponse.json({ data: result });
    } else if (body.notes !== undefined) {
      const updated = await updateMeeting(id, { notes: body.notes });
      return NextResponse.json({ data: updated });
    }

    return NextResponse.json({ error: 'No valid action specified' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update meeting notes' }, { status: 400 });
  }
}
