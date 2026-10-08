export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, updateNote, deleteNote, convertNoteToTask } from '@klyro/core';
import { UpdateNoteInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ noteId: string }> }) {
  try {
    const { noteId } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json().catch(() => ({}));

    // Triage action: convert the note into a standalone personal task.
    if (body?.action === 'convert') {
      const wsId = String(body.workspaceId || '');
      if (!wsId) return NextResponse.json({ error: 'workspaceId is required' }, { status: 422 });
      const result = await convertNoteToTask(noteId, session.sub, wsId);
      return NextResponse.json({ data: result });
    }

    const parsed = UpdateNoteInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid note' },
        { status: 422 }
      );
    }
    const note = await updateNote(noteId, session.sub, parsed.data);
    return NextResponse.json({ data: note });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to update note' }, { status });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ noteId: string }> }) {
  try {
    const { noteId } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    await deleteNote(noteId, session.sub);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to delete note' }, { status });
  }
}
