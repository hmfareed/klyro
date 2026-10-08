export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateOrganizationMemberRoleSchema } from '@klyro/types';
import {
  checkRateLimit,
  updateOrganizationMemberRole,
  removeOrganizationMember,
  canManageOrganizationMembers,
} from '@klyro/core';
import { getSession } from '@/lib/session';

/** §3 — change an organization role. Owner is not assignable here. */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; userId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, userId } = await params;
    if (!(await canManageOrganizationMembers(session.sub, organizationId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();

    if (body.status !== undefined) {
      const isSuspended = body.status === 'suspended';
      const { suspendOrganizationMember } = await import('@klyro/core');
      const result = await suspendOrganizationMember(session.sub, organizationId, userId, isSuspended);
      return NextResponse.json({ data: result });
    }

    const parsed = UpdateOrganizationMemberRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const result = await updateOrganizationMemberRole(session.sub, organizationId, userId, parsed.data);
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update member role' }, { status: 400 });
  }
}

/**
 * §3 + people.md offboarding (Flow 4): remove a member, optionally reassigning
 * open tasks and transferring owned projects. Body: { reassignToUserId?, reassignTasks? }.
 * The user and their personal workspace are untouched; comments stay attributed.
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; userId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, userId } = await params;
    if (!(await canManageOrganizationMembers(session.sub, organizationId))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const result = await removeOrganizationMember(session.sub, organizationId, userId, {
      reassignToUserId: typeof body.reassignToUserId === 'string' ? body.reassignToUserId : undefined,
      reassignTasks: body.reassignTasks !== false,
    });
    return NextResponse.json({ data: result });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to remove member' }, { status: 400 });
  }
}
