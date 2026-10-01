import mongoose from 'mongoose';
import { connectDB, Project, ProjectMember, WorkspaceMember } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { createTask } from './taskService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v ?? '');
}
function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}
function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export interface RequestTypeInput {
  name: string;
  description?: string;
  icon?: string;
  taskType?: 'task' | 'bug' | 'feature' | 'chore';
  priority?: string;
}

function shape(rt: any) {
  const j = toJSON(rt);
  return {
    id: j.id || toId(j._id),
    name: j.name,
    description: j.description || '',
    icon: j.icon || 'help',
    taskType: j.taskType || 'task',
    priority: j.priority || 'medium',
    createdAt: j.createdAt || null,
  };
}

async function loadProject(projectId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(projectId)) return null;
    const p = await Project.findById(projectId).lean();
    return p ? toJSON(p) : null;
  }
  return devStore.projects.get(projectId) || null;
}

/** Anyone who can read the project (member, workspace member, or public). */
async function canRead(project: any, userId: string): Promise<boolean> {
  if (!project) return false;
  if (project.visibility === 'public') return true;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const pid = project._id || project.id;
    const [pm, wm] = await Promise.all([
      ProjectMember.findOne({ projectId: oid(toId(pid)), userId: oid(userId) }).lean(),
      WorkspaceMember.findOne({ workspaceId: oid(toId(project.workspaceId)), userId: oid(userId) }).lean(),
    ]);
    return Boolean(pm || wm);
  }
  const pid = toId(project._id || project.id);
  for (const pm of devStore.projectMembers.values()) {
    if (toId((pm as any).projectId) === pid && toId((pm as any).userId) === userId) return true;
  }
  for (const wm of devStore.workspaceMembers.values()) {
    if (toId((wm as any).workspaceId) === toId(project.workspaceId) && toId((wm as any).userId) === userId) return true;
  }
  return false;
}

/** Manage request types: workspace owner/admin or project owner/maintainer. */
async function canManage(project: any, userId: string): Promise<boolean> {
  if (!project) return false;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const pid = project._id || project.id;
    const [pm, wm] = await Promise.all([
      ProjectMember.findOne({ projectId: oid(toId(pid)), userId: oid(userId) }).lean(),
      WorkspaceMember.findOne({ workspaceId: oid(toId(project.workspaceId)), userId: oid(userId) }).lean(),
    ]);
    const prole = (pm as any)?.role;
    const wrole = (wm as any)?.role;
    return (
      prole === 'owner' ||
      prole === 'maintainer' ||
      wrole === 'owner' ||
      wrole === 'admin' ||
      toId(project.ownerId) === userId
    );
  }
  const pid = toId(project._id || project.id);
  for (const pm of devStore.projectMembers.values()) {
    if (toId((pm as any).projectId) === pid && toId((pm as any).userId) === userId) {
      const r = (pm as any).role;
      if (r === 'owner' || r === 'maintainer') return true;
    }
  }
  for (const wm of devStore.workspaceMembers.values()) {
    if (toId((wm as any).workspaceId) === toId(project.workspaceId) && toId((wm as any).userId) === userId) {
      const r = (wm as any).role;
      if (r === 'owner' || r === 'admin') return true;
    }
  }
  return toId(project.ownerId) === userId;
}

export async function getProjectRequestTypes(projectId: string, viewerId: string) {
  const project = await loadProject(projectId);
  if (!project || !(await canRead(project, viewerId))) throw new Error('Not found');
  return ((project as any).requestTypes || []).map(shape);
}

export async function createProjectRequestType(actorId: string, projectId: string, input: RequestTypeInput) {
  const project = await loadProject(projectId);
  if (!project || !(await canManage(project, actorId))) throw new Error('Not found');
  const rt = {
    id: `rt_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    name: input.name.trim(),
    description: (input.description || '').trim().slice(0, 500),
    icon: input.icon || 'help',
    taskType: input.taskType || 'task',
    priority: input.priority || 'medium',
    createdBy: actorId,
    createdAt: new Date(),
  };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Project.updateOne({ _id: oid(projectId) }, { $push: { requestTypes: { ...rt, createdBy: oid(actorId) } } });
  } else {
    const stored = devStore.projects.get(projectId);
    if (!stored) throw new Error('Not found');
    stored.requestTypes = [...(stored.requestTypes || []), rt];
    stored.updatedAt = new Date();
    devStore.projects.set(projectId, stored);
  }
  return shape(rt);
}

export async function updateProjectRequestType(
  actorId: string,
  projectId: string,
  typeId: string,
  input: Partial<RequestTypeInput>
) {
  const project = await loadProject(projectId);
  if (!project || !(await canManage(project, actorId))) throw new Error('Not found');
  const list = (project as any).requestTypes || [];
  const idx = list.findIndex((r: any) => toId(r.id) === typeId);
  if (idx < 0) throw new Error('Not found');
  const next = {
    ...list[idx],
    ...(input.name !== undefined ? { name: input.name.trim() } : {}),
    ...(input.description !== undefined ? { description: input.description.trim().slice(0, 500) } : {}),
    ...(input.icon !== undefined ? { icon: input.icon } : {}),
    ...(input.taskType !== undefined ? { taskType: input.taskType } : {}),
    ...(input.priority !== undefined ? { priority: input.priority } : {}),
  };
  if (!next.name) throw new Error('Request type name is required');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Project.updateOne(
      { _id: oid(projectId), 'requestTypes.id': typeId },
      {
        $set: {
          'requestTypes.$.name': next.name,
          'requestTypes.$.description': next.description,
          'requestTypes.$.icon': next.icon,
          'requestTypes.$.taskType': next.taskType,
          'requestTypes.$.priority': next.priority,
        },
      }
    );
  } else {
    const stored = devStore.projects.get(projectId);
    if (!stored) throw new Error('Not found');
    stored.requestTypes = (stored.requestTypes || []).map((r: any) => (toId(r.id) === typeId ? next : r));
    stored.updatedAt = new Date();
    devStore.projects.set(projectId, stored);
  }
  return shape(next);
}

export async function deleteProjectRequestType(actorId: string, projectId: string, typeId: string) {
  const project = await loadProject(projectId);
  if (!project || !(await canManage(project, actorId))) throw new Error('Not found');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Project.updateOne({ _id: oid(projectId) }, { $pull: { requestTypes: { id: typeId } } });
  } else {
    const stored = devStore.projects.get(projectId);
    if (!stored) throw new Error('Not found');
    stored.requestTypes = (stored.requestTypes || []).filter((r: any) => toId(r.id) !== typeId);
    stored.updatedAt = new Date();
    devStore.projects.set(projectId, stored);
  }
  return { success: true };
}

/**
 * Portal submission: applies the request type's defaults and creates the
 * task with the submitter as reporter. Agents triage it in Queues.
 */
export async function submitProjectRequest(
  actorId: string,
  projectId: string,
  input: { requestTypeId?: string; title: string; description?: string; priority?: string }
) {
  const project = await loadProject(projectId);
  if (!project || !(await canRead(project, actorId))) throw new Error('Not found');
  const list = (project as any).requestTypes || [];
  const rt = input.requestTypeId ? list.find((r: any) => toId(r.id) === input.requestTypeId) : null;
  if (input.requestTypeId && !rt) throw new Error('Not found');
  const wsId = toId(project.workspaceId);
  if (!wsId) throw new Error('Project has no workspace');
  const task = await createTask(projectId, wsId, actorId, {
    title: input.title.trim(),
    description: input.description || '',
    type: (rt?.taskType as any) || 'task',
    status: 'todo',
    priority: (input.priority as any) || rt?.priority || 'medium',
    assigneeIds: [],
    labelIds: [],
  } as any);
  return toJSON(task);
}
