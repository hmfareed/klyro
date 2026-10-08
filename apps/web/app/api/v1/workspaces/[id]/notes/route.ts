export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  createNote,
  listWorkspaceNotes,
  getWorkspaceMembership,
} from '@klyro/core';
import { CreateNoteInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

async function guard(id: string, userId: string) {
  const membership = await getWorkspaceMembership(id, userId);
  if (!membership) {
    return NextResponse.json({ error: 'Workspace not found or unauthorized' }, { status: 404 });
  }
  return null;
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const denied = await guard(id, session.sub);
    if (denied) return denied;
    const notes = await listWorkspaceNotes(id, session.sub);
    return NextResponse.json({ data: notes });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load notes' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const denied = await guard(id, session.sub);
    if (denied) return denied;
    const body = await req.json().catch(() => ({}));
    const parsed = CreateNoteInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid note' },
        { status: 422 }
      );
    }
    const note = await createNote(id, session.sub, parsed.data);
    return NextResponse.json({ data: note }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create note' }, { status: 400 });
  }
}
