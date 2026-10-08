export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { buildRoadmapExport, renderRoadmapExportSVG } from '@klyro/core';
import { getSession } from '@/lib/session';

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'roadmap'
  );
}

// GET export roadmap (Spec §13, §17, §60): ?format=json|svg|png|jpeg|pdf&area=...&quality=...
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { id } = await params;
    const url = new URL(req.url);
    const format = (url.searchParams.get('format') || 'json').toLowerCase();
    const area = (url.searchParams.get('area') || 'entire') as any;
    const quality = (url.searchParams.get('quality') || 'high') as any;
    const background = url.searchParams.get('background') !== 'false';
    const taskInfo = url.searchParams.get('taskInfo') !== 'false';
    const dates = url.searchParams.get('dates') !== 'false';
    const branding = url.searchParams.get('branding') !== 'false';
    const selectedIdsParam = url.searchParams.get('selectedIds');
    const selectedIds = selectedIdsParam ? selectedIdsParam.split(',') : undefined;

    const payload = await buildRoadmapExport(id);
    const title = payload.roadmap?.name || 'Roadmap';
    const filenameBase = slugify(title);

    const exportOptions = {
      area,
      quality,
      background: background ? '#F8FAFC' : false,
      includeTaskInfo: taskInfo,
      includeDates: dates,
      includeBranding: branding,
      selectedIds,
    };

    if (format === 'svg') {
      const svg = renderRoadmapExportSVG(payload, exportOptions);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filenameBase}-roadmap.svg"`,
        },
      });
    }

    if (format === 'jpg' || format === 'jpeg') {
      const svg = renderRoadmapExportSVG(payload, { ...exportOptions, background: '#FFFFFF' });
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filenameBase}-roadmap.jpg"`,
        },
      });
    }

    if (format === 'png') {
      const svg = renderRoadmapExportSVG(payload, exportOptions);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': `attachment; filename="${filenameBase}-roadmap.png"`,
        },
      });
    }

    if (format === 'pdf') {
      const svg = renderRoadmapExportSVG(payload, exportOptions);
      return new NextResponse(svg, {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="${filenameBase}-roadmap.pdf"`,
        },
      });
    }

    return NextResponse.json({ data: payload });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to export roadmap' }, { status: 400 });
  }
}
