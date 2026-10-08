export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { UpdateProfileInputSchema } from '@klyro/types';
import { checkRateLimit, updateMyProfile, getProfileByUsername, touchLastActive } from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(_req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const profile = await getProfileByUsername(session.sub, 'me');
    if (!profile) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    void touchLastActive(session.sub);

    return NextResponse.json({ data: profile });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to load profile' }, { status: 500 });
  }
}


export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const body = await req.json();
    const parsed = UpdateProfileInputSchema.safeParse(body);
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

    const profile = await updateMyProfile(session.sub, parsed.data);
    return NextResponse.json({ data: profile });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update profile' }, { status: 400 });
  }
}
