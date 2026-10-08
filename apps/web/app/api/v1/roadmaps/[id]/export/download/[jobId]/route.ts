export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getRoadmapExportJob } from '@klyro/core';
import { getSession } from '@/lib/session';

// GET /api/v1/roadmaps/[id]/export/download/[jobId]
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string; jobId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id: roadmapId, jobId } = await params;

    const job = await getRoadmapExportJob(jobId);
    if (!job || job.roadmapId !== roadmapId) {
      return NextResponse.json({ error: 'Export job not found' }, { status: 404 });
    }

    if (job.status !== 'completed' || !job.resultData) {
      return NextResponse.json(
        { error: job.error || `Export is still ${job.status} (${job.progress}%)` },
        { status: 400 }
      );
    }

    const mime = job.mimeType || 'image/svg+xml';
    const filename = job.fileName || `roadmap-export.${job.format}`;

    return new NextResponse(job.resultData, {
      headers: {
        'Content-Type': mime,
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to download export file' }, { status: 400 });
  }
}
