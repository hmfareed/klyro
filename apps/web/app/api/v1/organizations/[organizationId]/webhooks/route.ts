export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateWebhookInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  assertOrgAdminOrOwner,
  getOrgWebhooks,
  createWebhookSubscription,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const webhooks = await getOrgWebhooks(organizationId);
    return NextResponse.json({ data: webhooks });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const body = await req.json();
    const parsed = CreateWebhookInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.format() }, { status: 400 });
    }

    const webhook = await createWebhookSubscription(organizationId, session.sub, parsed.data);
    return NextResponse.json({ data: webhook }, { status: 201 });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
