export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { InviteToTeamInputSchema } from '@klyro/types';
import { checkRateLimit, inviteToTeam, listOutgoingTeamInvitations } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { teamId } = await params;
    const invitations = await listOutgoingTeamInvitations(session.sub, teamId);
    return NextResponse.json({ data: invitations });
  } catch (err: any) {
    const status = /Only team owners/i.test(err.message || '') ? 403 : 400;
    return NextResponse.json({ error: err.message || 'Failed to load invitations' }, { status });
  }
}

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
    const body = await req.json();
    const parsed = InviteToTeamInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }
    const invitation = await inviteToTeam(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: invitation }, { status: 201 });
  } catch (err: any) {
    const msg = err.message || 'Failed to send invitation';
    const status = /Only team owners/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
