import { NextRequest, NextResponse } from 'next/server';
import { AiChatMessageInputSchema } from '@klyro/types';
import { checkRateLimit, processAiChatMessage } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/chat
 *
 * Conversational AI entry point. Routes user messages to the appropriate
 * AI service based on detected intent (project summary, blockers, standup,
 * task breakdown, release notes, freeform). Persists the conversation thread.
 *
 * Body: { message, workspaceId, projectId?, conversationId? }
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Slightly tighter rate limit for chat (streaming-style feel)
    const rl = await checkRateLimit(`rl:ai.chat:${session.sub}`, 'ai.generate');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'AI chat rate limit exceeded. Please wait a moment.' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = AiChatMessageInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const result = await processAiChatMessage(session.sub, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status =
      err.message?.startsWith('Forbidden') ? 403 :
      err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'AI chat failed' }, { status });
  }
}
