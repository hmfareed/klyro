import mongoose from 'mongoose';
import { connectDB, TaskHistory, User, Label, Task } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export type TaskHistoryAction =
  | 'STATUS_CHANGED'
  | 'PRIORITY_CHANGED'
  | 'ASSIGNEE_CHANGED'
  | 'TITLE_CHANGED'
  | 'DESCRIPTION_CHANGED'
  | 'DUE_DATE_CHANGED'
  | 'START_DATE_CHANGED'
  | 'LABELS_CHANGED'
  | 'PARENT_CHANGED'
  | 'COMMENT_CREATED'
  | 'COMMENT_DELETED'
  | 'SUBTASK_CREATED'
  | 'FILE_ATTACHED'
  | 'FILE_REMOVED';

export interface RecordHistoryInput {
  taskId: string;
  projectId?: string | null;
  workspaceId?: string | null;
  actorId?: string | null;
  action: TaskHistoryAction;
  field?: string;
  oldValue?: string | null;
  newValue?: string | null;
  metadata?: Record<string, any>;
}

/**
 * Immutable per-task history (§28, §61). Best-effort: recording must never
 * break the action that triggered it.
 */
export async function recordTaskHistory(input: RecordHistoryInput): Promise<void> {
  try {
    if (!input.taskId) return;
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      if (!isOid(input.taskId)) return;
      await TaskHistory.create({
        taskId: new mongoose.Types.ObjectId(input.taskId),
        projectId:
          input.projectId && isOid(input.projectId)
            ? new mongoose.Types.ObjectId(input.projectId)
            : null,
        workspaceId:
          input.workspaceId && isOid(input.workspaceId)
            ? new mongoose.Types.ObjectId(input.workspaceId)
            : null,
        actorId:
          input.actorId && isOid(input.actorId)
            ? new mongoose.Types.ObjectId(input.actorId)
            : null,
        action: input.action,
        field: input.field,
        oldValue: input.oldValue ?? undefined,
        newValue: input.newValue ?? undefined,
        metadata: input.metadata || {},
      });
      return;
    }
    const id = new mongoose.Types.ObjectId().toString();
    const entry = {
      _id: id,
      id,
      taskId: input.taskId,
      projectId: input.projectId || null,
      workspaceId: input.workspaceId || null,
      actorId: input.actorId || null,
      action: input.action,
      field: input.field,
      oldValue: input.oldValue ?? null,
      newValue: input.newValue ?? null,
      metadata: input.metadata || {},
      createdAt: new Date(),
    };
    devStore.taskHistory.push(entry);
  } catch {
    // best-effort
  }
}

async function resolveActors(actorIds: string[]): Promise<Map<string, any>> {
  const map = new Map<string, any>();
  const uniq = [...new Set(actorIds.filter(Boolean))];
  if (uniq.length === 0) return map;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const oids = uniq.filter(isOid);
    if (oids.length === 0) return map;
    const users = await User.find({ _id: { $in: oids } })
      .select('name username avatarUrl')
      .lean();
    for (const u of users as any[]) {
      map.set(toId(u._id), {
        id: toId(u._id),
        name: u.name || 'User',
        username: u.username || '',
        avatarUrl: u.avatarUrl || '',
      });
    }
    return map;
  }
  for (const uid of uniq) {
    const u = devStore.users.get(uid);
    if (u) {
      map.set(uid, {
        id: uid,
        name: u.name || 'User',
        username: u.username || '',
        avatarUrl: u.avatarUrl || '',
      });
    }
  }
  return map;
}

/** Newest-first immutable history for one task, with resolved actors. */
export async function listTaskHistory(taskId: string, limit = 100): Promise<any[]> {  const lim = Math.min(Math.max(limit, 1), 200);
  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId)) return [];
    rows = await TaskHistory.find({ taskId: new mongoose.Types.ObjectId(taskId) })
      .sort({ _id: -1 })
      .limit(lim)
      .lean();
    rows = rows.map((r) => toJSON(r));
  } else {
    rows = devStore.taskHistory
      .filter((h: any) => String(h.taskId) === String(taskId))
      .sort((a: any, b: any) => +new Date(b.createdAt) - +new Date(a.createdAt))
      .slice(0, lim);
  }
  const actors = await resolveActors(rows.map((r: any) => r.actorId).filter(Boolean).map(toId));
  return rows.map((r: any) => ({
    ...r,
    actor: r.actorId ? actors.get(toId(r.actorId)) || null : null,
  }));
}

function prettyStatus(v: any): string {
  const s = String(v || 'todo');
  return s
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function prettyDate(v: any): string {
  if (!v) return 'None';
  const d = new Date(v);
  if (Number.isNaN(+d)) return 'None';
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

async function resolveUserNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniq = [...new Set(ids.filter(Boolean).map(String))];
  if (uniq.length === 0) return map;
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const users = await User.find({ _id: { $in: uniq.filter(isOid) } })
        .select('name username')
        .lean();
      for (const u of users as any[]) map.set(toId(u._id), u.name || u.username || 'User');
    } else {
      for (const uid of uniq) {
        const u = devStore.users.get(uid);
        if (u) map.set(uid, u.name || u.username || 'User');
      }
    }
  } catch {
    // best-effort
  }
  return map;
}

async function resolveLabelNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  const uniq = [...new Set(ids.filter(Boolean).map(String))];
  if (uniq.length === 0) return map;
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const labels = await Label.find({ _id: { $in: uniq.filter(isOid) } })
        .select('name')
        .lean();
      for (const l of labels as any[]) map.set(toId(l._id), l.name);
    } else {
      for (const lid of uniq) {
        const l = devStore.labels.get(lid);
        if (l) map.set(lid, l.name);
      }
    }
  } catch {
    // best-effort
  }
  return map;
}

async function resolveTaskTitle(id: string): Promise<string> {
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      if (!isOid(id)) return id.slice(-6);
      const t = await Task.findById(id).select('title key').lean();
      if (!t) return id.slice(-6);
      return (t as any).key || (t as any).title || id.slice(-6);
    }
    const t = devStore.tasks.get(id);
    if (!t) return id.slice(-6);
    return t.key || t.title || id.slice(-6);
  } catch {
    return String(id).slice(-6);
  }
}

const arrIds = (v: any): string[] =>
  (Array.isArray(v) ? v : [])
    .map((x: any) => String(x?._id || x?.id || x || ''))
    .filter(Boolean);

const sameIdSet = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((x) => set.has(x));
};

/**
 * Diff tracked fields between a task snapshot and normalized updates,
 * recording one immutable history row per changed field. Called from
 * updateTask after a successful write. Best-effort throughout.
 */
export async function recordUpdateHistory(
  before: any,
  normalized: Record<string, any>,
  ctx: { taskId: string; projectId?: string | null; workspaceId?: string | null; actorId?: string | null }
): Promise<void> {
  try {
    if (!before) return;
    const base = {
      taskId: ctx.taskId,
      projectId: ctx.projectId || null,
      workspaceId: ctx.workspaceId || null,
      actorId: ctx.actorId || null,
    };
    if (normalized.status && normalized.status !== before.status) {
      await recordTaskHistory({
        ...base,
        action: 'STATUS_CHANGED',
        field: 'status',
        oldValue: prettyStatus(before.status),
        newValue: prettyStatus(normalized.status),
      });
    }
    if (normalized.priority && normalized.priority !== before.priority) {
      await recordTaskHistory({
        ...base,
        action: 'PRIORITY_CHANGED',
        field: 'priority',
        oldValue: String(before.priority || 'medium'),
        newValue: String(normalized.priority),
      });
    }
    if (normalized.title && normalized.title !== before.title) {
      await recordTaskHistory({
        ...base,
        action: 'TITLE_CHANGED',
        field: 'title',
        oldValue: String(before.title || '').slice(0, 140),
        newValue: String(normalized.title).slice(0, 140),
      });
    }
    if ('description' in normalized && normalized.description !== before.description) {
      await recordTaskHistory({ ...base, action: 'DESCRIPTION_CHANGED', field: 'description' });
    }
    if ('dueDate' in normalized) {
      const oldD = before.dueDate ? +new Date(before.dueDate) : null;
      const newD = normalized.dueDate ? +new Date(normalized.dueDate) : null;
      if (oldD !== newD) {
        await recordTaskHistory({
          ...base,
          action: 'DUE_DATE_CHANGED',
          field: 'dueDate',
          oldValue: prettyDate(before.dueDate),
          newValue: prettyDate(normalized.dueDate),
        });
      }
    }
    if ('startDate' in normalized) {
      const oldD = before.startDate ? +new Date(before.startDate) : null;
      const newD = normalized.startDate ? +new Date(normalized.startDate) : null;
      if (oldD !== newD) {
        await recordTaskHistory({
          ...base,
          action: 'START_DATE_CHANGED',
          field: 'startDate',
          oldValue: prettyDate(before.startDate),
          newValue: prettyDate(normalized.startDate),
        });
      }
    }
    if (normalized.assigneeIds) {
      const oldA = arrIds(before.assigneeIds);
      const newA = arrIds(normalized.assigneeIds.map(String));
      if (!sameIdSet(oldA, newA)) {
        const names = await resolveUserNames([...oldA, ...newA]);
        const fmt = (ids: string[]) =>
          ids.length === 0 ? 'Unassigned' : ids.map((id) => names.get(id) || 'Someone').join(', ');
        await recordTaskHistory({
          ...base,
          action: 'ASSIGNEE_CHANGED',
          field: 'assignee',
          oldValue: fmt(oldA),
          newValue: fmt(newA),
        });
      }
    }
    if (normalized.labelIds) {
      const oldL = arrIds(before.labelIds);
      const newL = arrIds(normalized.labelIds.map(String));
      if (!sameIdSet(oldL, newL)) {
        const names = await resolveLabelNames([...oldL, ...newL]);
        const fmt = (ids: string[]) =>
          ids.length === 0 ? 'None' : ids.map((id) => names.get(id) || 'Label').join(', ');
        await recordTaskHistory({
          ...base,
          action: 'LABELS_CHANGED',
          field: 'labels',
          oldValue: fmt(oldL),
          newValue: fmt(newL),
        });
      }
    }
    if ('parentId' in normalized) {
      const oldP = before.parentId ? String(before.parentId) : '';
      const newP = normalized.parentId ? String(normalized.parentId) : '';
      if (oldP !== newP) {
        await recordTaskHistory({
          ...base,
          action: 'PARENT_CHANGED',
          field: 'parent',
          oldValue: oldP ? await resolveTaskTitle(oldP) : 'None',
          newValue: newP ? await resolveTaskTitle(newP) : 'None',
        });
      }
    }
  } catch {
    // history must never break updates
  }
}
