export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AiConversationListInputSchema } from '@klyro/types';
import { listAiConversations } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/ai/conversations?workspaceId=...&projectId=...&limit=20
 * Returns the user's recent AI conversation threads.
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const parsed = AiConversationListInputSchema.safeParse({
      workspaceId: searchParams.get('workspaceId') || undefined,
      projectId: searchParams.get('projectId') || undefined,
      limit: Number(searchParams.get('limit') || 20),
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const conversations = await listAiConversations(
      session.sub,
      parsed.data.workspaceId,
      parsed.data.projectId,
      parsed.data.limit
    );

    return NextResponse.json({ data: conversations });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to list conversations' }, { status: 400 });
  }
}
