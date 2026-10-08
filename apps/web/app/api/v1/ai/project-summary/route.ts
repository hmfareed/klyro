export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AiProjectSummaryInputSchema } from '@klyro/types';
import { checkRateLimit, generateProjectSummary } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/project-summary
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) return NextResponse.json({ error: 'AI generation rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = AiProjectSummaryInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const summary = await generateProjectSummary(session.sub, parsed.data.projectId);
    return NextResponse.json({ data: summary });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : err.message?.includes('not found') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to generate project summary' }, { status });
  }
}
