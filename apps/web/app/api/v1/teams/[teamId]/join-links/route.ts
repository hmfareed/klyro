export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateTeamJoinLinkSchema } from '@klyro/types';
import { checkRateLimit, createTeamJoinLink, listTeamJoinLinks } from '@klyro/core';
import { getSession } from '@/lib/session';

/** §24 — list a team's join links. The token is never retrievable. */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const links = await listTeamJoinLinks(session.sub, teamId);
    return NextResponse.json({ data: links });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load join links' }, { status });
  }
}

/** §20 — create a shareable link. The raw token is returned exactly once. */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional; defaults are DIRECT + member + never-expiry
    }
    const parsed = CreateTeamJoinLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const link = await createTeamJoinLink(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: link }, { status: 201 });
  } catch (err: any) {
    const status = /only team owners/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to create join link' }, { status });
  }
}
