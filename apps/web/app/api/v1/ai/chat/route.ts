export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AiChatMessageInputSchema } from '@klyro/types';
import { checkRateLimit, processAiChatMessage, streamAiChatMessage } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/chat
 *
 * Conversational AI entry point. Routes user messages to the appropriate
 * AI service based on detected intent (project summary, blockers, standup,
 * task breakdown, release notes, freeform). Persists the conversation thread.
 *
 * Body: { message, workspaceId, projectId?, conversationId?, stream?: boolean }
 * When stream: true is provided, returns an SSE (text/event-stream) response
 * with real-time token chunks and final metadata.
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

    const wantsStream =
      parsed.data.stream === true ||
      req.nextUrl.searchParams.get('stream') === 'true' ||
      req.headers.get('accept')?.includes('text/event-stream');

    if (wantsStream) {
      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        async start(controller) {
          try {
            await streamAiChatMessage(session.sub, parsed.data, async (event) => {
              controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
            });
            controller.enqueue(encoder.encode('data: [DONE]\n\n'));
            controller.close();
          } catch (err: any) {
            controller.enqueue(
              encoder.encode(
                `data: ${JSON.stringify({ type: 'error', error: err.message || 'Stream error' })}\n\n`
              )
            );
            controller.close();
          }
        },
      });

      return new Response(stream, {
        headers: {
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
        },
      });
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
