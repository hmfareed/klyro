export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { TransferOrganizationOwnershipSchema } from '@klyro/types';
import {
  checkRateLimit,
  transferOrganizationOwnership,
  canTransferOrganizationOwnership,
  assertAccountPassword,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/** §3 — transfer organization ownership. Owner only, re-auth required. */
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
    if (!(await canTransferOrganizationOwnership(session.sub, organizationId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = TransferOrganizationOwnershipSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    try {
      await assertAccountPassword(session.sub, body?.password || '');
    } catch (e: any) {
      return NextResponse.json({ error: e.message || 'Password confirmation is required.' }, { status: 403 });
    }

    const result = await transferOrganizationOwnership(session.sub, organizationId, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to transfer ownership' }, { status: 400 });
  }
}
