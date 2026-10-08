export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  assertOrgAdminOrOwner,
  redeliverWebhook,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; webhookId: string; deliveryId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, deliveryId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const redelivered = await redeliverWebhook(deliveryId, session.sub);
    return NextResponse.json({ data: redelivered });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
