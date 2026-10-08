export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateRoadmapItemFromTaskInputSchema } from '@klyro/types';
import { checkRateLimit, createRoadmapItemFromTask } from '@klyro/core';
import { getSession } from '@/lib/session';

// POST place a live task object onto the roadmap canvas (Spec §12)
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    const body = await req.json();
    const parsed = CreateRoadmapItemFromTaskInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const item = await createRoadmapItemFromTask(id, parsed.data.taskId, {
      position: parsed.data.position,
      laneId: parsed.data.laneId,
      frameId: parsed.data.frameId,
    });
    return NextResponse.json({ data: item }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to place task on roadmap' }, { status: 400 });
  }
}
