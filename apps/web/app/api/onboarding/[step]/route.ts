export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  updateIdentityStep,
  updateSpecializationsStep,
  updateTechStackStep,
  updateProfileStep,
} from '@klyro/core';
import { getSession } from '@/lib/session';

type Ctx = { params: Promise<{ step: string }> };

/**
 * PUT /api/onboarding/identity | specializations | tech-stack | profile
 * Validates on the server, persists to the authenticated user's record,
 * advances onboarding progress. `?skip=1` marks the step complete without
 * overwriting stored values.
 */
export async function PUT(req: NextRequest, ctx: Ctx) {
  try {
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'You must be logged in.' }, { status: 401 });
    }
    const { step } = await ctx.params;
    const url = new URL(req.url);
    const skip = url.searchParams.get('skip') === '1';
    let body: any = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    if (step === 'identity') {
      const result = await updateIdentityStep(session.sub, {
        displayName: body.displayName ?? body.name ?? '',
        username: body.username ?? '',
        avatarUrl: body.avatarUrl ?? body.avatarId ?? '',
      });
      return NextResponse.json({ success: true, ...result });
    }

    if (step === 'specializations') {
      const result = await updateSpecializationsStep(
        session.sub,
        { specializations: body.specializations ?? body.interests ?? [] },
        { markOnly: skip }
      );
      return NextResponse.json({ success: true, ...result });
    }

    if (step === 'tech-stack' || step === 'technologies') {
      const result = await updateTechStackStep(
        session.sub,
        { technologies: body.technologies ?? body.techStack ?? body.skills ?? [] },
        { markOnly: skip }
      );
      return NextResponse.json({ success: true, ...result });
    }

    if (step === 'profile') {
      const result = await updateProfileStep(
        session.sub,
        {
          headline: body.headline ?? '',
          bio: body.bio ?? '',
          location: body.location ?? '',
          website: body.website ?? body.websiteUrl ?? '',
        },
        { markOnly: skip }
      );
      return NextResponse.json({ success: true, ...result });
    }

    return NextResponse.json({ error: 'Unknown onboarding step.' }, { status: 404 });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Unable to save your changes. Please try again.' },
      { status: 400 }
    );
  }
}
