import mongoose from 'mongoose';
import { connectDB, ActivityEvent, Project, Task, Roadmap, Milestone, WorkspaceMember, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON, scheduleSaveDevStore } from '../devStore';
import { resolveUserId } from './followService';
import { viewerProjectAccess, projectVisible } from './profileContentService';
import { getTeam } from './teamService';
import { dispatchWebhookEvent } from './webhookService';
import { triggerAutomations } from './automationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export type ActivityVisibility = 'everyone' | 'workspace' | 'team' | 'nobody';

export interface EmitActivityInput {
  /** Optional — organization-scoped events are not tied to a personal workspace. */
  workspaceId?: string;
  projectId?: string;
  actorId: string;
  verb:
    | 'project.created'
    | 'task.completed'
    | 'task.updated'
    | 'attachment.created'
    | 'attachment.removed'
    | 'comment.created'
    | 'roadmap.created'
    | 'roadmap.updated'
    | 'sprint.created'
    | 'sprint.started'
    | 'sprint.completed'
    | 'team.created'
    | 'team.updated'
    | 'team.joined'
    | 'team.member_added'
    | 'team.member_removed'
    | 'team.role_changed'
    | 'team.ownership_transferred'
    | 'team.project_added'
    | 'team.project_removed';
  entityType: string;
  entityId: string;
  entityTitle: string;
  meta?: Record<string, any>;
}

async function resolveActor(actorId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(actorId)) return null;
    const u = await User.findById(actorId).select('name avatarUrl').lean();
    if (!u) return null;
    return { id: toId((u as any)._id), name: (u as any).name || 'User', avatarUrl: (u as any).avatarUrl || '' };
  }
  const u = devStore.users.get(actorId);
  if (!u) return null;
  return { id: actorId, name: u.name || 'User', avatarUrl: u.avatarUrl || '' };
}

/**
 * Step 5 (§29): the single write path for profile-visible activity.
 * Best-effort by design — emission must never break the main action.
 * Every item originates from a real action, never seeded.
 */
export async function emitActivity(input: EmitActivityInput): Promise<void> {
  try {
    const actor = await resolveActor(input.actorId);
    if (!actor) return;
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      await ActivityEvent.create({
        workspaceId: input.workspaceId && isOid(input.workspaceId) ? oid(input.workspaceId) : null,
        projectId: input.projectId && isOid(input.projectId) ? oid(input.projectId) : undefined,
        actor: { type: 'user', id: oid(actor.id), name: actor.name, avatarUrl: actor.avatarUrl || undefined },
        verb: input.verb,
        entityType: input.entityType,
        entityId: isOid(input.entityId) ? oid(input.entityId) : new mongoose.Types.ObjectId(),
        entityTitle: (input.entityTitle || '').slice(0, 200),
        meta: { ...input.meta, entityIdRaw: input.entityId },
        source: 'klyro',
      });
    } else {
      const id = new mongoose.Types.ObjectId().toString();
      devStore.activityEvents.push({
        _id: id,
        id,
        workspaceId: input.workspaceId || null,
        projectId: input.projectId,
        actor: { type: 'user', id: actor.id, name: actor.name, avatarUrl: actor.avatarUrl },
        verb: input.verb,
        entityType: input.entityType,
        entityId: input.entityId,
        entityTitle: (input.entityTitle || '').slice(0, 200),
        meta: { ...input.meta, entityIdRaw: input.entityId },
        source: 'klyro',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      if (devStore.activityEvents.length > 5000) {
        devStore.activityEvents.splice(0, devStore.activityEvents.length - 5000);
      }
      scheduleSaveDevStore();
    }

    // Fire webhook dispatch asynchronously (§Webhooks engine)
    dispatchWebhookEvent(
      input.verb,
      {
        event: input.verb,
        entityType: input.entityType,
        entityId: input.entityId,
        entityTitle: input.entityTitle,
        workspaceId: input.workspaceId,
        projectId: input.projectId,
        actor: { id: actor.id, name: actor.name },
        meta: input.meta,
        timestamp: new Date().toISOString(),
      },
      undefined,
      input.workspaceId
    ).catch(() => {});

    // Trigger Automation Engine (§2)
    triggerAutomations({
      type: input.verb,
      workspaceId: input.workspaceId,
      projectId: input.projectId,
      actorId: input.actorId,
      data: {
        taskId: input.entityType === 'task' ? input.entityId : undefined,
        projectId: input.projectId,
        workspaceId: input.workspaceId,
        ...input.meta,
      },
    }).catch((err) => console.error('[activity] automation trigger failed:', err));
  } catch (err) {
    console.error('[activity] emit failed:', err);
  }
}

async function fetchDoc(model: 'project' | 'task' | 'roadmap' | 'milestone', id: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(id)) return null;
    const Models: Record<string, any> = { project: Project, task: Task, roadmap: Roadmap, milestone: Milestone };
    return await Models[model].findById(id).lean();
  }
  const stores: Record<string, Map<string, any>> = {
    project: devStore.projects,
    task: devStore.tasks,
    roadmap: devStore.roadmaps,
    milestone: devStore.milestones,
  };
  return stores[model].get(id) || null;
}

export async function shareWorkspace(a: string, b: string): Promise<boolean> {  if (a === b) return true;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const mine = await WorkspaceMember.find({ userId: oid(a), status: 'active' }).select('workspaceId').lean();
    if (mine.length === 0) return false;
    const other = await WorkspaceMember.findOne({
      userId: oid(b),
      workspaceId: { $in: mine.map((m) => m.workspaceId) },
      status: 'active',
    }).select('_id').lean();
    return Boolean(other);
  }
  const mine = new Set<string>();
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.userId) === a && m.status === 'active') mine.add(toId(m.workspaceId));
  }
  for (const m of devStore.workspaceMembers.values()) {
    if (toId(m.userId) === b && m.status === 'active' && mine.has(toId(m.workspaceId))) return true;
  }
  return false;
}

export async function shareTeam(a: string, b: string): Promise<boolean> {
  if (a === b) return true;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { TeamMember } = await import('@klyro/db');
    const mine = await TeamMember.find({ userId: oid(a) }).select('teamId').lean();
    if (mine.length === 0) return false;
    const other = await TeamMember.findOne({
      userId: oid(b),
      teamId: { $in: mine.map((m) => m.teamId) },
    }).select('_id').lean();
    return Boolean(other);
  }
  const mine = new Set<string>();
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.userId) === a) mine.add(toId(m.teamId));
  }
  for (const m of devStore.teamMembers.values()) {
    if (toId(m.userId) === b && mine.has(toId(m.teamId))) return true;
  }
  return false;
}

async function getTargetUser(targetId: string): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    return await User.findById(targetId).lean();
  }
  return devStore.users.get(targetId) || null;
}

/** Entity permission filter (§65): viewer must be allowed to know the object exists. */
async function eventVisibleToViewer(ev: any, viewerId: string, isSelf: boolean): Promise<boolean> {
  if (isSelf) return true;
  const type = ev.entityType;
  try {
    if (type === 'project') {
      const p = await fetchDoc('project', ev.meta?.entityIdRaw || toId(ev.entityId));
      if (!p) return true;
      return projectVisible(p, await viewerProjectAccess(viewerId, p), false);
    }
    if (type === 'task') {
      const t = await fetchDoc('task', ev.meta?.entityIdRaw || toId(ev.entityId));
      if (!t) return true;
      if (!t.projectId) return false; // personal task of someone else
      const p = await fetchDoc('project', toId(t.projectId));
      if (!p) return true;
      return projectVisible(p, await viewerProjectAccess(viewerId, p), false);
    }
    if (type === 'roadmap') {
      const r = await fetchDoc('roadmap', ev.meta?.entityIdRaw || toId(ev.entityId));
      if (!r) return true;
      const p = await fetchDoc('project', toId(r.projectId));
      if (!p) return true;
      return projectVisible(p, await viewerProjectAccess(viewerId, p), false);
    }
    if (type === 'comment') {
      if (ev.projectId) {
        const p = await fetchDoc('project', toId(ev.projectId));
        if (!p) return true;
        return projectVisible(p, await viewerProjectAccess(viewerId, p), false);
      }
      const parentType = ev.meta?.parentType;
      const parentId = ev.meta?.parentId;
      if (parentType === 'task' && parentId) {
        const t = await fetchDoc('task', parentId);
        if (!t) return true;
        if (!t.projectId) return false;
        const p = await fetchDoc('project', toId(t.projectId));
        if (!p) return true;
        return projectVisible(p, await viewerProjectAccess(viewerId, p), false);
      }
      return true;
    }
    if (type === 'team') {
      const team = await getTeam(ev.meta?.entityIdRaw || toId(ev.entityId), viewerId);
      if (!team) return true;
      return !(team as any).forbidden;
    }
    if (type === 'milestone') {
      const m = await fetchDoc('milestone', ev.meta?.entityIdRaw || toId(ev.entityId));
      if (!m) return true;
      const p = await fetchDoc('project', toId(m.projectId));
      if (!p) return true;
      return projectVisible(p, await viewerProjectAccess(viewerId, p), false);
    }
    return true;
  } catch {
    return true;
  }
}

export interface ActivityQuery {
  limit?: number;
  cursor?: string;
  includeHidden?: boolean;
}

function shapeEvent(ev: any, hidden: boolean) {
  const j = toJSON(ev);
  return {
    id: j.id,
    verb: ev.verb,
    entityType: ev.entityType,
    entityTitle: ev.entityTitle || '',
    projectId: ev.projectId ? toId(ev.projectId) : null,
    meta: ev.meta || {},
    actor: {
      id: toId(ev.actor?.id),
      name: ev.actor?.name || 'User',
      avatarUrl: ev.actor?.avatarUrl || '',
    },
    hidden,
    createdAt: ev.createdAt,
  };
}

/**
 * Profile activity feed (§§27-29): actor's events, privacy-gated (§28),
 * entity-permission-filtered (§65), cursor-paginated (§68).
 */
export async function listProfileActivity(
  targetUsernameOrId: string,
  viewerId: string,
  query: ActivityQuery = {}
) {
  const targetId = await resolveUserId(targetUsernameOrId, viewerId);
  if (!targetId) throw new Error('User not found.');
  const isSelf = targetId === viewerId;
  const target = await getTargetUser(targetId);
  if (!target) throw new Error('User not found.');

  // Privacy gates (§28 + §44 section toggle)
  const visibility: ActivityVisibility = (target as any).activityVisibility || 'workspace';
  let allowed = false;
  if (isSelf) allowed = true;
  else if (visibility === 'everyone') allowed = true;
  else if (visibility === 'workspace') allowed = await shareWorkspace(targetId, viewerId);
  else if (visibility === 'team') allowed = await shareTeam(targetId, viewerId);
  else if (visibility === 'nobody') allowed = false;
  if (allowed && !isSelf) {
    const { canViewerSeeSection } = await import('./profileService');
    allowed = await canViewerSeeSection(targetId, viewerId, 'activity');
  }
  if (!allowed) {
    const err: any = new Error('Activity is private');
    err.status = 403;
    throw err;
  }

  const hiddenIds = new Set<string>(
    (Array.isArray((target as any).hiddenActivityEventIds) ? (target as any).hiddenActivityEventIds : []).map(toId)
  );
  const includeHidden = Boolean(query.includeHidden && isSelf);
  const lim = Math.min(Math.max(query.limit || 10, 1), 50);
  const mongoOk = await isMongoAvailable();

  let events: any[];
  if (mongoOk) {
    await connectDB();
    const q: any = { 'actor.id': oid(targetId) };
    if (query.cursor && isOid(query.cursor)) q._id = { $lt: oid(query.cursor) };
    events = await ActivityEvent.find(q).sort({ _id: -1 }).limit(lim * 3 + 1).lean();
  } else {
    events = devStore.activityEvents
      .filter((e) => toId(e.actor?.id) === targetId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    if (query.cursor) {
      const idx = events.findIndex((e) => toId(e._id || e.id) === query.cursor);
      events = idx >= 0 ? events.slice(idx + 1) : events;
    }
    events = events.slice(0, lim * 3 + 1);
  }

  const out: any[] = [];
  for (const ev of events) {
    const eid = toId(ev._id || ev.id);
    const hidden = hiddenIds.has(eid);
    if (hidden && !includeHidden) continue;
    if (!(await eventVisibleToViewer(ev, viewerId, isSelf))) continue;
    out.push(shapeEvent(ev, hidden));
    if (out.length >= lim + 1) break;
  }
  const hasMore = out.length > lim;
  const page = out.slice(0, lim);
  return {
    data: page,
    nextCursor: hasMore ? page[page.length - 1].id : null,
    visibility,
  };
}

/** Hide one of my own activities from my profile (§28). */
export async function hideActivityEvent(userId: string, eventId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(eventId)) throw new Error('Activity not found.');
    const ev = await ActivityEvent.findById(eventId).select('actor').lean();
    if (!ev || toId((ev as any).actor?.id) !== userId) throw new Error('Activity not found.');
    await User.updateOne(
      { _id: oid(userId) },
      { $addToSet: { hiddenActivityEventIds: eventId } }
    );
    return { success: true };
  }
  const ev = devStore.activityEvents.find((e) => toId(e._id || e.id) === eventId);
  if (!ev || toId(ev.actor?.id) !== userId) throw new Error('Activity not found.');
  const u = devStore.users.get(userId);
  if (!u) throw new Error('User not found.');
  u.hiddenActivityEventIds = u.hiddenActivityEventIds || [];
  if (!u.hiddenActivityEventIds.map(toId).includes(eventId)) {
    u.hiddenActivityEventIds.push(eventId);
    if (u.hiddenActivityEventIds.length > 500) {
      u.hiddenActivityEventIds = u.hiddenActivityEventIds.slice(-500);
    }
  }
  devStore.users.set(userId, u);
  scheduleSaveDevStore();
  return { success: true };
}

export async function unhideActivityEvent(userId: string, eventId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await User.updateOne({ _id: oid(userId) }, { $pull: { hiddenActivityEventIds: eventId } });
    return { success: true };
  }
  const u = devStore.users.get(userId);
  if (u?.hiddenActivityEventIds) {
    u.hiddenActivityEventIds = u.hiddenActivityEventIds.filter((x: any) => toId(x) !== eventId);
    devStore.users.set(userId, u);
    scheduleSaveDevStore();
  }
  return { success: true };
}
