import mongoose from 'mongoose';
import { connectDB, TaskWatcher, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { notify } from './notificationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

/** Watch a work item (§10, §62). Idempotent. */
export async function watchTask(taskId: string, userId: string): Promise<{ watching: boolean }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId) || !isOid(userId)) throw new Error('Invalid task or user.');
    try {
      await TaskWatcher.create({
        taskId: new mongoose.Types.ObjectId(taskId),
        userId: new mongoose.Types.ObjectId(userId),
      });
    } catch (err: any) {
      if (err?.code !== 11000) throw err;
    }
    return { watching: true };
  }
  devStore.taskWatchers.set(`${taskId}:${userId}`, {
    id: `${taskId}:${userId}`,
    taskId,
    userId,
    createdAt: new Date(),
  });
  return { watching: true };
}

export async function unwatchTask(taskId: string, userId: string): Promise<{ watching: boolean }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (isOid(taskId) && isOid(userId)) {
      await TaskWatcher.deleteOne({
        taskId: new mongoose.Types.ObjectId(taskId),
        userId: new mongoose.Types.ObjectId(userId),
      });
    }
    return { watching: false };
  }
  devStore.taskWatchers.delete(`${taskId}:${userId}`);
  return { watching: false };
}

export async function isWatchingTask(taskId: string, userId: string): Promise<boolean> {  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId) || !isOid(userId)) return false;
    const row = await TaskWatcher.findOne({
      taskId: new mongoose.Types.ObjectId(taskId),
      userId: new mongoose.Types.ObjectId(userId),
    })
      .select('_id')
      .lean();
    return Boolean(row);
  }
  return devStore.taskWatchers.has(`${taskId}:${userId}`);
}

/** Watchers with resolved user cards, for the watchers list. */
export async function listTaskWatchers(taskId: string): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId)) return [];
    const rows = await TaskWatcher.find({ taskId: new mongoose.Types.ObjectId(taskId) })
      .sort({ _id: 1 })
      .lean();
    const uids = rows.map((r: any) => r.userId);
    const users = await User.find({ _id: { $in: uids } })
      .select('name username avatarUrl')
      .lean();
    const byId = new Map((users as any[]).map((u) => [toId(u._id), u]));
    return rows.map((r: any) => {
      const u: any = byId.get(toId(r.userId));
      return {
        id: toId(r._id),
        userId: toId(r.userId),
        name: u?.name || 'User',
        username: u?.username || '',
        avatarUrl: u?.avatarUrl || '',
        createdAt: r.createdAt,
      };
    });
  }
  const out: any[] = [];
  for (const w of devStore.taskWatchers.values()) {
    if (String(w.taskId) !== String(taskId)) continue;
    const u = devStore.users.get(w.userId);
    out.push({
      id: w.id,
      userId: w.userId,
      name: u?.name || 'User',
      username: u?.username || '',
      avatarUrl: u?.avatarUrl || '',
      createdAt: w.createdAt,
    });
  }
  return out;
}

export async function countTaskWatchers(taskId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId)) return 0;
    return TaskWatcher.countDocuments({ taskId: new mongoose.Types.ObjectId(taskId) });
  }
  let n = 0;
  for (const w of devStore.taskWatchers.values()) {
    if (String(w.taskId) === String(taskId)) n++;
  }
  return n;
}

/**
 * Remove another user from watchers (manager action; the route enforces it).
 * Users can always remove themselves via unwatchTask.
 */
export async function removeTaskWatcher(taskId: string, userId: string): Promise<void> {
  await unwatchTask(taskId, userId);
}

/**
 * Notify every watcher (except the actor) about a work-item event.
 * Best-effort — delivery must not break the triggering action.
 */
export async function notifyTaskWatchers(
  taskId: string,
  actorId: string,
  event: {
    type: string;
    title: string;
    body?: string;
    projectId?: string;
    workspaceId?: string;
  }
): Promise<void> {
  try {
    const watchers = await listTaskWatchers(taskId);
    for (const w of watchers) {
      if (String(w.userId) === String(actorId)) continue;
      await notify({
        userId: String(w.userId),
        event: 'projectActivity',
        type: event.type,
        actorId,
        entityType: 'task',
        entityId: String(taskId),
        projectId: event.projectId,
        workspaceId: event.workspaceId,
        title: event.title,
        body: event.body || '',
        url: event.projectId
          ? `/spaces/${event.projectId}/work-items/${taskId}`
          : '/spaces',
        groupKey: `${event.type}:${taskId}:${actorId}`,
      });
    }
  } catch {
    // best-effort
  }
}
