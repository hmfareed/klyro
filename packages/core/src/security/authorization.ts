import mongoose from 'mongoose';
import { connectDB, Task, Project, Meeting, Workspace, WorkspaceMember, ProjectMember } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { getWorkspaceMembership } from '../services/workspaceService';
import { getProjectMembership } from '../services/projectService';
import { resolveTaskAccess, taskRoleCan } from '../services/taskSharingService';

export class AuthorizationError extends Error {
  statusCode: number;
  constructor(message = 'Access denied', statusCode = 403) {
    super(message);
    this.name = 'AuthorizationError';
    this.statusCode = statusCode;
  }
}

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

// ─── 1. Workspace Permissions (§17) ──────────────────────────────────────────

export async function canReadWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  if (!userId || !workspaceId) return false;
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active');
}

export async function canUpdateWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  if (!userId || !workspaceId) return false;
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role));
}

export async function canDeleteWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  if (!userId || !workspaceId) return false;
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && wm.role === 'owner');
}

export async function canManageMembers(userId: string, workspaceId: string): Promise<boolean> {
  return canUpdateWorkspace(userId, workspaceId);
}

export async function canManageIntegrations(userId: string, workspaceId: string): Promise<boolean> {
  return canUpdateWorkspace(userId, workspaceId);
}

export async function canExportData(userId: string, workspaceId: string): Promise<boolean> {
  return canUpdateWorkspace(userId, workspaceId);
}

// ─── 2. Project Permissions (§17) ────────────────────────────────────────────

export async function canReadProject(userId: string, project: any): Promise<boolean> {
  if (!project) return false;
  if (project.visibility === 'public') return true;

  const projectId = toId(project._id || project.id);
  const workspaceId = toId(project.workspaceId);

  // Check project membership first
  const pm = await getProjectMembership(projectId, userId);
  if (pm && pm.status === 'active') return true;

  // Check workspace membership
  const wm = await getWorkspaceMembership(workspaceId, userId);
  if (!wm || wm.status !== 'active') return false;

  // Workspace owner / admin can view all projects in workspace
  if (['owner', 'admin'].includes(wm.role)) return true;

  // Workspace members can view workspace-visible projects
  if (project.visibility === 'workspace' && wm.role === 'member') return true;

  return false;
}

export async function canUpdateProject(userId: string, project: any): Promise<boolean> {
  if (!project) return false;
  const projectId = toId(project._id || project.id);
  const workspaceId = toId(project.workspaceId);

  // Project owner or maintainer
  const pm = await getProjectMembership(projectId, userId);
  if (pm && pm.status === 'active' && ['owner', 'maintainer'].includes(pm.role)) return true;

  // Workspace owner or admin
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role));
}

export async function canDeleteProject(userId: string, project: any): Promise<boolean> {
  if (!project) return false;
  const projectId = toId(project._id || project.id);
  const workspaceId = toId(project.workspaceId);

  // Project owner
  const pm = await getProjectMembership(projectId, userId);
  if (pm && pm.status === 'active' && pm.role === 'owner') return true;

  // Workspace owner
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && wm.role === 'owner');
}

// ─── 3. Task Permissions (§15, §17) ──────────────────────────────────────────

export async function canReadTask(userId: string, task: any): Promise<boolean> {
  if (!task) return false;
  const taskId = toId(task._id || task.id);
  const workspaceId = toId(task.workspaceId);
  const projectId = task.projectId ? toId(task.projectId) : null;

  // 1. Task owner
  if (toId(task.ownerId) === userId || toId(task.reporterId) === userId) return true;

  // 2. Direct TaskAccess row (via sharing or explicit grant)
  const access = await resolveTaskAccess(task, userId);
  if (access && taskRoleCan(access.role, 'view')) return true;

  // 3. Project-level access
  if (projectId) {
    const pm = await getProjectMembership(projectId, userId);
    if (pm && pm.status === 'active') return true;
  }

  // 4. Workspace owner / admin
  const wm = await getWorkspaceMembership(workspaceId, userId);
  if (wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role)) return true;

  return false;
}

export async function canCreateTask(
  userId: string,
  workspaceId: string,
  projectId?: string | null
): Promise<boolean> {
  const wm = await getWorkspaceMembership(workspaceId, userId);
  if (!wm || wm.status !== 'active') return false;

  // Personal task creation in workspace
  if (!projectId) return true;

  // Project task creation: contributor+ or workspace admin+
  if (['owner', 'admin'].includes(wm.role)) return true;
  const pm = await getProjectMembership(projectId, userId);
  return Boolean(pm && pm.status === 'active' && ['owner', 'maintainer', 'contributor'].includes(pm.role));
}

export async function canUpdateTask(userId: string, task: any): Promise<boolean> {
  if (!task) return false;
  const workspaceId = toId(task.workspaceId);
  const projectId = task.projectId ? toId(task.projectId) : null;

  // 1. Task owner
  if (toId(task.ownerId) === userId) return true;

  // 2. Assignees can update status/progress
  const assignees = Array.isArray(task.assigneeIds) ? task.assigneeIds.map(toId) : [];
  if (assignees.includes(userId)) return true;

  // 3. Direct TaskAccess editor or owner
  const access = await resolveTaskAccess(task, userId);
  if (access && taskRoleCan(access.role, 'edit')) return true;

  // 4. Project contributor, maintainer, or owner
  if (projectId) {
    const pm = await getProjectMembership(projectId, userId);
    if (pm && pm.status === 'active' && ['owner', 'maintainer', 'contributor'].includes(pm.role)) return true;
  }

  // 5. Workspace owner or admin
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role));
}

export async function canDeleteTask(userId: string, task: any): Promise<boolean> {
  if (!task) return false;
  const workspaceId = toId(task.workspaceId);
  const projectId = task.projectId ? toId(task.projectId) : null;

  // 1. Task owner
  if (toId(task.ownerId) === userId) return true;

  // 2. Direct TaskAccess owner
  const access = await resolveTaskAccess(task, userId);
  if (access && access.role === 'owner') return true;

  // 3. Project owner or maintainer
  if (projectId) {
    const pm = await getProjectMembership(projectId, userId);
    if (pm && pm.status === 'active' && ['owner', 'maintainer'].includes(pm.role)) return true;
  }

  // 4. Workspace owner or admin
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role));
}

// ─── 4. Meeting Permissions (§15, §17) ───────────────────────────────────────

export async function canReadMeeting(userId: string, meeting: any): Promise<boolean> {
  if (!meeting) return false;
  const workspaceId = toId(meeting.workspaceId);
  const hostId = toId(meeting.hostId);

  // Host can read
  if (hostId === userId) return true;

  // Participant can read
  const participants = Array.isArray(meeting.participants)
    ? meeting.participants.map((p: any) => toId(p.userId || p))
    : [];
  if (participants.includes(userId)) return true;

  // Active workspace member can read
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active');
}

export async function canManageMeeting(userId: string, meeting: any): Promise<boolean> {
  if (!meeting) return false;
  const workspaceId = toId(meeting.workspaceId);
  const hostId = toId(meeting.hostId);

  // Host can update/delete
  if (hostId === userId) return true;

  // Workspace owner or admin can update/delete
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role));
}

// ─── 5. Roadmap Permissions (§15, §17) ───────────────────────────────────────

export async function canReadRoadmap(userId: string, roadmap: any): Promise<boolean> {
  if (!roadmap) return false;
  if (roadmap.isPublic) return true;

  const workspaceId = toId(roadmap.workspaceId);
  const projectId = roadmap.projectId ? toId(roadmap.projectId) : null;

  // Project roadmap
  if (projectId) {
    const pm = await getProjectMembership(projectId, userId);
    if (pm && pm.status === 'active') return true;
  }

  // Workspace roadmap or workspace member access
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active');
}

export async function canUpdateRoadmap(userId: string, roadmap: any): Promise<boolean> {
  if (!roadmap) return false;
  const workspaceId = toId(roadmap.workspaceId);
  const projectId = roadmap.projectId ? toId(roadmap.projectId) : null;
  const ownerId = toId(roadmap.ownerId);

  if (ownerId === userId) return true;

  if (projectId) {
    const pm = await getProjectMembership(projectId, userId);
    if (pm && pm.status === 'active' && ['owner', 'maintainer'].includes(pm.role)) return true;
  }

  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && ['owner', 'admin'].includes(wm.role));
}

export async function canDeleteRoadmap(userId: string, roadmap: any): Promise<boolean> {
  if (!roadmap) return false;
  const workspaceId = toId(roadmap.workspaceId);
  const projectId = roadmap.projectId ? toId(roadmap.projectId) : null;
  const ownerId = toId(roadmap.ownerId);

  if (ownerId === userId) return true;

  if (projectId) {
    const pm = await getProjectMembership(projectId, userId);
    if (pm && pm.status === 'active' && pm.role === 'owner') return true;
  }

  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active' && wm.role === 'owner');
}

// ─── 6. Multi-Tenant Scoped Data Queries (§16) ────────────────────────────────

/**
 * Loads a task strictly scoped to a workspace, preventing cross-tenant IDOR leakage.
 */
export async function getTaskScoped(taskId: string, workspaceId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId)) return null;
    const query: any = { _id: new mongoose.Types.ObjectId(taskId) };
    if (mongoose.Types.ObjectId.isValid(workspaceId)) {
      query.workspaceId = new mongoose.Types.ObjectId(workspaceId);
    }
    const task = await Task.findOne(query).lean();
    return task ? toJSON(task) : null;
  }

  const t = devStore.tasks.get(taskId);
  if (t && toId(t.workspaceId) === workspaceId) {
    return toJSON(t);
  }
  return null;
}

/**
 * Loads a project strictly scoped to a workspace.
 */
export async function getProjectScoped(projectId: string, workspaceId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(projectId)) return null;
    const query: any = { _id: new mongoose.Types.ObjectId(projectId) };
    if (mongoose.Types.ObjectId.isValid(workspaceId)) {
      query.workspaceId = new mongoose.Types.ObjectId(workspaceId);
    }
    const project = await Project.findOne(query).lean();
    return project ? toJSON(project) : null;
  }

  const p = devStore.projects.get(projectId);
  if (p && toId(p.workspaceId) === workspaceId) {
    return toJSON(p);
  }
  return null;
}

/**
 * Loads a meeting strictly scoped to a workspace.
 */
export async function getMeetingScoped(meetingId: string, workspaceId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(meetingId)) return null;
    const query: any = { _id: new mongoose.Types.ObjectId(meetingId) };
    if (mongoose.Types.ObjectId.isValid(workspaceId)) {
      query.workspaceId = new mongoose.Types.ObjectId(workspaceId);
    }
    const meeting = await Meeting.findOne(query).lean();
    return meeting ? toJSON(meeting) : null;
  }

  const m = devStore.meetings.get(meetingId);
  if (m && toId(m.workspaceId) === workspaceId) {
    return toJSON(m);
  }
  return null;
}

// ─── 5. Guard Functions (§15) ────────────────────────────────────────────────

export async function authorizeWorkspace(opts: {
  userId: string;
  workspaceId: string;
  action: 'read' | 'update' | 'delete' | 'manage_members';
}): Promise<void> {
  let allowed = false;
  if (opts.action === 'read') allowed = await canReadWorkspace(opts.userId, opts.workspaceId);
  else if (opts.action === 'update') allowed = await canUpdateWorkspace(opts.userId, opts.workspaceId);
  else if (opts.action === 'delete') allowed = await canDeleteWorkspace(opts.userId, opts.workspaceId);
  else if (opts.action === 'manage_members') allowed = await canManageMembers(opts.userId, opts.workspaceId);

  if (!allowed) {
    throw new AuthorizationError('You do not have permission to access this workspace.');
  }
}

export async function authorizeProject(opts: {
  userId: string;
  project: any;
  action: 'read' | 'update' | 'delete';
}): Promise<void> {
  let allowed = false;
  if (opts.action === 'read') allowed = await canReadProject(opts.userId, opts.project);
  else if (opts.action === 'update') allowed = await canUpdateProject(opts.userId, opts.project);
  else if (opts.action === 'delete') allowed = await canDeleteProject(opts.userId, opts.project);

  if (!allowed) {
    throw new AuthorizationError('You do not have permission to access this project.');
  }
}

export async function authorizeTask(opts: {
  userId: string;
  task: any;
  action: 'read' | 'update' | 'delete';
}): Promise<void> {
  let allowed = false;
  if (opts.action === 'read') allowed = await canReadTask(opts.userId, opts.task);
  else if (opts.action === 'update') allowed = await canUpdateTask(opts.userId, opts.task);
  else if (opts.action === 'delete') allowed = await canDeleteTask(opts.userId, opts.task);

  if (!allowed) {
    throw new AuthorizationError('You do not have permission to access this task.');
  }
}
