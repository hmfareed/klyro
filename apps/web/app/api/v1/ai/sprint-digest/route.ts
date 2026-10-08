export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, generateSprintDigest } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/ai/sprint-digest
 */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:ai.generate:${session.sub}`, 'ai.generate');
    if (!rl.allowed) return NextResponse.json({ error: 'AI generation rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const workspaceId = body.workspaceId;
    const projectId = body.projectId;
    const sprintId = body.sprintId;

    if (!workspaceId) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'workspaceId is required' } },
        { status: 422 }
      );
    }

    const result = await generateSprintDigest(session.sub, workspaceId, projectId, sprintId);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to generate sprint digest' }, { status: 400 });
  }
}

/**
 * GET /api/v1/ai/sprint-digest?workspaceId=...&projectId=...&sprintId=...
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
    const sprintId = searchParams.get('sprintId') || undefined;

    if (!workspaceId) {
      return NextResponse.json({ error: 'workspaceId is required' }, { status: 400 });
    }

    const result = await generateSprintDigest(session.sub, workspaceId, projectId, sprintId);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to generate sprint digest' }, { status: 400 });
  }
}
