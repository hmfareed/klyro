export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { AiStandupInputSchema } from '@klyro/types';
import { checkRateLimit, generateDailyStandup } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/standup
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) return NextResponse.json({ error: 'AI generation rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = AiStandupInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message } },
        { status: 422 }
      );
    }

    const result = await generateDailyStandup(
      session.sub,
      parsed.data.workspaceId,
      parsed.data.projectId,
      {
        scope: parsed.data.scope,
        sprintId: parsed.data.sprintId,
        timeframeDays: parsed.data.timeframeDays,
      }
    );
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to generate standup' }, { status: 400 });
  }
}

/**
 * GET /api/v1/ai/standup?workspaceId=...&projectId=...&scope=...
 */
export async function GET(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) return NextResponse.json({ error: 'AI generation rate limit exceeded' }, { status: 429 });

    const searchParams = req.nextUrl.searchParams;
    const workspaceId = searchParams.get('workspaceId');
    const projectId = searchParams.get('projectId') || undefined;
    const scope = (searchParams.get('scope') as any) || 'user';
    const sprintId = searchParams.get('sprintId') || undefined;

    if (!workspaceId) {
      return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
    }

    const result = await generateDailyStandup(session.sub, workspaceId, projectId, {
      scope,
      sprintId,
    });
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to generate standup' }, { status: 400 });
  }
}
