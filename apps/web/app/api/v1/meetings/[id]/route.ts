export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateMeetingInputSchema } from '@klyro/types';
import { checkRateLimit, getMeetingById, updateMeeting, deleteMeeting, canReadMeeting, canManageMeeting } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const meeting = await getMeetingById(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check authorization via centralized service (§15, §17)
    if (!(await canReadMeeting(session.sub, meeting))) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    return NextResponse.json({ data: meeting });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to fetch meeting' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json(
        { error: 'Rate limit exceeded' },
        { status: 429, headers: { 'Retry-After': String(Math.ceil(rl.resetMs / 1000)) } }
      );
    }

    const meeting = await getMeetingById(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check authorization: only host or workspace admin/owner can update (§17)
    if (!(await canManageMeeting(session.sub, meeting))) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    const body = await req.json();
    const parsed = UpdateMeetingInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } },
        { status: 422 }
      );
    }

    const updated = await updateMeeting(id, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to update meeting' },
      { status: 400 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const meeting = await getMeetingById(id);
    if (!meeting) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    // Check authorization: only host or workspace admin/owner can delete (§17)
    if (!(await canManageMeeting(session.sub, meeting))) {
      return NextResponse.json({ error: 'Meeting not found' }, { status: 404 });
    }

    await deleteMeeting(id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to delete meeting' },
      { status: 500 }
    );
  }
}

