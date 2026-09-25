import { NextRequest, NextResponse } from 'next/server';
import { buildRoadmapExport, renderRoadmapExportSVG } from '@klyro/core';
import { getSession } from '@/lib/session';

// GET export roadmap (Spec §17, §60): ?format=json|svg
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const format = new URL(req.url).searchParams.get('format') || 'json';
    const payload = await buildRoadmapExport(id);
    if (format === 'svg') {
      const svg = renderRoadmapExportSVG(payload);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml',
          'Content-Disposition': `attachment; filename="${payload.roadmap?.name || 'roadmap'}.svg"`,
        },
      });
    }
    return NextResponse.json({ data: payload });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to export roadmap' }, { status: 400 });
  }
}
