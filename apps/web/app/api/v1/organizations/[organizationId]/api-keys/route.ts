export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateApiKeyInputSchema } from '@klyro/types';
import { checkRateLimit, createApiKey, listApiKeys } from '@klyro/core';
import { getSession } from '@/lib/session';

/**
 * GET /api/v1/organizations/[organizationId]/api-keys
 * Lists all API keys for an organization. Caller must be owner or admin.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:apiKey.manage:${session.sub}`, 'apiKey.manage');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    const keys = await listApiKeys(session.sub, organizationId);
    return NextResponse.json({ data: keys });
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to list API keys' }, { status });
  }
}

/**
 * POST /api/v1/organizations/[organizationId]/api-keys
 * Creates a new API key. Returns the raw key ONCE — it is never retrievable again.
 * Caller must be owner or admin.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ organizationId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const rl = await checkRateLimit(`rl:apiKey.manage:${session.sub}`, 'apiKey.manage');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { organizationId } = await params;
    const body = await req.json();

    const parsed = CreateApiKeyInputSchema.safeParse(body);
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

    const result = await createApiKey(session.sub, organizationId, parsed.data);

    // 201 Created — the rawKey field will not be available on subsequent GET requests
    return NextResponse.json(
      {
        data: result,
        meta: {
          warning:
            'Store the rawKey securely — it will NOT be shown again. ' +
            'If lost, revoke this key and create a new one.',
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to create API key' }, { status });
  }
}
