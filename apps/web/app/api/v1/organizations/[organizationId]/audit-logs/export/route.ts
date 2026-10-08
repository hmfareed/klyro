export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  assertOrgAdminOrOwner,
  exportAuditLogs,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const url = new URL(req.url);
    const format = (url.searchParams.get('format') === 'json' ? 'json' : 'csv') as 'csv' | 'json';
    const event = url.searchParams.get('event') || undefined;
    const status = (url.searchParams.get('status') as any) || undefined;
    const startDate = url.searchParams.get('startDate') || undefined;
    const endDate = url.searchParams.get('endDate') || undefined;
    const search = url.searchParams.get('search') || undefined;

    const exported = await exportAuditLogs(
      {
        organizationId,
        event,
        status,
        startDate,
        endDate,
        search,
      },
      format
    );

    return new NextResponse(exported.data, {
      status: 200,
      headers: {
        'Content-Type': exported.contentType,
        'Content-Disposition': `attachment; filename="${exported.filename}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
