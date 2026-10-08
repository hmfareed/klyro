export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { ConvertRoadmapItemToTaskInputSchema } from '@klyro/types';
import { checkRateLimit, convertRoadmapItemToTask } from '@klyro/core';
import { getSession } from '@/lib/session';

// POST convert a canvas/roadmap object into a real task (Spec §11)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; itemId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { itemId } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    const body = await req.json();
    const parsed = ConvertRoadmapItemToTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const task = await convertRoadmapItemToTask(itemId, parsed.data.projectId, session.sub, parsed.data.title);
    return NextResponse.json({ data: task }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to convert to task' }, { status: 400 });
  }
}
