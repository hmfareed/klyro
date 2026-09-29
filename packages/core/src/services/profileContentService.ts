import mongoose from 'mongoose';
import {
  connectDB,
  Project,
  ProjectMember,
  Task,
  TaskAccess,
  Roadmap,
  Milestone,
  WorkspaceMember,
  HiddenProfileProject,
} from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { resolveUserId } from './followService';
import { canViewerSeeSection } from './profileService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

// ------------------------------------------------------------------
// Project access (§23): public → anyone; workspace → workspace members
// (or project members); private → project members/owner or workspace
// owner/admin. Candidates (§22) are projects the profile user owns or
// is an active member of — never a stored recentProjects[] array.
// ------------------------------------------------------------------
type ViewerAccess = { kind: 'owner' | 'member' | 'workspace' | 'none'; workspaceRole?: string };

export async function viewerProjectAccess(viewerId: string, project: any): Promise<ViewerAccess> {
  const pid = toId(project._id || project.id);
  const wsid = toId(project.workspaceId);
  if (toId(project.ownerId) === viewerId) return { kind: 'owner' };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const pm = await ProjectMember.findOne({ projectId: oid(pid), userId: oid(viewerId), status: 'active' }).lean();
    if (pm) return { kind: 'member' };
    const wm = await WorkspaceMember.findOne({ workspaceId: oid(wsid), userId: oid(viewerId), status: 'active' }).lean();
    if (wm) return { kind: 'workspace', workspaceRole: (wm as any).role };
    return { kind: 'none' };
  }
  for (const m of devStore.projectMembers.values()) {
    if (toId(m.projectId) === pid && toId(m.userId) === viewerId && (m.status || 'active') === 'active') {
      return { kind: 'member' };
    }
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.workspaceId) === wsid && toId(m.userId) === viewerId && m.status === 'active') {
      return { kind: 'workspace', workspaceRole: m.role };
    }
  }
  const ws = devStore.workspaces.get(wsid);
  if (ws && toId(ws.ownerId) === viewerId) return { kind: 'workspace', workspaceRole: 'owner' };
  return { kind: 'none' };
}

export function projectVisible(
  project: any,
  access: ViewerAccess,
  isSelf: boolean
): boolean {
  if (isSelf) return true;
  const visibility = project.visibility || 'workspace';
  if (visibility === 'public') return true;
  if (access.kind === 'owner' || access.kind === 'member') return true;
  if (visibility === 'workspace' && access.kind === 'workspace') return true;
  if (visibility === 'private' && access.kind === 'workspace' &&
    (access.workspaceRole === 'owner' || access.workspaceRole === 'admin')) return true;
  return false;
}

async function candidateProjects(profileUserId: string): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const memberships = await ProjectMember.find({ userId: oid(profileUserId), status: 'active' }).select('projectId').lean();
    const ids = memberships.map((m) => m.projectId);
    const projects = await Project.find({
      $or: [{ ownerId: oid(profileUserId) }, { _id: { $in: ids } }],
    })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
    return projects;
  }
  const ids = new Set<string>();
  for (const m of devStore.projectMembers.values()) {
    if (toId(m.userId) === profileUserId && (m.status || 'active') === 'active') ids.add(toId(m.projectId));
  }
  const out: any[] = [];
  for (const p of devStore.projects.values()) {
    if (toId(p.ownerId) === profileUserId || ids.has(toId(p._id || p.id))) out.push(p);
  }
  out.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return out.slice(0, 200);
}

function projectShape(p: any) {
  const j = toJSON(p);
  return {
    id: j.id,
    name: p.name || 'Untitled',
    description: p.description || '',
    category: (p.tags && p.tags[0]) || p.description || 'Project',
    color: p.color || '#2563EB',
    icon: p.icon || 'folder',
    visibility: p.visibility || 'workspace',
    status: p.status || 'active',
    progress: p.progress?.percent ?? 0,
    startDate: p.startDate || null,
    targetDate: p.targetDate || null,
    updatedAt: p.updatedAt,
    key: p.key || 'KLY',
  };
}

/** Hidden project ids for profile display (§45). */
export async function getHiddenProfileProjectIds(userId: string): Promise<Set<string>> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rows = await HiddenProfileProject.find({ userId: oid(userId) }).select('projectId').lean();
    return new Set(rows.map((r) => toId(r.projectId)));
  }
  const out = new Set<string>();
  for (const r of devStore.hiddenProfileProjects.values()) {
    if (toId(r.userId) === userId) out.add(toId(r.projectId));
  }
  return out;
}

/** Hide one of my projects from my profile (others only; I still see it). */
export async function hideProfileProject(userId: string, projectId: string) {
  const candidates = await candidateProjects(userId);
  const pid = projectId.trim();
  if (!candidates.some((p) => toId(p._id || p.id) === pid)) {
    throw new Error('Project not found.');
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(pid)) throw new Error('Project not found.');
    await HiddenProfileProject.updateOne(
      { userId: oid(userId), projectId: oid(pid) },
      { $set: {} },
      { upsert: true }
    );
    return { success: true };
  }
  const id = `${userId}:${pid}`;
  devStore.hiddenProfileProjects.set(id, {
    _id: id, id, userId, projectId: pid, createdAt: new Date(), updatedAt: new Date(),
  });
  return { success: true };
}

export async function unhideProfileProject(userId: string, projectId: string) {
  const pid = projectId.trim();
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (isOid(pid)) {
      await HiddenProfileProject.deleteOne({ userId: oid(userId), projectId: oid(pid) });
    }
    return { success: true };
  }
  devStore.hiddenProfileProjects.delete(`${userId}:${pid}`);
  return { success: true };
}

function paginate<T>(items: T[], limit: number, cursor?: string, cursorOf?: (t: T) => string) {  const lim = Math.min(Math.max(limit || 10, 1), 50);
  let start = 0;
  if (cursor && cursorOf) {
    const idx = items.findIndex((t) => cursorOf(t) === cursor);
    start = idx >= 0 ? idx + 1 : 0;
  }
  const page = items.slice(start, start + lim);
  const nextCursor = start + lim < items.length && cursorOf && page.length > 0
    ? cursorOf(page[page.length - 1])
    : null;
  return { data: page, nextCursor };
}

/** Recent projects (§§22-24): involved → viewer-permitted → recent → top N. */
export async function listProfileProjects(
  targetUsernameOrId: string,
  viewerId: string,
  limit = 6,
  cursor?: string
) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  const isSelf = targetId === viewerId;
  if (!(await canViewerSeeSection(targetId, viewerId, 'projects'))) {
    return { data: [], nextCursor: null };
  }
  const candidates = await candidateProjects(targetId);
  const hiddenIds = await getHiddenProfileProjectIds(targetId);
  const visible: any[] = [];
  for (const p of candidates) {
    const pid = toId(p._id || p.id);
    const access = await viewerProjectAccess(viewerId, p);
    if (!projectVisible(p, access, isSelf)) continue;
    // §45: hidden projects vanish for viewers; owners still see them flagged.
    if (hiddenIds.has(pid)) {
      if (!isSelf) continue;
      visible.push({ ...projectShape(p), hidden: true });
      continue;
    }
    visible.push(projectShape(p));
  }
  return paginate(visible, limit, cursor, (t) => t.id);
}

/** Shared projects (§25): both viewer and profile user involved. */
export async function listSharedProjects(viewerId: string, targetUsernameOrId: string, limit = 5) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === viewerId) return { data: [], mutual: true as const };
  if (!(await canViewerSeeSection(targetId, viewerId, 'projects'))) {
    return { data: [] };
  }
  const candidates = await candidateProjects(targetId);
  const shared: any[] = [];
  for (const p of candidates) {
    const access = await viewerProjectAccess(viewerId, p);
    if (access.kind === 'owner' || access.kind === 'member') {
      shared.push({ ...projectShape(p), viewerRole: access.kind });
    }
    if (shared.length >= Math.min(Math.max(limit, 1), 20)) break;
  }
  return { data: shared };
}

function roadmapShape(r: any, projectName: string, relation: string) {
  const j = toJSON(r);
  return {
    id: j.id,
    name: r.name || 'Untitled roadmap',
    description: r.description || '',
    projectId: toId(r.projectId),
    projectName,
    relation,
    mode: r.viewDefaults?.mode || 'timeline',
    updatedAt: r.updatedAt,
  };
}

/** Roadmaps (§26): owned or contributed, in viewer-visible projects. */
export async function listProfileRoadmaps(
  targetUsernameOrId: string,
  viewerId: string,
  limit = 6,
  cursor?: string
) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  const isSelf = targetId === viewerId;
  if (!(await canViewerSeeSection(targetId, viewerId, 'projects'))) {
    return { data: [], nextCursor: null };
  }
  const candidates = await candidateProjects(targetId);
  const projectMap = new Map<string, any>();
  const visibleProjectIds = new Set<string>();
  for (const p of candidates) {
    const pid = toId(p._id || p.id);
    projectMap.set(pid, p);
    const access = await viewerProjectAccess(viewerId, p);
    if (projectVisible(p, access, isSelf)) visibleProjectIds.add(pid);
  }

  const mongoOk = await isMongoAvailable();
  let roadmaps: any[] = [];
  if (mongoOk) {
    await connectDB();
    roadmaps = await Roadmap.find({
      $or: [{ ownerId: oid(targetId) }, { projectId: { $in: [...visibleProjectIds].map(oid) } }],
    })
      .sort({ updatedAt: -1 })
      .limit(200)
      .lean();
  } else {
    for (const r of devStore.roadmaps.values()) {
      if (toId(r.ownerId) === targetId || visibleProjectIds.has(toId(r.projectId))) roadmaps.push(r);
    }
    roadmaps.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    roadmaps = roadmaps.slice(0, 200);
  }

  const shaped = roadmaps
    .filter((r) => visibleProjectIds.has(toId(r.projectId)) || toId(r.ownerId) === targetId)
    .filter((r) => {
      // Owned roadmaps in hidden projects stay hidden to others
      if (toId(r.ownerId) === targetId && !visibleProjectIds.has(toId(r.projectId))) return isSelf;
      return true;
    })
    .map((r) => {
      const p = projectMap.get(toId(r.projectId));
      return roadmapShape(r, p?.name || 'Project', toId(r.ownerId) === targetId ? 'Owner' : 'Contributor');
    });
  return paginate(shaped, limit, cursor, (t) => t.id);
}

/** Shared roadmaps (§26): in projects both are involved in. */
export async function listSharedRoadmaps(viewerId: string, targetUsernameOrId: string, limit = 3) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  if (targetId === viewerId) return { data: [] };
  if (!(await canViewerSeeSection(targetId, viewerId, 'projects'))) {
    return { data: [] };
  }
  const { data: shared } = await listSharedProjects(viewerId, targetUsernameOrId, 20);
  const sharedIds = new Set(shared.map((p: any) => p.id));
  const mongoOk = await isMongoAvailable();
  let roadmaps: any[] = [];
  if (mongoOk) {
    await connectDB();
    roadmaps = await Roadmap.find({ projectId: { $in: [...sharedIds].filter(isOid).map(oid) } })
      .sort({ updatedAt: -1 })
      .limit(Math.min(Math.max(limit, 1), 20))
      .lean();
  } else {
    for (const r of devStore.roadmaps.values()) {
      if (sharedIds.has(toId(r.projectId))) roadmaps.push(r);
    }
    roadmaps.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    roadmaps = roadmaps.slice(0, limit);
  }
  const nameOf = new Map(shared.map((p: any) => [p.id, p.name]));
  return {
    data: roadmaps.map((r) =>
      roadmapShape(r, nameOf.get(toId(r.projectId)) || 'Project', toId(r.ownerId) === targetId ? 'Owner' : 'Contributor')
    ),
  };
}

function taskShape(t: any, project?: any) {
  const j = toJSON(t);
  return {
    id: j.id,
    key: t.key || '',
    title: t.title || 'Untitled',
    status: t.status || 'todo',
    priority: t.priority || 'medium',
    projectId: t.projectId ? toId(t.projectId) : null,
    projectName: project?.name || (t.projectId ? 'Project' : 'Personal'),
    projectColor: project?.color || '#2563EB',
    dueDate: t.dueDate || null,
    updatedAt: t.updatedAt,
  };
}

/** Tasks (§55): involved + viewer-permitted. Personal tasks stay private. */
export async function listProfileTasks(
  targetUsernameOrId: string,
  viewerId: string,
  limit = 10,
  cursor?: string
) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  const isSelf = targetId === viewerId;
  if (!(await canViewerSeeSection(targetId, viewerId, 'projects'))) {
    return { data: [], nextCursor: null };
  }
  const mongoOk = await isMongoAvailable();

  let candidates: any[] = [];
  if (mongoOk) {
    await connectDB();
    candidates = await Task.find({
      $or: [{ ownerId: oid(targetId) }, { assigneeIds: oid(targetId) }, { reporterId: oid(targetId) }],
      archivedAt: null,
      trashedAt: null,
    })
      .sort({ updatedAt: -1 })
      .limit(500)
      .lean();
  } else {
    for (const t of devStore.tasks.values()) {
      if (t.archivedAt || t.trashedAt) continue;
      const involved =
        toId(t.ownerId) === targetId ||
        (Array.isArray(t.assigneeIds) && t.assigneeIds.map(toId).includes(targetId)) ||
        toId(t.reporterId) === targetId;
      if (involved) candidates.push(t);
    }
    candidates.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    candidates = candidates.slice(0, 500);
  }

  // Project map for visibility
  const projectIds = [...new Set(candidates.filter((t) => t.projectId).map((t) => toId(t.projectId)))];
  const projectMap = new Map<string, any>();
  const visibleProjects = new Set<string>();
  if (mongoOk) {
    await connectDB();
    const projects = await Project.find({ _id: { $in: projectIds.filter(isOid).map(oid) } }).lean();
    for (const p of projects) projectMap.set(toId(p._id), p);
  } else {
    for (const pid of projectIds) {
      const p = devStore.projects.get(pid);
      if (p) projectMap.set(pid, p);
    }
  }
  for (const [pid, p] of projectMap.entries()) {
    const access = await viewerProjectAccess(viewerId, p);
    if (projectVisible(p, access, isSelf)) visibleProjects.add(pid);
  }

  // TaskAccess for personal tasks shared with viewer
  let sharedTaskIds = new Set<string>();
  if (!isSelf) {
    if (mongoOk) {
      const rows = await TaskAccess.find({ userId: oid(viewerId) }).select('taskId').lean();
      sharedTaskIds = new Set(rows.map((r) => toId(r.taskId)));
    } else {
      for (const a of devStore.taskAccesses.values()) {
        if (toId(a.userId) === viewerId) sharedTaskIds.add(toId(a.taskId));
      }
    }
  }

  const visible = candidates.filter((t) => {
    if (t.projectId) return visibleProjects.has(toId(t.projectId));
    return isSelf || sharedTaskIds.has(toId(t._id || t.id));
  });

  const shaped = visible.map((t) =>
    taskShape(t, t.projectId ? projectMap.get(toId(t.projectId)) : undefined)
  );
  return paginate(shaped, limit, cursor, (t) => t.id);
}

/** Viewer-filtered stats (§54). Teams count reuses the filtered team list. */
export async function getProfileStats(targetUsernameOrId: string, viewerId: string) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');

  const { listProfileTeams } = await import('./teamService');
  const [projects, tasks, roadmaps, teams] = await Promise.all([
    listProfileProjects(targetId, viewerId, 200).then((r) => r.data),
    listProfileTasks(targetId, viewerId, 200).then((r) => r.data),
    listProfileRoadmaps(targetId, viewerId, 200).then((r) => r.data),
    listProfileTeams(targetId, viewerId),
  ]);

  const projectIds = projects.map((p: any) => p.id).filter(isOid);
  const mongoOk = await isMongoAvailable();
  let milestones = 0;
  if (projectIds.length > 0) {
    if (mongoOk) {
      await connectDB();
      milestones = await Milestone.countDocuments({ projectId: { $in: projectIds.map(oid) } });
    } else {
      const set = new Set(projectIds);
      for (const m of devStore.milestones.values()) {
        if (set.has(toId(m.projectId))) milestones++;
      }
    }
  }

  const tasksDone = tasks.filter((t: any) => t.status === 'done').length;
  return {
    projects: projects.length,
    activeProjects: projects.filter((p: any) => p.status !== 'archived' && p.status !== 'completed').length,
    tasks: tasks.length,
    tasksDone,
    roadmaps: roadmaps.length,
    milestones,
    teams: teams.length,
  };
}
