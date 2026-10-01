import mongoose from 'mongoose';
import { connectDB, WorkLog, Task, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function isOid(id: string): boolean {
  return mongoose.Types.ObjectId.isValid(id);
}

export function parseDuration(input: string): number | null {
  const raw = String(input || '').trim().toLowerCase();
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return Number(raw) * 3600; // bare number = hours
  let seconds = 0;
  const re = /(\d+(?:\.\d+)?)\s*(w|d|h|m|s)/g;
  let m: RegExpExecArray | null;
  let matched = false;
  while ((m = re.exec(raw)) !== null) {
    matched = true;
    const value = Number(m[1]);
    const unit = m[2];
    if (unit === 'w') seconds += value * 7 * 86400;
    else if (unit === 'd') seconds += value * 86400;
    else if (unit === 'h') seconds += value * 3600;
    else if (unit === 'm') seconds += value * 60;
    else seconds += value;
  }
  if (!matched || seconds < 60) return null;
  return Math.round(seconds);
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.round(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

async function syncSpentSeconds(taskId: string): Promise<void> {
  try {
    const total = await totalLoggedSeconds(taskId);
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      if (!isOid(taskId)) return;
      await Task.updateOne(
        { _id: new mongoose.Types.ObjectId(taskId) },
        { $set: { spentSeconds: total } }
      );
      return;
    }
    const t = devStore.tasks.get(taskId);
    if (t) devStore.tasks.set(taskId, { ...t, spentSeconds: total });
  } catch {
    // best-effort
  }
}

/** Log time against a work item (§29). Returns the entry + new total. */
export async function logWork(
  taskId: string,
  userId: string,
  input: { duration: string; startedAt?: string; description?: string }
): Promise<{ entry: any; totalSeconds: number }> {
  const seconds = parseDuration(input.duration);
  if (seconds === null) {
    throw new Error('Enter time like "2h 30m", "45m" or "1.5h" (minimum 1m).');
  }
  const started = input.startedAt ? new Date(input.startedAt) : new Date();
  if (Number.isNaN(+started)) throw new Error('Invalid start date.');
  const description = (input.description || '').trim().slice(0, 500);

  const mongoOk = await isMongoAvailable();
  let entry: any;
  let projectId: string | null = null;
  let workspaceId: string | null = null;
  if (mongoOk) {
    await connectDB();
    const t = isOid(taskId)
      ? await Task.findById(taskId).select('projectId workspaceId').lean()
      : null;
    projectId = t ? toId((t as any).projectId) : null;
    workspaceId = t ? toId((t as any).workspaceId) : null;
    const created = await WorkLog.create({
      taskId: new mongoose.Types.ObjectId(taskId),
      projectId: projectId && isOid(projectId) ? new mongoose.Types.ObjectId(projectId) : null,
      workspaceId:
        workspaceId && isOid(workspaceId) ? new mongoose.Types.ObjectId(workspaceId) : null,
      userId: new mongoose.Types.ObjectId(userId),
      durationSeconds: seconds,
      startedAt: started,
      description,
    });
    entry = toJSON(created);
  } else {
    const t = devStore.tasks.get(taskId);
    projectId = t?.projectId ? toId(t.projectId) : null;
    workspaceId = t?.workspaceId ? toId(t.workspaceId) : null;
    const id = new mongoose.Types.ObjectId().toString();
    entry = {
      _id: id,
      id,
      taskId,
      projectId,
      workspaceId,
      userId,
      durationSeconds: seconds,
      startedAt: started,
      description,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.workLogs.set(id, entry);
  }
  await syncSpentSeconds(taskId);
  return { entry, totalSeconds: await totalLoggedSeconds(taskId) };
}

export async function totalLoggedSeconds(taskId: string): Promise<number> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId)) return 0;
    const rows = await WorkLog.find({ taskId: new mongoose.Types.ObjectId(taskId) })
      .select('durationSeconds')
      .lean();
    return (rows as any[]).reduce((sum, r) => sum + (r.durationSeconds || 0), 0);
  }
  let sum = 0;
  for (const w of devStore.workLogs.values()) {
    if (String(w.taskId) === String(taskId)) sum += w.durationSeconds || 0;
  }
  return sum;
}

export async function listWorkLogs(taskId: string, limit = 100): Promise<any[]> {
  const lim = Math.min(Math.max(limit, 1), 200);
  const mongoOk = await isMongoAvailable();
  let rows: any[] = [];
  if (mongoOk) {
    await connectDB();
    if (!isOid(taskId)) return [];
    rows = await WorkLog.find({ taskId: new mongoose.Types.ObjectId(taskId) })
      .sort({ startedAt: -1 })
      .limit(lim)
      .lean();
    rows = rows.map((r) => toJSON(r));
  } else {
    rows = [...devStore.workLogs.values()]
      .filter((w: any) => String(w.taskId) === String(taskId))
      .sort((a: any, b: any) => +new Date(b.startedAt) - +new Date(a.startedAt))
      .slice(0, lim);
  }
  // Resolve authors.
  const uids = [...new Set(rows.map((r: any) => String(r.userId)).filter(Boolean))];
  const byId = new Map<string, any>();
  if (mongoOk) {
    await connectDB();
    const users = await User.find({ _id: { $in: uids.filter(isOid) } })
      .select('name username avatarUrl')
      .lean();
    for (const u of users as any[]) byId.set(toId(u._id), u);
  } else {
    for (const uid of uids) {
      const u = devStore.users.get(uid);
      if (u) byId.set(uid, u);
    }
  }
  return rows.map((r: any) => {
    const u: any = byId.get(String(r.userId));
    return {
      ...r,
      user: u
        ? { id: toId(u._id || u.id), name: u.name || 'User', avatarUrl: u.avatarUrl || '' }
        : null,
    };
  });
}

export async function deleteWorkLog(logId: string, taskId: string): Promise<void> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (isOid(logId)) await WorkLog.deleteOne({ _id: new mongoose.Types.ObjectId(logId) });
  } else {
    devStore.workLogs.delete(logId);
  }
  await syncSpentSeconds(taskId);
}
