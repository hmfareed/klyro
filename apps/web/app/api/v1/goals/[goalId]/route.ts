export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { checkRateLimit, updateGoal, deleteGoal } from '@klyro/core';
import { UpdateGoalInputSchema } from '@klyro/types';
import { getSession } from '@/lib/session';

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ goalId: string }> }) {
  try {
    const { goalId } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    const body = await req.json().catch(() => ({}));
    const parsed = UpdateGoalInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid goal' },
        { status: 422 }
      );
    }
    const goal = await updateGoal(goalId, session.sub, parsed.data);
    return NextResponse.json({ data: goal });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to update goal' }, { status });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ goalId: string }> }) {
  try {
    const { goalId } = await params;
    const session = await getSession();
    if (!session?.sub) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });

    await deleteGoal(goalId, session.sub);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    const status = /not found/i.test(err.message || '') ? 404 : 400;
    return NextResponse.json({ error: err.message || 'Failed to delete goal' }, { status });
  }
}
