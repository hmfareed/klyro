export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AiSearchInputSchema } from '@klyro/types';
import { checkRateLimit, universalAiSearch } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/search
 * Universal natural language search across Tasks, Meetings, Projects, and Channels.
 * Returns synthesized answer, citations, and ranked results.
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:ai.search:${session.sub}`, 'ai.generate');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'AI search rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = AiSearchInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const result = await universalAiSearch(session.sub, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status =
      err.message?.startsWith('Forbidden') ? 403 :
      err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'AI search failed' }, { status });
  }
}
