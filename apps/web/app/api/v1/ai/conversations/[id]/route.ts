export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getAiConversation, deleteAiConversation } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/ai/conversations/[id]
 * Returns a single conversation with all its messages.
 */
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

    const data = await getAiConversation(id, session.sub);
    if (!data) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    return NextResponse.json({ data });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to get conversation' }, { status: 400 });
  }
}

/**
 * DELETE /api/v1/ai/conversations/[id]
 * Deletes a conversation and all its messages.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const deleted = await deleteAiConversation(id, session.sub);
    if (!deleted) {
      return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
    }

    return NextResponse.json({ data: { deleted: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete conversation' }, { status: 400 });
  }
}
