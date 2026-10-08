export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateSsoConfigInputSchema } from '@klyro/types';
import { checkRateLimit, getSsoConfig, updateSsoConfig } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/organizations/[organizationId]/sso
 */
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
    const config = await getSsoConfig(session.sub, organizationId);
    return NextResponse.json({ data: config });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to get SSO configuration' }, { status });
  }
}

/**
 * PATCH /api/v1/organizations/[organizationId]/sso
 */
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
    const body = await req.json();
    const parsed = UpdateSsoConfigInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message,
            details: parsed.error.issues,
          },
        },
        { status: 422 }
      );
    }

    const updated = await updateSsoConfig(session.sub, organizationId, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to update SSO configuration' }, { status });
  }
}
