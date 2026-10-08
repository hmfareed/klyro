export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, verifyDomainOwnership } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * POST /api/v1/organizations/[organizationId]/sso/verify-domain
 * Triggers automated DNS TXT validation to verify enterprise domain ownership.
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    const result = await verifyDomainOwnership(session.sub, organizationId);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Domain verification failed' }, { status });
  }
}
