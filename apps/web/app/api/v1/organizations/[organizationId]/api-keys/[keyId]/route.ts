export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, getApiKey, revokeApiKey } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/organizations/[organizationId]/api-keys/[keyId]
 * Returns metadata for a single API key. Never returns the keyHash.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; keyId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:apiKey.manage:${session.sub}`, 'apiKey.manage');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, keyId } = await params;
    const key = await getApiKey(session.sub, organizationId, keyId);
    return NextResponse.json({ data: key });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : err.message === 'API key not found.' ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to get API key' }, { status });
  }
}

/**
 * DELETE /api/v1/organizations/[organizationId]/api-keys/[keyId]
 * Revokes an API key immediately. The key record is kept for audit purposes
 * but will fail verification on any subsequent request.
 * Caller must be org owner or admin.
 */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string; keyId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:apiKey.manage:${session.sub}`, 'apiKey.manage');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId, keyId } = await params;
    const revoked = await revokeApiKey(session.sub, organizationId, keyId);
    return NextResponse.json({ data: revoked });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to revoke API key' }, { status });
  }
}
