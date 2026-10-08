export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateTeamInputSchema } from '@klyro/types';
import {
  checkRateLimit,
  getTeam,
  updateTeam,
  deleteTeam,
  canUpdateTeam,
  canDeleteTeam,
} from '@klyro/core';
import { getSession } from '@/lib/session';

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
    const team = await getTeam(teamId, session.sub);
    // §74 — a denied viewer must not be able to learn that the team exists.
    if (!team || (team as any).forbidden) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ data: team });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load team' }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const { teamId } = await params;
    const current = await getTeam(teamId, session.sub);
    if (!current || (current as any).forbidden) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    // §21/§54 — owner or admin only.
    if (!(await canUpdateTeam(session.sub, current))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = UpdateTeamInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const updated = await updateTeam(session.sub, teamId, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update team' }, { status: 400 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ teamId: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { teamId } = await params;
    const current = await getTeam(teamId, session.sub);
    if (!current || (current as any).forbidden) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    // §44 — owner only. Admins cannot delete a team.
    if (!(await canDeleteTeam(session.sub, current))) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {
      // Body is optional
    }

    // §44 typed confirmation.
    const expected = `DELETE ${(current as any).name}`.trim().toUpperCase();
    const input = String(body?.confirmation || '').trim().toUpperCase();
    if (!input) {
      return NextResponse.json(
        { error: `Type '${expected}' to confirm deleting this team.` },
        { status: 400 }
      );
    }
    if (input !== expected && input !== 'DELETE TEAM' && input !== 'DELETE') {
      return NextResponse.json(
        { error: `Confirmation text mismatch. Please type '${expected}' to confirm.` },
        { status: 400 }
      );
    }

    // §44/§22 — re-authentication. Mandatory whenever the account has a
    // password; assertAccountPassword refuses rather than silently passing
    // when no password is supplied or none is on file.
    const { assertAccountPassword, recordAuditEvent } = await import('@klyro/core');
    await assertAccountPassword(session.sub, body?.password || '');

    await deleteTeam(session.sub, teamId);

    await recordAuditEvent({
      userId: session.sub,
      workspaceId: (current as any).workspaceId,
      event: 'TEAM_DELETED',
      actor: {
        userId: session.sub,
        email: session.email,
        ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || undefined,
        userAgent: req.headers.get('user-agent') || undefined,
      },
      target: { type: 'team', id: teamId, name: (current as any).name },
      status: 'success',
    });

    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    const msg = err.message || 'Failed to delete team';
    const status = /password/i.test(msg) ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
