export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { getRoadmapExportJob } from '@klyro/core';
import { getSession } from '@/lib/session';

// GET /api/v1/roadmaps/[id]/export/status/[jobId]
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

    return NextResponse.json({
      data: {
        id: job.id,
        roadmapId: job.roadmapId,
        status: job.status,
        progress: job.progress,
        format: job.format,
        downloadUrl: job.downloadUrl,
        fileName: job.fileName,
        error: job.error,
        createdAt: job.createdAt,
        completedAt: job.completedAt,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to check export job status' }, { status: 400 });
  }
}
