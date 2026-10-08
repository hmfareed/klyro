export const dynamic = 'force-dynamic';
import { NextRequest, NextResponse } from 'next/server';
import { CreateProjectInputSchema } from '@klyro/types';
import { checkRateLimit } from '@klyro/core';
import { getSession } from '@/lib/session';
import { createProject, getWorkspaceProjects, getWorkspaceMembership } from '@klyro/core';

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const url = new URL(req.url);
    const result = await getWorkspaceProjects(id, {
      limit: Number(url.searchParams.get('limit')) || 30,
      cursor: url.searchParams.get('cursor') || undefined,
      status: url.searchParams.get('status') || undefined,
    });
    
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch projects' }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    
    // Must be owner/admin/member (if allowed) to create projects
    const membership = await getWorkspaceMembership(id, session.sub);
    if (!membership) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    if (membership.role === 'guest') {
      return NextResponse.json({ error: 'Guests cannot create projects' }, { status: 403 });
    }
    
    const body = await req.json();
    const parsed = CreateProjectInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } }, { status: 422 });
    }
    
    const project = await createProject(id, session.sub, parsed.data);
    return NextResponse.json({ data: project }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to create project' }, { status: 400 });
  }
}
