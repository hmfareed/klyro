export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  checkRateLimit,
  listOrganizationMembers,
  addOrganizationMember,
  getOrganizationMembership,
} from '@klyro/core';
import { getSession } from '@/lib/session';

const AddMemberSchema = z.object({
  userId: z.string().min(1, 'User is required'),
  role: z.enum(['owner', 'admin', 'member', 'guest']).default('member'),
});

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
    if (!(await getOrganizationMembership(organizationId, session.sub))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const members = await listOrganizationMembers(organizationId, session.sub);
    return NextResponse.json({ data: members });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load members' }, { status: 400 });
  }
}

/** §3 — add an existing Klyro user to the organization. */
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
    const body = await req.json();
    const parsed = AddMemberSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    if (parsed.data.role === 'owner') {
      return NextResponse.json({ error: 'Use transfer-ownership to change the owner.' }, { status: 400 });
    }

    const result = await addOrganizationMember(
      session.sub,
      organizationId,
      parsed.data.userId,
      parsed.data.role
    );
    return NextResponse.json({ data: result }, { status: result.added ? 201 : 200 });
  } catch (err: any) {
    const status = /not a member|not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to add member' }, { status });
  }
}
