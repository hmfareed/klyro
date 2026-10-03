import mongoose from 'mongoose';
import {
  connectDB,
  Task,
  Project,
  Meeting,
  Workspace,
  WorkspaceMember,
  ProjectMember,
  Team,
  TeamMember,
  Organization,
  OrganizationMember,
} from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { orgCan } from './orgPermissions';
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

// ─── 5a. Organization Permissions (§3, §47, §50) ─────────────────────────────

/** Active organization membership, or null. */
export async function getOrganizationMembership(
  organizationId: string,
  userId: string
): Promise<any | null> {
  if (!organizationId || !userId) return null;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(organizationId)) return null;
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    return await OrganizationMember.findOne({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      userId: new mongoose.Types.ObjectId(userId),
      status: 'active',
    }).lean();
  }
  for (const m of devStore.organizationMembers.values()) {
    if (toId(m.organizationId) === organizationId && toId(m.userId) === userId && m.status === 'active') {
      return m;
    }
  }
  // Fall back to the organization's owner even without an explicit row.
  const org = devStore.organizations.get(organizationId);
  if (org && toId(org.createdBy) === userId) {
    return { organizationId, userId, role: 'owner', status: 'active' };
  }
  return null;
}

/** §3 — any active organization member may see the organization. */
export async function canReadOrganization(userId: string, organizationId: string): Promise<boolean> {
  const m = await getOrganizationMembership(organizationId, userId);
  return Boolean(m);
}

/** §3 — owners and admins manage organization settings. Delegates to the central registry. */
export async function canUpdateOrganization(userId: string, organizationId: string): Promise<boolean> {
  const m = await getOrganizationMembership(organizationId, userId);
  return orgCan(m?.role, 'org.update');
}

/** §3 — only the owner deletes the organization. Admins explicitly cannot. */
export async function canDeleteOrganization(userId: string, organizationId: string): Promise<boolean> {
  const m = await getOrganizationMembership(organizationId, userId);
  return orgCan(m?.role, 'org.delete');
}

/** §3 — manage members / admins. */
export async function canManageOrganizationMembers(
  userId: string,
  organizationId: string
): Promise<boolean> {
  return canUpdateOrganization(userId, organizationId);
}

/** §3 — transfer organization ownership: current owner only. */
export async function canTransferOrganizationOwnership(
  userId: string,
  organizationId: string
): Promise<boolean> {
  const m = await getOrganizationMembership(organizationId, userId);
  return orgCan(m?.role, 'ownership.transfer');
}

/** §50 — every lookup is scoped, so swapping an id in a URL cannot cross orgs. */
export async function getOrganizationScoped(organizationId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(organizationId)) return null;
    const org = await Organization.findOne({ _id: new mongoose.Types.ObjectId(organizationId), deletedAt: null }).lean();
    return org ? toJSON(org) : null;
  }
  const o = devStore.organizations.get(organizationId);
  if (!o || o.deletedAt) return null;
  return toJSON(o);
}

// ─── 5b. Team Permissions (§13, §21, §54) ────────────────────────────────────

/** Active team membership row, or null. Kept local to avoid a service cycle. */
export async function getTeamMembership(teamId: string, userId: string): Promise<any | null> {
  if (!userId || !teamId) return null;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(teamId)) return null;
    if (!mongoose.Types.ObjectId.isValid(userId)) return null;
    return await TeamMember.findOne({
      teamId: new mongoose.Types.ObjectId(teamId),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
  }
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.teamId) === teamId && toId(m.userId) === userId) return m;
  }
  return null;
}

/**
 * §50 — the organization that owns a team, or null for legacy
 * workspace-scoped teams. Organization membership is the top-level
 * access boundary, so this is preferred over workspace membership.
 */
function teamOrganizationId(team: any): string | null {
  const orgId = toId(team?.organizationId);
  return orgId || null;
}

/** §13/§50 — organization membership satisfies team discovery. */
async function viewerInTeamScope(userId: string, team: any): Promise<boolean> {
  const orgId = teamOrganizationId(team);
  if (orgId) return Boolean(await getOrganizationMembership(orgId, userId));
  // Legacy team with no organization: fall back to the personal workspace.
  const workspaceId = toId(team.workspaceId);
  if (!workspaceId) return false;
  const wm = await getWorkspaceMembership(workspaceId, userId);
  return Boolean(wm && wm.status === 'active');
}

/** The viewer's organization role, or null when the team has no organization. */
export async function getViewerOrganizationRole(userId: string, team: any): Promise<string | null> {
  const orgId = teamOrganizationId(team);
  if (!orgId) return null;
  const m = await getOrganizationMembership(orgId, userId);
  return m ? m.role : null;
}

/**
 * §13/§50 — discovery rules.
 * Private team: team members only, plus organization owner/admin.
 * Organization team: any active organization member.
 * Cross-organization access is never granted.
 */
export async function canReadTeam(userId: string, team: any): Promise<boolean> {
  if (!team || team.deletedAt) return false;
  const teamId = toId(team._id || team.id);
  if (await getTeamMembership(teamId, userId)) return true;

  if (team.scope === 'space' && team.projectId) {
    const { Project } = await import('@klyro/db');
    const mongoOk = await isMongoAvailable();
    let proj: any = null;
    if (mongoOk) {
      proj = await Project.findById(team.projectId).lean();
    } else {
      proj = devStore.projects.get(toId(team.projectId));
    }
    if (proj && (await canReadProject(userId, proj))) {
      if (team.visibility === 'private') {
        return canUpdateProject(userId, proj);
      }
      return true;
    }
    return false;
  }

  if (!(await viewerInTeamScope(userId, team))) return false;
  if (team.visibility === 'private') {
    const role = await getViewerOrganizationRole(userId, team);
    if (role) return role === 'owner' || role === 'admin';
    // Legacy workspace-scoped team: workspace owner/admin keep admin access.
    const wm = await getWorkspaceMembership(toId(team.workspaceId), userId);
    return Boolean(wm && (wm.role === 'owner' || wm.role === 'admin'));
  }
  return true;
}

/** §21/§54 — Owner and Admin may edit team details. Member may not. */
export async function canUpdateTeam(userId: string, team: any): Promise<boolean> {
  if (!team || team.deletedAt) return false;
  const mem = await getTeamMembership(toId(team._id || team.id), userId);
  if (mem && (mem.role === 'owner' || mem.role === 'admin')) return true;

  if (team.scope === 'space' && team.projectId) {
    const { Project } = await import('@klyro/db');
    const mongoOk = await isMongoAvailable();
    const proj = mongoOk ? await Project.findById(team.projectId).lean() : devStore.projects.get(toId(team.projectId));
    if (proj && (await canUpdateProject(userId, proj))) return true;
  }

  const orgRole = await getViewerOrganizationRole(userId, team);
  if (orgRole === 'owner' || orgRole === 'admin') return true;

  return false;
}

/** §44/§54 — Owner only. Admins explicitly cannot delete the team. */
export async function canDeleteTeam(userId: string, team: any): Promise<boolean> {
  if (!team || team.deletedAt) return false;
  const mem = await getTeamMembership(toId(team._id || team.id), userId);
  if (mem?.role === 'owner') return true;

  if (team.scope === 'space' && team.projectId) {
    const { Project } = await import('@klyro/db');
    const mongoOk = await isMongoAvailable();
    const proj = mongoOk ? await Project.findById(team.projectId).lean() : devStore.projects.get(toId(team.projectId));
    if (proj && (await canDeleteProject(userId, proj))) return true;
  }

  const orgRole = await getViewerOrganizationRole(userId, team);
  if (orgRole === 'owner') return true;

  return false;
}

/** §21/§54 — invite / remove / change roles: Owner and Admin. */
export async function canManageTeamMembers(userId: string, team: any): Promise<boolean> {
  return canUpdateTeam(userId, team);
}

/** §22/§54 — transfer ownership: Owner only. */
export async function canTransferTeamOwnership(userId: string, team: any): Promise<boolean> {
  if (!team || team.deletedAt) return false;
  const mem = await getTeamMembership(toId(team._id || team.id), userId);
  return mem?.role === 'owner';
}

/** §30 — linking a team to a project requires project update rights, not team rights. */
export async function canManageProjectTeams(userId: string, project: any): Promise<boolean> {
  return canUpdateProject(userId, project);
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

/**
 * Loads a team strictly scoped to a workspace, preventing cross-tenant IDOR leakage.
 */
export async function getTeamScoped(teamId: string, workspaceId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(teamId)) return null;
    const query: any = { _id: new mongoose.Types.ObjectId(teamId) };
    if (mongoose.Types.ObjectId.isValid(workspaceId)) {
      query.workspaceId = new mongoose.Types.ObjectId(workspaceId);
    }
    const team = await Team.findOne(query).lean();
    return team ? toJSON(team) : null;
  }
  const t = devStore.teams.get(teamId);
  if (t && toId(t.workspaceId) === workspaceId) return toJSON(t);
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

export async function authorizeTeam(opts: {
  userId: string;
  team: any;
  action: 'read' | 'update' | 'delete' | 'manage_members' | 'transfer_ownership';
}): Promise<void> {
  let allowed = false;
  if (opts.action === 'read') allowed = await canReadTeam(opts.userId, opts.team);
  else if (opts.action === 'update') allowed = await canUpdateTeam(opts.userId, opts.team);
  else if (opts.action === 'delete') allowed = await canDeleteTeam(opts.userId, opts.team);
  else if (opts.action === 'manage_members') allowed = await canManageTeamMembers(opts.userId, opts.team);
  else if (opts.action === 'transfer_ownership') allowed = await canTransferTeamOwnership(opts.userId, opts.team);

  if (!allowed) {
    throw new AuthorizationError('You do not have permission to access this team.');
  }
}

export async function authorizeOrganization(opts: {
  userId: string;
  organizationId: string;
  action: 'read' | 'update' | 'delete' | 'manage_members' | 'transfer_ownership';
}): Promise<void> {
  let allowed = false;
  if (opts.action === 'read') allowed = await canReadOrganization(opts.userId, opts.organizationId);
  else if (opts.action === 'update') allowed = await canUpdateOrganization(opts.userId, opts.organizationId);
  else if (opts.action === 'delete') allowed = await canDeleteOrganization(opts.userId, opts.organizationId);
  else if (opts.action === 'manage_members')
    allowed = await canManageOrganizationMembers(opts.userId, opts.organizationId);
  else if (opts.action === 'transfer_ownership')
    allowed = await canTransferOrganizationOwnership(opts.userId, opts.organizationId);

  if (!allowed) {
    throw new AuthorizationError('You do not have permission to access this organization.');
  }
}
