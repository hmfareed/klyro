export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateWebhookInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  assertOrgAdminOrOwner,
  getWebhookById,
  updateWebhook,
  deleteWebhook,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; webhookId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, webhookId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const webhook = await getWebhookById(webhookId);
    return NextResponse.json({ data: webhook });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; webhookId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, webhookId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const body = await req.json();
    const parsed = UpdateWebhookInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Validation failed', details: parsed.error.format() }, { status: 400 });
    }

    const updated = await updateWebhook(webhookId, session.sub, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; webhookId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, webhookId } = await params;
    await assertOrgAdminOrOwner(session.sub, organizationId);

    const result = await deleteWebhook(webhookId, session.sub);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 500;
    return NextResponse.json({ error: err.message }, { status });
  }
}
