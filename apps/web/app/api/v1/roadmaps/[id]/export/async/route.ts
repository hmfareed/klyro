export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { queueRoadmapExport } from '@klyro/core';
import { getSession } from '@/lib/session';

// POST /api/v1/roadmaps/[id]/export/async
// Section 13.2 Large Roadmaps: Async background export job queue
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const body = await req.json().catch(() => ({}));

    const format = body.format || 'png';
    const options = {
      quality: body.quality || 'high',
      area: body.area || 'entire',
      background: body.background !== false,
      taskInfo: body.taskInfo !== false,
      dates: body.dates !== false,
      branding: body.branding !== false,
      selectedIds: body.selectedIds,
      viewport: body.viewport,
    };

    const job = await queueRoadmapExport(id, format, options, session.sub);
    return NextResponse.json({ data: job }, { status: 202 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to queue export job' }, { status: 400 });
  }
}
