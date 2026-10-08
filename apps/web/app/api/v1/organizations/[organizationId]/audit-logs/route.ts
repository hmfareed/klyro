export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  assertOrgAdminOrOwner,
  queryAuditLogs,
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
    const event = url.searchParams.get('event') || undefined;
    const status = (url.searchParams.get('status') as any) || undefined;
    const startDate = url.searchParams.get('startDate') || undefined;
    const endDate = url.searchParams.get('endDate') || undefined;
    const search = url.searchParams.get('search') || undefined;
    const page = parseInt(url.searchParams.get('page') || '1', 10);
    const limit = parseInt(url.searchParams.get('limit') || '50', 10);

    const result = await queryAuditLogs({
      organizationId,
      event,
      status,
      startDate,
      endDate,
      search,
      page,
      limit,
    });

    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
