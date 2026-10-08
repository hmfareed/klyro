export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AiWritingAssistantInputSchema } from '@klyro/types';
import { checkRateLimit, assistWritingWithAi } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/writing-assistant
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) return NextResponse.json({ error: 'AI rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = AiWritingAssistantInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const result = await assistWritingWithAi(session.sub, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to assist writing' }, { status: 400 });
  }
}
