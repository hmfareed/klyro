export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateOrganizationInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  getOrganization,
  updateOrganization,
  deleteOrganization,
  canUpdateOrganization,
  canDeleteOrganization,
  assertAccountPassword,
  recordAuditEvent,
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
    const org = await getOrganization(organizationId, session.sub);
    // §50 — a non-member must not learn the organization exists.
    if (!org || (org as any).forbidden) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ data: org });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load organization' }, { status: 400 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    if (!(await canUpdateOrganization(session.sub, organizationId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = UpdateOrganizationInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const updated = await updateOrganization(session.sub, organizationId, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update organization' }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { organizationId } = await params;
    const org = await getOrganization(organizationId, session.sub);
    if (!org || (org as any).forbidden) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    // §3 — owner only. Admins explicitly cannot delete the organization.
    if (!(await canDeleteOrganization(session.sub, organizationId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional
    }

    const expected = `DELETE ${(org as any).name}`.trim().toUpperCase();
    const input = String(body?.confirmation || '').trim().toUpperCase();
    if (!input) {
      return NextResponse.json(
        { error: `Type '${expected}' to confirm deleting this organization.` },
        { status: 400 }
      );
    }
    if (input !== expected && input !== 'DELETE ORGANIZATION' && input !== 'DELETE') {
      return NextResponse.json(
        { error: `Confirmation text mismatch. Please type '${expected}' to confirm.` },
        { status: 400 }
      );
    }

    // Re-authentication, consistent with the team danger zone (§44).
    try {
      await assertAccountPassword(session.sub, body?.password || '');
    } catch (e: any) {
      return NextResponse.json({ error: e.message || 'Password confirmation is required.' }, { status: 403 });
    }

    await deleteOrganization(session.sub, organizationId);

    await recordAuditEvent({
      userId: session.sub,
      event: 'ORGANIZATION_DELETED',
      actor: {
        userId: session.sub,
        email: session.email,
        ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined,
        userAgent: req.headers.get('user-agent') || undefined,
      },
      target: { type: 'organization', id: organizationId, name: (org as any).name },
      status: 'success',
    });

    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete organization' }, { status: 400 });
  }
}
