export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  canManageOrganizationMembers,
  getOrganizationAdminDashboard,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const { organizationId } = await params;
    const canManage = await canManageOrganizationMembers(session.sub, organizationId);
    if (!canManage) {
      return NextResponse.json({ error: 'Forbidden: Admin access required' }, { status: 403 });
    }

    const dashboard = await getOrganizationAdminDashboard(organizationId);
    return NextResponse.json({ data: dashboard });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
