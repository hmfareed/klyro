export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateOrganizationInputSchema } from '@klyro/types';
import { checkRateLimit, createOrganization, listMyOrganizations } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §62 — organizations the viewer belongs to (the switcher). */
export async function GET() {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    const organizations = await listMyOrganizations(session.sub);
    return NextResponse.json({ data: organizations });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load organizations' }, { status: 400 });
  }
}

/** §2/§60 — create an organization; the creator becomes its owner. */
export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json();
    const parsed = CreateOrganizationInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const org = await createOrganization(session.sub, parsed.data);
    return NextResponse.json({ data: org }, { status: 201 });
  } catch (err: any) {
    const msg = err.message || 'Failed to create organization';
    if (/Personal accounts are solo-only/i.test(msg)) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
