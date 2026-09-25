import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { connectDB, Task, TaskAccess, TaskShareLink } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { getTaskById } from './taskService';

// Spec §15: KLY-TASK-XXXXXX — cryptographically random, unambiguous alphabet.
const TOKEN_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export function generateShareToken(): string {
  const bytes = crypto.randomBytes(6);
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
  }
  return `KLY-TASK-${suffix}`;
}

export function hashShareToken(raw: string): string {
  return crypto.createHash('sha256').update(raw.toUpperCase().trim()).digest('hex');
}

export function sharePermissionToRole(permission: string): 'viewer' | 'commenter' | 'editor' {
  if (permission === 'edit') return 'editor';
  if (permission === 'comment') return 'commenter';
  return 'viewer';
}

// Spec §13 permission matrix — server-authoritative (§53).
export function taskRoleCan(role: string | null | undefined, action: 'view' | 'comment' | 'edit' | 'manage'): boolean {
  if (!role) return false;
  switch (action) {
    case 'view':
      return ['viewer', 'commenter', 'editor', 'owner'].includes(role);
    case 'comment':
      return ['commenter', 'editor', 'owner'].includes(role);
    case 'edit':
      return ['editor', 'owner'].includes(role);
    case 'manage':
      return role === 'owner';
    default:
      return false;
  }
}

export async function getTaskAccess(taskId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId) || !mongoose.Types.ObjectId.isValid(userId)) return null;
    const access = await TaskAccess.findOne({
      taskId: new mongoose.Types.ObjectId(taskId),
      userId: new mongoose.Types.ObjectId(userId),
    }).lean();
    return access ? toJSON(access) : null;
  }
  const direct = devStore.taskAccesses.get(`${taskId}:${userId}`);
  if (direct) return toJSON(direct);
  // Fallback: owner recorded on the task itself
  const t = devStore.tasks.get(taskId);
  if (t && (t.ownerId === userId || t.reporterId === userId)) {
    return { id: `${taskId}:${userId}`, taskId, userId, role: 'owner', source: 'OWNER' };
  }
  return null;
}

// Resolve effective access: explicit TaskAccess → task owner → project membership → null.
// Never trust frontend flags (§53).
export async function resolveTaskAccess(task: any, userId: string): Promise<any | null> {
  const taskId = task.id || task._id?.toString?.() || task._id;
  const direct = await getTaskAccess(taskId, userId);
  if (direct) return direct;

  const ownerId = task.ownerId?.toString?.() || task.ownerId;
  const reporterId = task.reporterId?.toString?.() || task.reporterId;
  if (ownerId === userId || reporterId === userId) {
    return { taskId, userId, role: 'owner', source: 'OWNER' };
  }
  return null;
}

export async function getTaskCollaborators(taskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const accesses = await TaskAccess.find({ taskId: new mongoose.Types.ObjectId(taskId) })
      .sort({ createdAt: 1 })
      .lean();
    return accesses.map(toJSON);
  }
  const list: any[] = [];
  for (const a of devStore.taskAccesses.values()) {
    if (a.taskId === taskId) list.push(a);
  }
  return list.map(toJSON);
}

// Spec §15-16: create key with permission + expiry + max uses. Returns raw key ONCE.
export async function createTaskShareLink(
  taskId: string,
  createdBy: string,
  opts: { permission?: string; expiresInHours?: number; maxUses?: number } = {}
) {
  const { permission = 'view', expiresInHours = 0, maxUses = 0 } = opts;
  const rawKey = generateShareToken();
  const tokenHash = hashShareToken(rawKey);
  const expiresAt = expiresInHours > 0 ? new Date(Date.now() + expiresInHours * 3600_000) : null;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const link = await TaskShareLink.create({
      taskId: new mongoose.Types.ObjectId(taskId),
      createdBy: new mongoose.Types.ObjectId(createdBy),
      tokenHash,
      permission,
      expiresAt,
      maxUses,
      useCount: 0,
    } as any);
    const json: any = toJSON(link.toObject());
    return { ...json, key: rawKey, inviteUrl: `/join/task/${rawKey}` };
  }

  const id = `tsl-${Date.now()}-${Math.floor(Math.random() * 9000)}`;
  const link = {
    _id: id,
    id,
    taskId,
    createdBy,
    tokenHash,
    permission,
    expiresAt,
    maxUses,
    useCount: 0,
    revokedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.taskShareLinks.set(id, link);
  // Index by hash for lookup
  devStore.taskShareLinks.set(`hash:${tokenHash}`, link);
  return { ...toJSON(link), key: rawKey, inviteUrl: `/join/task/${rawKey}` };
}

export async function listTaskShareLinks(taskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const links = await TaskShareLink.find({ taskId: new mongoose.Types.ObjectId(taskId) })
      .sort({ createdAt: -1 })
      .lean();
    return links.map((l: any) => {
      const { tokenHash, ...rest } = l;
      return toJSON(rest);
    });
  }
  const list: any[] = [];
  for (const l of devStore.taskShareLinks.values()) {
    if (l.taskId === taskId && !l._id?.startsWith?.('hash:') && !(typeof l.id === 'string' && l.id.startsWith('hash:'))) {
      if (typeof l.tokenHash === 'string') {
        const { tokenHash, ...rest } = l;
        list.push(rest);
      }
    }
  }
  // Dedupe (hash index entries share object refs)
  const seen = new Set<string>();
  return list.filter((l) => {
    const id = l.id || l._id;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  }).map(toJSON);
}

export async function revokeShareLink(linkId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const link = await TaskShareLink.findByIdAndUpdate(
      linkId,
      { $set: { revokedAt: new Date() } },
      { new: true }
    ).lean();
    return link ? toJSON(link) : null;
  }
  const l = devStore.taskShareLinks.get(linkId);
  if (!l) return null;
  l.revokedAt = new Date();
  l.updatedAt = new Date();
  devStore.taskShareLinks.set(linkId, l);
  return toJSON(l);
}

// Spec §50: regenerate invalidates old keys; existing collaborators keep access.
export async function regenerateShareKey(
  taskId: string,
  createdBy: string,
  opts: { permission?: string; expiresInHours?: number; maxUses?: number } = {}
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TaskShareLink.updateMany(
      { taskId: new mongoose.Types.ObjectId(taskId), revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  } else {
    for (const l of devStore.taskShareLinks.values()) {
      if (l.taskId === taskId && !l.revokedAt) {
        l.revokedAt = new Date();
      }
    }
  }
  return createTaskShareLink(taskId, createdBy, opts);
}

function findDevLinkByHash(tokenHash: string) {
  const byHash = devStore.taskShareLinks.get(`hash:${tokenHash}`);
  if (byHash) return byHash;
  for (const l of devStore.taskShareLinks.values()) {
    if (l.tokenHash === tokenHash) return l;
  }
  return null;
}

// Spec §18: validation pipeline — exists → active → expiry → usage → already member → permission.
export async function previewJoinTask(rawKey: string, userId?: string) {
  const key = rawKey.toUpperCase().trim();
  const tokenHash = hashShareToken(key);
  const mongoOk = await isMongoAvailable();

  let link: any = null;
  if (mongoOk) {
    await connectDB();
    link = await TaskShareLink.findOne({ tokenHash }).lean();
  } else {
    link = findDevLinkByHash(tokenHash);
  }
  if (!link) {
    const err: any = new Error('Invalid task key. Check the key and try again.');
    err.code = 'INVALID_KEY';
    err.status = 404;
    throw err;
  }
  if (link.revokedAt) {
    const err: any = new Error('This link is no longer active.');
    err.code = 'REVOKED';
    err.status = 410;
    throw err;
  }
  if (link.expiresAt && new Date(link.expiresAt).getTime() < Date.now()) {
    const err: any = new Error('This task key has expired.');
    err.code = 'EXPIRED';
    err.status = 410;
    throw err;
  }
  if (link.maxUses > 0 && link.useCount >= link.maxUses) {
    const err: any = new Error('This task key has reached its usage limit.');
    err.code = 'MAX_USES';
    err.status = 410;
    throw err;
  }

  const taskId = link.taskId?.toString?.() || link.taskId;
  const task = await getTaskById(taskId);
  if (!task) {
    const err: any = new Error('Task not found.');
    err.code = 'TASK_GONE';
    err.status = 404;
    throw err;
  }

  let alreadyMember = false;
  if (userId) {
    const access = await getTaskAccess(taskId, userId);
    alreadyMember = !!access;
  }

  return {
    task: {
      id: task.id,
      key: task.key,
      title: task.title,
      description: (task.description || '').slice(0, 280),
      status: task.status,
      priority: task.priority,
      projectId: task.projectId || null,
      ownerId: task.ownerId || task.reporterId,
    },
    permission: link.permission,
    role: sharePermissionToRole(link.permission),
    alreadyMember,
  };
}

// Spec §17-19: join creates TaskAccess; the task is NEVER duplicated (§74).
export async function joinTaskByKey(userId: string, rawKey: string) {
  const preview = await previewJoinTask(rawKey, userId);
  if (preview.alreadyMember) return { ...(await getTaskAccess(preview.task.id, userId)), task: preview.task };

  const taskId = preview.task.id;
  const role = preview.role;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const session = await mongoose.startSession();
    try {
      let access: any;
      await session.withTransaction(async () => {
        const link = await TaskShareLink.findOneAndUpdate(
          { tokenHash: hashShareToken(rawKey.toUpperCase().trim()) },
          { $inc: { useCount: 1 } },
          { session, returnDocument: 'after' }
        );
        if (!link) throw new Error('Invalid task key.');
        if (link.revokedAt) throw new Error('This link is no longer active.');
        if (link.expiresAt && link.expiresAt.getTime() < Date.now()) throw new Error('This task key has expired.');
        if (link.maxUses > 0 && link.useCount > link.maxUses) throw new Error('Usage limit reached.');

        const existing = await TaskAccess.findOne({
          taskId: new mongoose.Types.ObjectId(taskId),
          userId: new mongoose.Types.ObjectId(userId),
        }).session(session);
        if (existing) {
          access = existing;
          return;
        }
        const rows = await TaskAccess.create(
          [
            {
              taskId: new mongoose.Types.ObjectId(taskId),
              userId: new mongoose.Types.ObjectId(userId),
              role,
              source: 'SHARE_KEY',
            },
          ],
          { session }
        );
        access = rows[0];
      });
      return { ...toJSON(access.toObject ? access.toObject() : access), task: preview.task };
    } finally {
      await session.endSession();
    }
  }

  // In-memory
  const link = findDevLinkByHash(hashShareToken(rawKey.toUpperCase().trim()));
  if (link) {
    link.useCount = (link.useCount || 0) + 1;
    link.updatedAt = new Date();
  }
  const id = `${taskId}:${userId}`;
  let access = devStore.taskAccesses.get(id);
  if (!access) {
    access = {
      id,
      taskId,
      userId,
      role,
      source: 'SHARE_KEY',
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.taskAccesses.set(id, access);
  }
  return { ...toJSON(access), task: preview.task };
}

// Spec §48: collaborator leaves; owner must transfer first.
export async function leaveTask(taskId: string, userId: string) {
  const access = await getTaskAccess(taskId, userId);
  if (!access) throw new Error('You do not have access to this task.');
  if (access.role === 'owner') {
    // Ensure another owner exists
    const collaborators = await getTaskCollaborators(taskId);
    const otherOwners = collaborators.filter((c: any) => c.role === 'owner' && (c.userId?.toString?.() || c.userId) !== userId);
    if (otherOwners.length === 0) {
      const err: any = new Error('Transfer ownership before leaving this task.');
      err.code = 'OWNER_MUST_TRANSFER';
      err.status = 400;
      throw err;
    }
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TaskAccess.deleteOne({
      taskId: new mongoose.Types.ObjectId(taskId),
      userId: new mongoose.Types.ObjectId(userId),
    });
    return { success: true };
  }
  devStore.taskAccesses.delete(`${taskId}:${userId}`);
  return { success: true };
}

// Spec §49: owner removes a collaborator.
export async function removeTaskCollaborator(taskId: string, targetUserId: string) {
  const target = await getTaskAccess(taskId, targetUserId);
  if (!target) throw new Error('Collaborator not found.');
  if (target.role === 'owner') {
    const err: any = new Error('Cannot remove the task owner. Transfer ownership first.');
    err.code = 'CANNOT_REMOVE_OWNER';
    err.status = 400;
    throw err;
  }
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await TaskAccess.deleteOne({
      taskId: new mongoose.Types.ObjectId(taskId),
      userId: new mongoose.Types.ObjectId(targetUserId),
    });
    return { success: true };
  }
  devStore.taskAccesses.delete(`${taskId}:${targetUserId}`);
  return { success: true };
}
