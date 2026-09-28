import { NextRequest, NextResponse } from 'next/server';
import { UpdateWorkspaceInputSchema } from '@klyro/types';
import { checkRateLimit, canReadWorkspace, canUpdateWorkspace, canDeleteWorkspace } from '@klyro/core';
import { getSession } from '@/lib/session';
import { getWorkspaceById, updateWorkspace, deleteWorkspace } from '@klyro/core';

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
    
    // Check authorization via centralized service (§15, §17)
    const allowed = await canReadWorkspace(session.sub, id);
    if (!allowed) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const workspace = await getWorkspaceById(id);
    if (!workspace) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    return NextResponse.json({ data: workspace });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch workspace' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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
    
    // Only owner/admin can update (§17)
    const allowed = await canUpdateWorkspace(session.sub, id);
    if (!allowed) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    const body = await req.json();
    const parsed = UpdateWorkspaceInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message, details: parsed.error.issues } }, { status: 422 });
    }
    
    const updated = await updateWorkspace(id, parsed.data);
    return NextResponse.json({ data: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to update workspace' }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const session = await getSession();
    if (!session?.sub) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    
    // Only owner can delete (§17)
    const allowed = await canDeleteWorkspace(session.sub, id);
    if (!allowed) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    
    await deleteWorkspace(id);
    return NextResponse.json({ data: { success: true } });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to delete workspace' }, { status: 400 });
  }
}

