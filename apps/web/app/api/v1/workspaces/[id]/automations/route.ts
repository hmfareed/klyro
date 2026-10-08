export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import {
  checkRateLimit,
  getWorkspaceMembership,
  getRules,
  createRule,
} from '@klyro/core';
import { getSession } from '@/lib/session';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.read:${session.sub}`, 'api.read');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const membership = await getWorkspaceMembership(id, session.sub);
    if (!membership) {
      return NextResponse.json({ error: 'Workspace not found or unauthorized' }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId') || undefined;
    const trigger = searchParams.get('trigger') || undefined;
    const enabledParam = searchParams.get('enabled');
    const enabled = enabledParam !== null ? enabledParam === 'true' : undefined;

    const rules = await getRules(id, { projectId, trigger, enabled });
    return NextResponse.json({ data: rules });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rl = await checkRateLimit(`rl:api.write:${session.sub}`, 'api.write');
    if (!rl.allowed) {
      return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
    }

    const membership = await getWorkspaceMembership(id, session.sub);
    if (!membership) {
      return NextResponse.json({ error: 'Workspace not found or unauthorized' }, { status: 404 });
    }

    const body = await req.json();
    if (!body.name || !body.trigger || !Array.isArray(body.actions)) {
      return NextResponse.json(
        { error: 'Missing required fields: name, trigger, and actions are required' },
        { status: 400 }
      );
    }

    const rule = await createRule(
      id,
      {
        name: body.name,
        description: body.description,
        projectId: body.projectId || undefined,
        trigger: body.trigger,
        conditions: body.conditions || [],
        actions: body.actions,
        enabled: body.enabled !== undefined ? body.enabled : true,
      },
      session.sub
    );

    return NextResponse.json({ data: rule }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
