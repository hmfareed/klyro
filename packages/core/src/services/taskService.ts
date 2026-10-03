import mongoose from 'mongoose';
import { connectDB, Project, Task, TaskAccess, Workspace } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import { notifyTaskCompleted } from './notificationService';
import { recordTaskHistory, recordUpdateHistory } from './taskHistoryService';
import { notifyTaskWatchers } from './taskWatcherService';
import { triggerAutomations } from './automationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

/** Emit task.completed only on a real transition into done (§29). */
async function maybeEmitTaskCompleted(beforeStatus: string | undefined, task: any, actorId?: string) {
  if (!actorId) return;
  if (beforeStatus === 'done' || task.status !== 'done') return;
  const taskId = toId(task._id || task.id);
  const projectId = task.projectId ? toId(task.projectId) : undefined;
  const workspaceId = task.workspaceId ? toId(task.workspaceId) : undefined;
  await emitActivity({
    workspaceId: workspaceId || '',
    projectId,
    actorId,
    verb: 'task.completed',
    entityType: 'task',
    entityId: taskId,
    entityTitle: task.title || 'a task',
  });
  // Notify the task owner (and project owner) when someone else finishes it.
  try {
    const recipients = new Set<string>();
    if (task.ownerId && toId(task.ownerId) !== actorId) recipients.add(toId(task.ownerId));
    if (projectId) {
      const mongoOk = await isMongoAvailable();
      let ownerId: string | null = null;
      if (mongoOk) {
        await connectDB();
        const p = await Project.findById(projectId).select('ownerId').lean();
        ownerId = p ? toId((p as any).ownerId) : null;
      } else {
        const p = devStore.projects.get(projectId);
        ownerId = p ? toId(p.ownerId) : null;
      }
      if (ownerId && ownerId !== actorId) recipients.add(ownerId);
    }
    for (const rid of recipients) {
      await notifyTaskCompleted(rid, actorId, { id: taskId, title: task.title || 'a task', projectId, workspaceId });
    }
  } catch {
    // best-effort
  }
}

function normalizePriority(p?: string): string {
  if (!p) return 'medium';
  if (p === 'no_priority') return 'none';
  return p;
}

function normalizeStatus(s?: string): string {
  if (!s) return 'todo';
  if (s === 'cancelled') return 'canceled';
  return s;
}

export interface CreateTaskOptions {
  title: string;
  description?: string;
  type?: string;
  status?: string;
  priority?: string;
  projectId?: string | null;
  teamId?: string | null;
  assigneeIds?: string[];
  ownerId?: string;
  labelIds?: string[];
  milestoneId?: string;
  parentId?: string;
  startDate?: string;
  dueDate?: string;
  estimateHours?: number;
}

// Spec §2, §5-6: personal tasks (no project) get KT-<seq> via workspace
// taskSeq; project tasks get <PROJECTKEY>-<seq>. Owner recorded + OWNER
// TaskAccess row so sharing never duplicates the canonical task (§74).
export async function createTask(
  projectId: string | null,
  workspaceId: string,
  userId: string,
  input: CreateTaskOptions
) {
  const normalized = {
    ...input,
    status: normalizeStatus(input.status),
    priority: normalizePriority(input.priority),
  };
  const effectiveProjectId = input.projectId !== undefined ? input.projectId : projectId;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const session = await mongoose.startSession();
    try {
      let task: any;
      await session.withTransaction(async () => {
        let taskNumber: number;
        let taskKey: string;

        if (effectiveProjectId) {
          const project = await Project.findOneAndUpdate(
            { _id: new mongoose.Types.ObjectId(effectiveProjectId) },
            { $inc: { taskSeq: 1, 'progress.counts.total': 1 } },
            { session, returnDocument: 'after' }
          );
          if (!project) throw new Error('Project not found');
          taskNumber = project.taskSeq;
          taskKey = `${project.key}-${taskNumber}`;
        } else {
          const ws = await Workspace.findOneAndUpdate(
            { _id: new mongoose.Types.ObjectId(workspaceId) },
            { $inc: { taskSeq: 1 } },
            { session, returnDocument: 'after' }
          );
          if (!ws) throw new Error('Workspace not found');
          taskNumber = (ws as any).taskSeq || 1;
          taskKey = `KT-${taskNumber}`;
        }

        const tasks = await Task.create(
          [
            {
              projectId: effectiveProjectId
                ? new mongoose.Types.ObjectId(effectiveProjectId)
                : undefined,
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              number: taskNumber,
              key: taskKey,
              title: normalized.title.trim(),
              description: normalized.description || '',
              type: normalized.type || 'task',
              status: normalized.status || 'todo',
              priority: normalized.priority || 'medium',
              ownerId: new mongoose.Types.ObjectId(normalized.ownerId || userId),
              teamId: normalized.teamId ? new mongoose.Types.ObjectId(normalized.teamId) : undefined,
              assigneeIds: (normalized.assigneeIds || []).map((id) => new mongoose.Types.ObjectId(id)),
              reporterId: new mongoose.Types.ObjectId(userId),
              labelIds: (normalized.labelIds || []).map((id) => new mongoose.Types.ObjectId(id)),
              milestoneId: normalized.milestoneId ? new mongoose.Types.ObjectId(normalized.milestoneId) : undefined,
              parentId: normalized.parentId ? new mongoose.Types.ObjectId(normalized.parentId) : undefined,
              startDate: normalized.startDate ? new Date(normalized.startDate) : undefined,
              dueDate: normalized.dueDate ? new Date(normalized.dueDate) : undefined,
              estimateHours: normalized.estimateHours,
              boardOrder: '0|hzzzzz:',
              spentSeconds: 0,
              checklist: [],
              attachments: [],
              blockedBy: [],
              blocks: [],
              version: 1,
              archivedAt: null,
              trashedAt: null,
            } as any,
          ],
          { session }
        );
        task = tasks[0];

        // Owner access row — the canonical-task rule (§74) starts here.
        await TaskAccess.updateOne(
          { taskId: task._id, userId: new mongoose.Types.ObjectId(userId) },
          { $set: { role: 'owner', source: 'OWNER' } },
          { upsert: true, session }
        );

        // If this is a subtask, update parent's subtask counter
        if (normalized.parentId) {
          await Task.updateOne(
            { _id: new mongoose.Types.ObjectId(normalized.parentId) },
            { $inc: { 'counters.subtasks': 1 } },
            { session }
          );
        }
      });
      triggerAutomations({
        type: 'task.created',
        workspaceId,
        projectId: effectiveProjectId || undefined,
        actorId: userId,
        data: { taskId: toId(task._id), task: toJSON(task) },
      }).catch(() => {});
      if (normalized.parentId) {
        try {
          const parent = await Task.findById(normalized.parentId)
            .select('projectId workspaceId key title')
            .lean();
          await recordTaskHistory({
            taskId: String(normalized.parentId),
            projectId: parent ? toId((parent as any).projectId) : null,
            workspaceId: parent ? toId((parent as any).workspaceId) : null,
            actorId: userId,
            action: 'SUBTASK_CREATED',
            newValue: toJSON(task)?.key || toJSON(task)?.title || 'Subtask',
            metadata: { subtaskId: toId(task._id) },
          });
        } catch {
          // best-effort
        }
      }
      return toJSON(task);
    } finally {
      await session.endSession();
    }
  }

  // In-memory fallback
  const id = `task-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  let taskNumber: number;
  let taskKey: string;
  if (effectiveProjectId) {
    const p = devStore.projects.get(effectiveProjectId);
    if (!p) throw new Error('Project not found');
    taskNumber = (p.taskSeq || 0) + 1;
    p.taskSeq = taskNumber;
    if (p.progress?.counts) p.progress.counts.total = (p.progress.counts.total || 0) + 1;
    taskKey = `${p.key || 'KLY'}-${taskNumber}`;
  } else {
    const ws: any = devStore.workspaces.get(workspaceId);
    if (!ws) throw new Error('Workspace not found');
    taskNumber = (ws.taskSeq || 0) + 1;
    ws.taskSeq = taskNumber;
    taskKey = `KT-${taskNumber}`;
  }

  const task = {
    _id: id,
    id,
    projectId: effectiveProjectId || null,
    workspaceId,
    number: taskNumber,
    key: taskKey,
    title: normalized.title.trim(),
    description: normalized.description || '',
    type: normalized.type || 'task',
    status: normalized.status || 'todo',
    priority: normalized.priority || 'medium',
    ownerId: normalized.ownerId || userId,
    teamId: normalized.teamId || null,
    assigneeIds: normalized.assigneeIds || [],
    reporterId: userId,
    labelIds: normalized.labelIds || [],
    milestoneId: normalized.milestoneId,
    parentId: normalized.parentId,
    startDate: normalized.startDate ? new Date(normalized.startDate) : undefined,
    dueDate: normalized.dueDate ? new Date(normalized.dueDate) : undefined,
    estimateHours: normalized.estimateHours,
    boardOrder: '0|hzzzzz:',
    spentSeconds: 0,
    checklist: [],
    attachments: [],
    blockedBy: [],
    blocks: [],
    version: 1,
    archivedAt: null,
    trashedAt: null,
    completedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.tasks.set(id, task);
  devStore.taskAccesses.set(`${id}:${userId}`, {
    id: `${id}:${userId}`,
    taskId: id,
    userId,
    role: 'owner',
    source: 'OWNER',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  triggerAutomations({
    type: 'task.created',
    workspaceId,
    projectId: effectiveProjectId || undefined,
    actorId: userId,
    data: { taskId: id, task: toJSON(task) },
  }).catch(() => {});
  if (normalized.parentId) {
    try {
      const parent = devStore.tasks.get(String(normalized.parentId));
      await recordTaskHistory({
        taskId: String(normalized.parentId),
        projectId: parent?.projectId ? toId(parent.projectId) : null,
        workspaceId: parent?.workspaceId ? toId(parent.workspaceId) : null,
        actorId: userId,
        action: 'SUBTASK_CREATED',
        newValue: taskKey,
        metadata: { subtaskId: id },
      });
    } catch {
      // best-effort
    }
  }
  return toJSON(task);
}

// Convenience wrapper for personal (workspace-level) tasks — §2.
export async function createWorkspaceTask(
  workspaceId: string,
  userId: string,
  input: CreateTaskOptions
) {
  return createTask(null, workspaceId, userId, { ...input, projectId: null });
}

export async function getTaskById(taskId: string) {
  if (!taskId) return null;
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    let task = null;
    if (mongoose.isValidObjectId(taskId)) {
      task = await Task.findById(taskId).lean();
    }
    if (!task) {
      task = await Task.findOne({
        $or: [
          { key: taskId },
          { key: taskId.toUpperCase() },
        ],
      }).lean();
    }
    return task ? toJSON(task) : null;
  }
  let t = devStore.tasks.get(taskId);
  if (!t) {
    const upper = taskId.toUpperCase();
    for (const item of devStore.tasks.values()) {
      if (item.key?.toUpperCase() === upper) {
        t = item;
        break;
      }
    }
  }
  return t ? toJSON(t) : null;
}

export async function getTaskByKey(projectId: string, taskNumber: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findOne({
      projectId: new mongoose.Types.ObjectId(projectId),
      number: taskNumber,
    }).lean();
    return task ? toJSON(task) : null;
  }

  for (const t of devStore.tasks.values()) {
    if (t.projectId === projectId && t.number === taskNumber) return toJSON(t);
  }
  return null;
}

export async function getProjectTasks(
  projectId: string,
  opts: {
    limit?: number;
    cursor?: string;
    status?: string;
    priority?: string;
    assigneeId?: string;
    milestoneId?: string;
    parentId?: string | null;
    sortBy?: string;
    includeArchived?: boolean;
    includeTrashed?: boolean;
  } = {}
) {
  const mongoOk = await isMongoAvailable();
  const { limit = 30, cursor, status, priority, assigneeId, milestoneId, parentId, sortBy, includeArchived, includeTrashed } = opts;

  if (mongoOk) {
    await connectDB();
    const filter: any = { projectId: new mongoose.Types.ObjectId(projectId) };
    if (!includeArchived) filter.archivedAt = null;
    if (!includeTrashed) filter.trashedAt = null;
    if (cursor) filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (assigneeId) filter.assigneeIds = new mongoose.Types.ObjectId(assigneeId);
    if (milestoneId) filter.milestoneId = new mongoose.Types.ObjectId(milestoneId);
    if (parentId === null) filter.parentId = { $exists: false };
    else if (parentId) filter.parentId = new mongoose.Types.ObjectId(parentId);

    let sort: any = { _id: -1 };
    if (sortBy === 'boardOrder') sort = { status: 1, boardOrder: 1 };
    if (sortBy === 'priority') sort = { priority: 1, _id: -1 };
    if (sortBy === 'dueDate') sort = { dueDate: 1, _id: -1 };

    const tasks = await Task.find(filter).sort(sort).limit(limit + 1).lean();
    const hasMore = tasks.length > limit;
    const data = hasMore ? tasks.slice(0, -1) : tasks;

    return {
      data: data.map(toJSON),
      nextCursor: hasMore ? (data[data.length - 1] as any)._id.toString() : null,
    };
  }

  const list: any[] = [];
  for (const t of devStore.tasks.values()) {
    if ((t.projectId || null) === (projectId || null) || t.projectId === projectId) {
      if (!includeArchived && t.archivedAt) continue;
      if (!includeTrashed && t.trashedAt) continue;
      if (status && t.status !== status) continue;
      if (priority && t.priority !== priority) continue;
      if (assigneeId && !t.assigneeIds?.includes(assigneeId)) continue;
      if (milestoneId && t.milestoneId !== milestoneId) continue;
      if (parentId === null && t.parentId) continue;
      if (parentId && t.parentId !== parentId) continue;
      list.push(t);
    }
  }

  const hasMore = list.length > limit;
  const data = hasMore ? list.slice(0, -1) : list;
  return {
    data: data.map(toJSON),
    nextCursor: null,
  };
}

// Spec §46: My Tasks sections — mine | shared_with_me | assigned_to_me |
// created_by_me | joined | completed | archived | all
export async function getWorkspaceTasks(
  workspaceId: string,
  userId: string,
  opts: {
    filter?: string;
    limit?: number;
    status?: string;
    priority?: string;
    sortBy?: string;
  } = {}
) {
  const { filter = 'all', limit = 50, status, priority, sortBy } = opts;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    // Tasks the user can see: owned workspace tasks + explicit TaskAccess rows.
    const accesses = await TaskAccess.find({
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
    const accessibleIds = new Set(accesses.map((a) => a.taskId.toString()));

    const base: any = {
      $or: [
        { workspaceId: new mongoose.Types.ObjectId(workspaceId), trashedAt: null },
        { _id: { $in: [...accessibleIds].map((id) => new mongoose.Types.ObjectId(id)) } },
      ],
    };
    if (status) base.status = status;
    if (priority) base.priority = priority;
    if (filter === 'completed') base.status = 'done';
    if (filter === 'archived') base.archivedAt = { $ne: null };
    else if (filter !== 'all') base.archivedAt = null;

    let sort: any = { _id: -1 };
    if (sortBy === 'dueDate') sort = { dueDate: 1, _id: -1 };
    if (sortBy === 'priority') sort = { priority: 1, _id: -1 };

    let tasks = await Task.find(base).sort(sort).limit(200).lean();

    const ownerIds = new Set(
      accesses.filter((a) => a.role === 'owner').map((a) => a.taskId.toString())
    );
    tasks = tasks.filter((t: any) => {
      const id = t._id.toString();
      const isOwner =
        ownerIds.has(id) ||
        t.reporterId?.toString() === userId ||
        (t.ownerId && t.ownerId.toString() === userId);
      const isAssigned = (t.assigneeIds || []).some((a: any) => a.toString() === userId);
      const hasAccess = accessibleIds.has(id);
      switch (filter) {
        case 'mine':
          return isOwner && t.workspaceId.toString() === workspaceId;
        case 'shared_with_me':
          return hasAccess && !isOwner;
        case 'assigned_to_me':
          return isAssigned;
        case 'created_by_me':
          return t.reporterId?.toString() === userId;
        case 'joined':
          return accesses.some(
            (a) => a.taskId.toString() === id && a.source === 'SHARE_KEY'
          );
        case 'completed':
          return t.status === 'done';
        case 'archived':
          return !!t.archivedAt;
        default:
          return true;
      }
    });

    return { data: tasks.slice(0, limit).map(toJSON), total: tasks.length };
  }

  // In-memory fallback
  const accessible = new Map<string, any>();
  for (const a of devStore.taskAccesses.values()) {
    if (a.userId === userId) accessible.set(a.taskId, a);
  }
  let list = [...devStore.tasks.values()].filter((t: any) => {
    if (t.trashedAt) return false;
    const inWs = t.workspaceId === workspaceId;
    const hasAccess = accessible.has(t._id || t.id);
    return inWs || hasAccess;
  });
  list = list.filter((t: any) => {
    const id = t._id || t.id;
    const acc = accessible.get(id);
    const isOwner = acc?.role === 'owner' || t.reporterId === userId || t.ownerId === userId;
    const isAssigned = t.assigneeIds?.includes(userId);
    if (status && t.status !== status) return false;
    if (priority && t.priority !== priority) return false;
    switch (filter) {
      case 'mine':
        return isOwner && t.workspaceId === workspaceId;
      case 'shared_with_me':
        return !!acc && !isOwner;
      case 'assigned_to_me':
        return !!isAssigned;
      case 'created_by_me':
        return t.reporterId === userId;
      case 'joined':
        return acc?.source === 'SHARE_KEY';
      case 'completed':
        return t.status === 'done';
      case 'archived':
        return !!t.archivedAt;
      default:
        return filter === 'all' ? !t.archivedAt : true;
    }
  });
  return { data: list.slice(0, limit).map(toJSON), total: list.length };
}

export async function updateTask(taskId: string, updates: Record<string, any>, opts?: { actorId?: string }) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk && !mongoose.isValidObjectId(taskId)) {
    const existing = await getTaskById(taskId);
    if (existing?.id) taskId = existing.id;
  } else if (!mongoOk && !devStore.tasks.has(taskId)) {
    const existing = await getTaskById(taskId);
    if (existing?.id) taskId = existing.id;
  }
  const { expectedVersion, ...rest } = updates;
  const normalized: Record<string, any> = { ...rest };
  if (normalized.status) normalized.status = normalizeStatus(normalized.status);
  if (normalized.priority) normalized.priority = normalizePriority(normalized.priority);

  if (normalized.startDate) normalized.startDate = new Date(normalized.startDate);
  if (normalized.dueDate) normalized.dueDate = new Date(normalized.dueDate);
  if (normalized.startDate === null) normalized.startDate = null;
  if (normalized.dueDate === null) normalized.dueDate = null;

  if (normalized.status === 'done') {
    normalized.completedAt = new Date();
  } else if (normalized.status && normalized.status !== 'done') {
    normalized.completedAt = null;
  }

  // §6.4: Dependency Rules — cannot mark task done if blocked by open tasks (unless force override is provided)
  if (normalized.status === 'done' && !(opts as any)?.force) {
    if (mongoOk) {
      await connectDB();
      const current = await Task.findById(taskId).select('blockedBy').lean();
      const blockerIds = (current as any)?.blockedBy || [];
      if (blockerIds.length > 0) {
        const unfinished = await Task.countDocuments({
          _id: { $in: blockerIds },
          status: { $nin: ['done', 'canceled', 'cancelled'] },
        });
        if (unfinished > 0) {
          const err: any = new Error(
            `Cannot mark task as done: it is blocked by ${unfinished} unfinished task${unfinished > 1 ? 's' : ''}.`
          );
          err.code = 'TASK_BLOCKED';
          err.status = 400;
          throw err;
        }
      }
    } else {
      const current = devStore.tasks.get(taskId);
      const blockerIds = current?.blockedBy || [];
      if (blockerIds.length > 0) {
        const unfinished = blockerIds.filter((bid: string) => {
          const b = devStore.tasks.get(bid);
          return b && b.status !== 'done' && b.status !== 'canceled' && b.status !== 'cancelled';
        }).length;
        if (unfinished > 0) {
          const err: any = new Error(
            `Cannot mark task as done: it is blocked by ${unfinished} unfinished task${unfinished > 1 ? 's' : ''}.`
          );
          err.code = 'TASK_BLOCKED';
          err.status = 400;
          throw err;
        }
      }
    }
  }

  if (mongoOk) {
    await connectDB();
    let beforeStatus: string | undefined;
    let beforeDoc: any = null;
    try {
      beforeDoc = await Task.findById(taskId)
        .select(
          'status priority assigneeIds title description dueDate startDate labelIds parentId projectId workspaceId key'
        )
        .lean();
    } catch {
      beforeDoc = null;
    }
    if (normalized.status === 'done' && opts?.actorId) {
      const before = await Task.findById(taskId).select('status').lean();
      beforeStatus = (before as any)?.status;
    }
    if (expectedVersion !== undefined) {
      const current = await Task.findById(taskId).select('version').lean();
      if (!current) return null;
      if ((current as any).version !== expectedVersion) {
        const err: any = new Error('Task was modified by someone else. Please reload.');
        err.code = 'VERSION_CONFLICT';
        err.status = 409;
        throw err;
      }
      normalized.version = expectedVersion + 1;
    } else {
      normalized.version = undefined;
    }
    const inc: any = {};
    let setDoc = normalized;
    if (normalized.version !== undefined) {
      const { version, ...withoutVersion } = normalized;
      setDoc = withoutVersion;
      inc.version = 1;
    }
    if (setDoc.assigneeIds) {
      setDoc.assigneeIds = setDoc.assigneeIds.map((id: string) => new mongoose.Types.ObjectId(id));
    }
    if (setDoc.labelIds) {
      setDoc.labelIds = setDoc.labelIds.map((id: string) => new mongoose.Types.ObjectId(id));
    }
    if (setDoc.milestoneId) setDoc.milestoneId = new mongoose.Types.ObjectId(setDoc.milestoneId);
    if (setDoc.milestoneId === null) setDoc.milestoneId = null;
    if (setDoc.ownerId) setDoc.ownerId = new mongoose.Types.ObjectId(setDoc.ownerId);
    if (setDoc.teamId === null) setDoc.teamId = null;
    else if (setDoc.teamId) setDoc.teamId = new mongoose.Types.ObjectId(setDoc.teamId);
    if (setDoc.projectId === null) setDoc.projectId = null;
    else if (setDoc.projectId) setDoc.projectId = new mongoose.Types.ObjectId(setDoc.projectId);

    const updateDoc: any = { $set: setDoc };
    if (Object.keys(inc).length) updateDoc.$inc = inc;
    else updateDoc.$inc = { version: 1 };

    const task = await Task.findByIdAndUpdate(taskId, updateDoc, {
      new: true,
      runValidators: true,
    }).lean();
    if (task) {
      await maybeEmitTaskCompleted(beforeStatus, task, opts?.actorId);
      // Project move: carry subtasks along, drop space-scoped fields that no
      // longer apply (labels, milestone) unless explicitly re-set in this call.
      const movedProject =
        normalized.projectId && beforeDoc
          ? String(normalized.projectId) !== String((beforeDoc as any).projectId || '')
          : false;
      if (movedProject) {
        try {
          await Task.updateMany(
            { parentId: new mongoose.Types.ObjectId(taskId) },
            {
              $set: {
                projectId: new mongoose.Types.ObjectId(String(normalized.projectId)),
                labelIds: [],
                milestoneId: null,
              },
              $inc: { version: 1 },
            }
          );
          const clearDoc: any = {};
          if (!('labelIds' in rest)) {
            clearDoc.labelIds = [];
            (task as any).labelIds = [];
          }
          if (!('milestoneId' in rest)) {
            clearDoc.milestoneId = null;
            (task as any).milestoneId = null;
          }
          if (Object.keys(clearDoc).length > 0) {
            await Task.updateOne(
              { _id: new mongoose.Types.ObjectId(taskId) },
              { $set: clearDoc }
            );
          }
        } catch {
          // best-effort: the move itself already succeeded
        }
      }
      await recordUpdateHistory(beforeDoc, normalized, {
        taskId,
        projectId: (task as any).projectId ? toId((task as any).projectId) : null,
        workspaceId: (task as any).workspaceId ? toId((task as any).workspaceId) : null,
        actorId: opts?.actorId || null,
      });
      if (normalized.status && beforeDoc && normalized.status !== beforeDoc.status) {
        await notifyTaskWatchers(taskId, opts?.actorId || '', {
          type: 'TASK_STATUS_CHANGED',
          title: `${(task as any).key || 'Task'} moved to ${normalized.status}`,
          projectId: (task as any).projectId ? toId((task as any).projectId) : undefined,
          workspaceId: (task as any).workspaceId ? toId((task as any).workspaceId) : undefined,
        });
      }
      if (normalized.status) {
        triggerAutomations({
          type: 'task.status_changed',
          workspaceId: toId((task as any).workspaceId),
          projectId: (task as any).projectId ? toId((task as any).projectId) : undefined,
          actorId: opts?.actorId,
          data: { taskId, task: toJSON(task), status: normalized.status },
        }).catch(() => {});
      }
      if (normalized.priority) {
        triggerAutomations({
          type: 'task.priority_changed',
          workspaceId: toId((task as any).workspaceId),
          projectId: (task as any).projectId ? toId((task as any).projectId) : undefined,
          actorId: opts?.actorId,
          data: { taskId, task: toJSON(task), priority: normalized.priority },
        }).catch(() => {});
      }
      return toJSON(task);
    }
    return null;
  }

  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  if (expectedVersion !== undefined && (t.version || 1) !== expectedVersion) {
    const err: any = new Error('Task was modified by someone else. Please reload.');
    err.code = 'VERSION_CONFLICT';
    err.status = 409;
    throw err;
  }
  const updated = {
    ...t,
    ...normalized,
    version: (t.version || 1) + 1,
    updatedAt: new Date(),
  };
  devStore.tasks.set(taskId, updated);
  await maybeEmitTaskCompleted(t.status, updated, opts?.actorId);
  if (normalized.projectId && String(normalized.projectId) !== String(t.projectId || '')) {
    try {
      for (const sub of devStore.tasks.values()) {
        if (String(sub.parentId || '') === String(taskId)) {
          devStore.tasks.set(sub._id || sub.id, {
            ...sub,
            projectId: normalized.projectId,
            labelIds: [],
            milestoneId: null,
            version: (sub.version || 1) + 1,
            updatedAt: new Date(),
          });
        }
      }
      if (!('labelIds' in rest)) updated.labelIds = [];
      if (!('milestoneId' in rest)) updated.milestoneId = null;
      devStore.tasks.set(taskId, updated);
    } catch {
      // best-effort
    }
  }
  await recordUpdateHistory(t, normalized, {
    taskId,
    projectId: updated.projectId ? toId(updated.projectId) : null,
    workspaceId: updated.workspaceId ? toId(updated.workspaceId) : null,
    actorId: opts?.actorId || null,
  });
  if (normalized.status && normalized.status !== t.status) {
    await notifyTaskWatchers(taskId, opts?.actorId || '', {
      type: 'TASK_STATUS_CHANGED',
      title: `${updated.key || 'Task'} moved to ${normalized.status}`,
      projectId: updated.projectId ? toId(updated.projectId) : undefined,
      workspaceId: updated.workspaceId ? toId(updated.workspaceId) : undefined,
    });
  }
  if (normalized.status) {
    triggerAutomations({
      type: 'task.status_changed',
      workspaceId: toId(updated.workspaceId),
      projectId: updated.projectId ? toId(updated.projectId) : undefined,
      actorId: opts?.actorId,
      data: { taskId, task: toJSON(updated), status: normalized.status },
    }).catch(() => {});
  }
  if (normalized.priority) {
    triggerAutomations({
      type: 'task.priority_changed',
      workspaceId: toId(updated.workspaceId),
      projectId: updated.projectId ? toId(updated.projectId) : undefined,
      actorId: opts?.actorId,
      data: { taskId, task: toJSON(updated), priority: normalized.priority },
    }).catch(() => {});
  }
  return toJSON(updated);
}

export async function moveTask(taskId: string, status: string, boardOrder?: string, opts?: { actorId?: string }) {
  const mongoOk = await isMongoAvailable();
  const normalizedStatus = normalizeStatus(status);
  const updateFields: any = { status: normalizedStatus };
  if (boardOrder) updateFields.boardOrder = boardOrder;
  if (normalizedStatus === 'done') updateFields.completedAt = new Date();
  else updateFields.completedAt = null;

  if (mongoOk) {
    await connectDB();
    let beforeStatus: string | undefined;
    const beforeMove = await Task.findById(taskId).select('status projectId workspaceId key title').lean();
    beforeStatus = (beforeMove as any)?.status;
    const task = await Task.findByIdAndUpdate(
      taskId,
      { $set: updateFields, $inc: { version: 1 } },
      { new: true }
    ).lean();
    if (task && (task as any).projectId) {
      updateProjectProgress((task as any).projectId.toString()).catch(console.error);
    }
    if (task) await maybeEmitTaskCompleted(beforeStatus, task, opts?.actorId);
    if (task && beforeMove && normalizedStatus !== (beforeMove as any)?.status) {
      await recordTaskHistory({
        taskId,
        projectId: (beforeMove as any).projectId ? toId((beforeMove as any).projectId) : null,
        workspaceId: (beforeMove as any).workspaceId ? toId((beforeMove as any).workspaceId) : null,
        actorId: opts?.actorId || null,
        action: 'STATUS_CHANGED',
        field: 'status',
        oldValue: String((beforeMove as any)?.status || 'todo'),
        newValue: String(normalizedStatus),
      });
      await notifyTaskWatchers(taskId, opts?.actorId || '', {
        type: 'TASK_STATUS_CHANGED',
        title: `${(task as any).key || 'Task'} moved to ${normalizedStatus}`,
        projectId: (beforeMove as any).projectId ? toId((beforeMove as any).projectId) : undefined,
        workspaceId: (beforeMove as any).workspaceId ? toId((beforeMove as any).workspaceId) : undefined,
      });
    }
    return task ? toJSON(task) : null;
  }

  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  const updated = { ...t, ...updateFields, version: (t.version || 1) + 1, updatedAt: new Date() };
  devStore.tasks.set(taskId, updated);
  await maybeEmitTaskCompleted(t.status, updated, opts?.actorId);
  if (normalizedStatus !== t.status) {
    await recordTaskHistory({
      taskId,
      projectId: t.projectId ? toId(t.projectId) : null,
      workspaceId: t.workspaceId ? toId(t.workspaceId) : null,
      actorId: opts?.actorId || null,
      action: 'STATUS_CHANGED',
      field: 'status',
      oldValue: String(t.status || 'todo'),
      newValue: String(normalizedStatus),
    });
    await notifyTaskWatchers(taskId, opts?.actorId || '', {
      type: 'TASK_STATUS_CHANGED',
      title: `${updated.key || 'Task'} moved to ${normalizedStatus}`,
      projectId: updated.projectId ? toId(updated.projectId) : undefined,
      workspaceId: updated.workspaceId ? toId(updated.workspaceId) : undefined,
    });
  }

  const p = devStore.projects.get(t.projectId);
  if (p?.progress?.counts) {
    let done = 0;
    let inProgress = 0;
    let total = 0;
    for (const item of devStore.tasks.values()) {
      if (item.projectId === t.projectId) {
        total++;
        if (item.status === 'done') done++;
        if (item.status === 'in_progress') inProgress++;
      }
    }
    p.progress.counts.done = done;
    p.progress.counts.inProgress = inProgress;
    p.progress.counts.total = total;
    p.progress.percent = total > 0 ? Math.round((done / total) * 100) : 0;
  }

  return toJSON(updated);
}

export async function deleteTask(taskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const { TaskShareLink } = await import('@klyro/db');
    let task = null;
    if (mongoose.isValidObjectId(taskId)) {
      task = await Task.findById(taskId);
    }
    if (!task) {
      task = await Task.findOne({
        $or: [{ key: taskId }, { key: taskId.toUpperCase() }],
      });
    }
    if (!task) throw new Error('Task not found');

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Task.deleteOne({ _id: task._id }, { session });
        if (task.projectId) {
          await Project.updateOne({ _id: task.projectId }, { $inc: { 'progress.counts.total': -1 } }, { session });
        }
        if (task.parentId) {
          await Task.updateOne({ _id: task.parentId }, { $inc: { 'counters.subtasks': -1 } }, { session });
        }
        await Task.updateMany({ blockedBy: task._id }, { $pull: { blockedBy: task._id } }, { session });
        await Task.updateMany({ blocks: task._id }, { $pull: { blocks: task._id } }, { session });
        await TaskAccess.deleteMany({ taskId: task._id }, { session });
        await TaskShareLink.deleteMany({ taskId: task._id }, { session });
      });
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  const t = devStore.tasks.get(taskId);
  if (t) {
    devStore.tasks.delete(taskId);
    for (const [k, a] of devStore.taskAccesses.entries()) {
      if (a.taskId === taskId) devStore.taskAccesses.delete(k);
    }
    for (const [k, l] of devStore.taskShareLinks.entries()) {
      if (l.taskId === taskId) devStore.taskShareLinks.delete(k);
    }
    if (t.projectId) {
      const p = devStore.projects.get(t.projectId);
      if (p?.progress?.counts) p.progress.counts.total = Math.max(0, (p.progress.counts.total || 1) - 1);
    }
  }
  return { success: true };
}

// Spec §64: Active → Archived → Trash → Permanent deletion
export async function archiveTask(taskId: string) {
  return updateTask(taskId, {});
}

export async function setTaskArchived(taskId: string, archived: boolean) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findByIdAndUpdate(
      taskId,
      { $set: { archivedAt: archived ? new Date() : null }, $inc: { version: 1 } },
      { new: true }
    ).lean();
    return task ? toJSON(task) : null;
  }
  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  t.archivedAt = archived ? new Date() : null;
  t.version = (t.version || 1) + 1;
  t.updatedAt = new Date();
  devStore.tasks.set(taskId, t);
  return toJSON(t);
}

export async function setTaskTrashed(taskId: string, trashed: boolean) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findByIdAndUpdate(
      taskId,
      { $set: { trashedAt: trashed ? new Date() : null }, $inc: { version: 1 } },
      { new: true }
    ).lean();
    return task ? toJSON(task) : null;
  }
  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  t.trashedAt = trashed ? new Date() : null;
  t.version = (t.version || 1) + 1;
  t.updatedAt = new Date();
  devStore.tasks.set(taskId, t);
  return toJSON(t);
}

// Spec §62: duplicate with selective includes; new key, no comments/activity/collaborators by default.
export async function duplicateTask(
  taskId: string,
  workspaceId: string,
  userId: string,
  opts: { includeDescription?: boolean; includeSubtasks?: boolean; includeLabels?: boolean; includeDependencies?: boolean; includeAssignees?: boolean } = {}
) {
  const {
    includeDescription = true,
    includeSubtasks = true,
    includeLabels = true,
    includeDependencies = true,
    includeAssignees = false,
  } = opts;
  const source = await getTaskById(taskId);
  if (!source) throw new Error('Task not found');

  const created: any = await createTask(source.projectId || null, workspaceId, userId, {
    title: `${source.title} (copy)`,
    description: includeDescription ? source.description || '' : '',
    type: source.type,
    status: 'backlog',
    priority: source.priority,
    projectId: source.projectId || null,
    assigneeIds: includeAssignees ? source.assigneeIds || [] : [],
    labelIds: includeLabels ? (source.labelIds || []).map((id: any) => id.toString?.() || id) : [],
    milestoneId: source.milestoneId?.toString?.() || source.milestoneId,
    startDate: source.startDate ? new Date(source.startDate).toISOString() : undefined,
    dueDate: source.dueDate ? new Date(source.dueDate).toISOString() : undefined,
    estimateHours: source.estimateHours,
  });

  if (includeSubtasks) {
    const subs = await getTaskSubtasks(taskId);
    for (const s of subs) {
      await createTask(source.projectId || null, workspaceId, userId, {
        title: s.title,
        description: includeDescription ? s.description || '' : '',
        status: 'backlog',
        priority: s.priority,
        projectId: source.projectId || null,
        parentId: created.id,
      });
    }
  }
  if (includeDependencies && source.blockedBy?.length) {
    for (const depId of source.blockedBy) {
      try {
        await addTaskDependency(created.id, depId.toString?.() || depId);
      } catch { /* ignore cross-project deps */ }
    }
  }
  return created;
}

// Spec §11: only owner (or workspace owner) can transfer; logs activity via version bump.
export async function transferTaskOwnership(taskId: string, newOwnerId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findByIdAndUpdate(
      taskId,
      {
        $set: { ownerId: new mongoose.Types.ObjectId(newOwnerId) },
        $inc: { version: 1 },
      },
      { new: true }
    ).lean();
    if (!task) return null;
    await TaskAccess.updateOne(
      { taskId: (task as any)._id, userId: new mongoose.Types.ObjectId(newOwnerId) },
      { $set: { role: 'owner', source: 'DIRECT_INVITE' } },
      { upsert: true }
    );
    return toJSON(task);
  }
  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  t.ownerId = newOwnerId;
  t.version = (t.version || 1) + 1;
  t.updatedAt = new Date();
  devStore.tasks.set(taskId, t);
  devStore.taskAccesses.set(`${taskId}:${newOwnerId}`, {
    id: `${taskId}:${newOwnerId}`,
    taskId,
    userId: newOwnerId,
    role: 'owner',
    source: 'DIRECT_INVITE',
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  return toJSON(t);
}

async function causesCycle(
  taskId: string,
  blockedByTaskId: string,
  mongoOk: boolean
): Promise<boolean> {
  const visited = new Set<string>();
  const queue = [blockedByTaskId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current === taskId) return true;
    if (visited.has(current)) continue;
    visited.add(current);

    if (mongoOk) {
      if (mongoose.Types.ObjectId.isValid(current)) {
        const doc = await Task.findById(current).select('blockedBy').lean();
        const nextIds = ((doc as any)?.blockedBy || []).map((id: any) => id.toString());
        for (const nid of nextIds) {
          if (!visited.has(nid)) queue.push(nid);
        }
      }
    } else {
      const t = devStore.tasks.get(current);
      const nextIds = (t?.blockedBy || []).map((id: any) => id.toString());
      for (const nid of nextIds) {
        if (!visited.has(nid)) queue.push(nid);
      }
    }
  }

  return false;
}

export async function addTaskDependency(taskId: string, blockedByTaskId: string) {
  const mongoOk = await isMongoAvailable();
  if (taskId === blockedByTaskId) throw new Error('A task cannot depend on itself');

  // §6.4: Cycle Detection — prevent Task A from depending on Task B if Task B directly or transitively depends on Task A
  const isCycle = await causesCycle(taskId, blockedByTaskId, mongoOk);
  if (isCycle) {
    throw new Error('Circular dependency detected: adding this relation would create an infinite dependency loop');
  }

  if (mongoOk) {
    await connectDB();
    const [task, blocker] = await Promise.all([
      Task.findById(taskId).lean(),
      Task.findById(blockedByTaskId).lean(),
    ]);
    if (!task || !blocker) throw new Error('Task not found');
    if (task.workspaceId.toString() !== blocker.workspaceId.toString()) {
      throw new Error('Tasks must be in the same workspace');
    }

    await Task.updateOne(
      { _id: taskId },
      { $addToSet: { blockedBy: new mongoose.Types.ObjectId(blockedByTaskId) } }
    );
    await Task.updateOne({ _id: blockedByTaskId }, { $addToSet: { blocks: new mongoose.Types.ObjectId(taskId) } });
    return { success: true };
  }

  const t = devStore.tasks.get(taskId);
  const b = devStore.tasks.get(blockedByTaskId);
  if (!t || !b) throw new Error('Task not found');

  t.blockedBy = t.blockedBy || [];
  if (!t.blockedBy.includes(blockedByTaskId)) t.blockedBy.push(blockedByTaskId);
  b.blocks = b.blocks || [];
  if (!b.blocks.includes(taskId)) b.blocks.push(taskId);

  return { success: true };
}

export async function removeTaskDependency(taskId: string, blockedByTaskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Task.updateOne({ _id: taskId }, { $pull: { blockedBy: new mongoose.Types.ObjectId(blockedByTaskId) } });
    await Task.updateOne(
      { _id: blockedByTaskId },
      { $pull: { blocks: new mongoose.Types.ObjectId(taskId) } }
    );
    return { success: true };
  }

  const t = devStore.tasks.get(taskId);
  const b = devStore.tasks.get(blockedByTaskId);
  if (t?.blockedBy) t.blockedBy = t.blockedBy.filter((id: string) => id !== blockedByTaskId);
  if (b?.blocks) b.blocks = b.blocks.filter((id: string) => id !== taskId);

  return { success: true };
}

export async function getTaskDependencies(taskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      const existing = await getTaskById(taskId);
      if (existing?.id) taskId = existing.id;
      else return { blockedBy: [], blocks: [], isBlocked: false, unresolvedBlockersCount: 0 };
    }
    const currentTask = await Task.findById(taskId).select('blockedBy blocks').lean();
    if (!currentTask) {
      return { blockedBy: [], blocks: [], isBlocked: false, unresolvedBlockersCount: 0 };
    }

    const blockedByIds = (currentTask as any).blockedBy || [];
    const blocksIds = (currentTask as any).blocks || [];

    const [blockedByTasks, blocksTasks] = await Promise.all([
      blockedByIds.length > 0
        ? Task.find({ _id: { $in: blockedByIds } })
            .select('id key number title status priority assigneeIds')
            .populate('assigneeIds', 'name avatarUrl username email')
            .lean()
        : [],
      blocksIds.length > 0
        ? Task.find({ _id: { $in: blocksIds } })
            .select('id key number title status priority assigneeIds')
            .populate('assigneeIds', 'name avatarUrl username email')
            .lean()
        : [],
    ]);

    const formatDep = (t: any) => {
      const firstAssignee = Array.isArray(t.assigneeIds) ? t.assigneeIds[0] : null;
      return {
        id: toId(t._id || t.id),
        key: t.key || `KLY-${t.number || 0}`,
        title: t.title,
        status: t.status,
        priority: t.priority,
        assignee: firstAssignee
          ? {
              id: toId(firstAssignee._id || firstAssignee.id),
              name: firstAssignee.name || firstAssignee.username || 'Assignee',
              avatarUrl: firstAssignee.avatarUrl || '',
            }
          : null,
      };
    };

    const formattedBlockedBy = blockedByTasks.map(formatDep);
    const formattedBlocks = blocksTasks.map(formatDep);

    const unresolvedCount = formattedBlockedBy.filter(
      (t) => t.status !== 'done' && t.status !== 'canceled'
    ).length;

    return {
      blockedBy: formattedBlockedBy,
      blocks: formattedBlocks,
      isBlocked: unresolvedCount > 0,
      unresolvedBlockersCount: unresolvedCount,
    };
  }

  let currentTask = devStore.tasks.get(taskId);
  if (!currentTask) {
    const existing = await getTaskById(taskId);
    if (existing?.id) currentTask = devStore.tasks.get(existing.id);
  }
  if (!currentTask) {
    return { blockedBy: [], blocks: [], isBlocked: false, unresolvedBlockersCount: 0 };
  }

  const blockedByIds: string[] = currentTask.blockedBy || [];
  const blocksIds: string[] = currentTask.blocks || [];

  const formatDevDep = (id: string) => {
    const t = devStore.tasks.get(id);
    if (!t) return { id, key: 'TASK', title: 'Task', status: 'todo', priority: 'medium', assignee: null };
    const firstUid = t.assigneeIds?.[0];
    const u = firstUid ? devStore.users.get(firstUid) : null;
    return {
      id: toId(t._id || t.id),
      key: t.key || `KLY-${t.number || 0}`,
      title: t.title,
      status: t.status,
      priority: t.priority,
      assignee: u
        ? {
            id: toId(u._id || u.id),
            name: u.name || u.username || 'Assignee',
            avatarUrl: u.avatarUrl || '',
          }
        : null,
    };
  };

  const formattedBlockedBy = blockedByIds.map(formatDevDep);
  const formattedBlocks = blocksIds.map(formatDevDep);

  const unresolvedCount = formattedBlockedBy.filter(
    (t) => t.status !== 'done' && t.status !== 'canceled'
  ).length;

  return {
    blockedBy: formattedBlockedBy,
    blocks: formattedBlocks,
    isBlocked: unresolvedCount > 0,
    unresolvedBlockersCount: unresolvedCount,
  };
}

export async function getTaskSubtasks(parentTaskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const subtasks = await Task.find({ parentId: new mongoose.Types.ObjectId(parentTaskId) })
      .sort({ _id: 1 })
      .lean();
    return subtasks.map(toJSON);
  }

  const list: any[] = [];
  for (const t of devStore.tasks.values()) {
    if (t.parentId === parentTaskId) list.push(t);
  }
  return list.map(toJSON);
}

async function updateProjectProgress(projectId: string) {
  await connectDB();

  const pipeline = await Task.aggregate([
    { $match: { projectId: new mongoose.Types.ObjectId(projectId), parentId: { $exists: false } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        blocked: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ['$blockedBy', []] } }, 0] }, 1, 0] } },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'done'] },
                  { $lt: ['$dueDate', new Date()] },
                  { $ne: [{ $type: '$dueDate' }, 'missing'] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const stats = pipeline[0] || { total: 0, done: 0, inProgress: 0, blocked: 0, overdue: 0 };
  const percent = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  await Project.updateOne(
    { _id: new mongoose.Types.ObjectId(projectId) },
    {
      $set: {
        'progress.percent': percent,
        'progress.counts': stats,
        'progress.updatedAt': new Date(),
      },
    }
  );
}
