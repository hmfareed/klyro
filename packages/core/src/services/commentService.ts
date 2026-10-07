import mongoose from 'mongoose';
import { connectDB, Comment, Task, RoadmapItem, Roadmap, Milestone, User } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import { notifyMention, notifyComment } from './notificationService';
import { recordTaskHistory } from './taskHistoryService';
import { listTaskWatchers } from './taskWatcherService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

/** Resolve @usernames in a body to user ids (author excluded). */
async function resolveMentions(body: string, authorId: string): Promise<string[]> {
  const names = [...new Set(
    Array.from(body.matchAll(/@([a-z0-9_.-]{2,40})/gi)).map((m) => m[1].toLowerCase())
  )].slice(0, 10);
  if (names.length === 0) return [];
  const out: string[] = [];
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const regexList = names.map((n) => new RegExp(`^${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
    const users = await User.find({
      $or: [
        { username: { $in: regexList } },
        { name: { $in: regexList } },
      ],
    }).select('_id').lean();
    for (const u of users) {
      const id = toId((u as any)._id);
      if (id !== authorId && !out.includes(id)) out.push(id);
    }
    return out;
  }
  for (const u of devStore.users.values()) {
    const uname = (u.username || '').toLowerCase();
    const cleanName = (u.name || '').toLowerCase().replace(/\s+/g, '_');
    const rawName = (u.name || '').toLowerCase();
    const uid = toId(u._id || u.id);
    if ((names.includes(uname) || names.includes(cleanName) || names.includes(rawName)) && uid !== authorId && !out.includes(uid)) {
      out.push(uid);
    }
  }
  return out;
}

/** Task stakeholders for comment notifications (owner + assignees). */
async function taskStakeholders(taskId: string): Promise<{ ownerId?: string; assigneeIds: string[] }> {
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      if (!mongoose.Types.ObjectId.isValid(taskId)) return { assigneeIds: [] };
      const t = await Task.findById(taskId).select('ownerId assigneeIds').lean();
      if (!t) return { assigneeIds: [] };
      return {
        ownerId: (t as any).ownerId ? toId((t as any).ownerId) : undefined,
        assigneeIds: ((t as any).assigneeIds || []).map(toId),
      };
    }
    const t = devStore.tasks.get(taskId);
    if (!t) return { assigneeIds: [] };
    return {
      ownerId: t.ownerId ? toId(t.ownerId) : undefined,
      assigneeIds: (t.assigneeIds || []).map(toId),
    };
  } catch {
    return { assigneeIds: [] };
  }
}

async function afterCommentCreated(
  commentId: string,
  entityType: string,
  entityId: string,
  authorId: string,
  body: string,
  target: { title: string; projectId?: string; workspaceId?: string } | null
) {
  // @mentions anywhere.
  const mentioned = await resolveMentions(body, authorId);
  for (const uid of mentioned) {
    await notifyMention(uid, authorId, {
      entityType,
      entityId,
      entityTitle: target?.title || entityType,
      projectId: target?.projectId,
      workspaceId: target?.workspaceId,
    });
  }
  // Task stakeholders (owner + assignees + watchers, except the author).
  if (entityType === 'task' && target) {
    const holders = await taskStakeholders(entityId);
    const recipients = new Set<string>();
    if (holders.ownerId && holders.ownerId !== authorId) recipients.add(holders.ownerId);
    for (const aid of holders.assigneeIds) {
      if (aid !== authorId) recipients.add(aid);
    }
    try {
      const watchers = await listTaskWatchers(entityId);
      for (const w of watchers) {
        const wid = String(w.userId);
        if (wid !== authorId) recipients.add(wid);
      }
    } catch {
      // best-effort
    }
    for (const uid of mentioned) recipients.delete(uid); // mention already covers them
    for (const uid of recipients) {
      await notifyComment(uid, authorId, {
        id: entityId,
        title: target.title,
        projectId: target.projectId,
        workspaceId: target.workspaceId,
      });
    }
  }
  void commentId;
}

/** Resolve the commented-on object for activity attribution (best-effort). */
async function resolveCommentTarget(
  entityType: string,
  entityId: string
): Promise<{ title: string; projectId?: string; workspaceId?: string } | null> {
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      if (!mongoose.Types.ObjectId.isValid(entityId)) return null;
      const oid = new mongoose.Types.ObjectId(entityId);
      if (entityType === 'task') {
        const t = await Task.findById(oid).select('title projectId workspaceId').lean();
        if (!t) return null;
        return { title: (t as any).title || 'a task', projectId: toId((t as any).projectId), workspaceId: toId((t as any).workspaceId) };
      }
      if (entityType === 'milestone') {
        const m = await Milestone.findById(oid).select('title projectId').lean();
        if (!m) return null;
        const p = await import('@klyro/db').then((db) => db.Project.findById((m as any).projectId).select('workspaceId').lean());
        return { title: (m as any).title || 'a milestone', projectId: toId((m as any).projectId), workspaceId: p ? toId((p as any).workspaceId) : undefined };
      }
      if (entityType === 'roadmapItem') {
        const item = await RoadmapItem.findById(oid).select('title roadmapId').lean();
        if (!item) return null;
        const r = await Roadmap.findById((item as any).roadmapId).select('projectId').lean();
        if (!r) return { title: (item as any).title || 'an item' };
        const p = await import('@klyro/db').then((db) => db.Project.findById((r as any).projectId).select('workspaceId').lean());
        return { title: (item as any).title || 'an item', projectId: toId((r as any).projectId), workspaceId: p ? toId((p as any).workspaceId) : undefined };
      }
      return null;
    }
    if (entityType === 'task') {
      const t = devStore.tasks.get(entityId);
      if (!t) return null;
      return { title: t.title || 'a task', projectId: t.projectId ? toId(t.projectId) : undefined, workspaceId: t.workspaceId ? toId(t.workspaceId) : undefined };
    }
    if (entityType === 'milestone') {
      const m = devStore.milestones.get(entityId);
      if (!m) return null;
      const p = m.projectId ? devStore.projects.get(toId(m.projectId)) : null;
      return { title: m.title || 'a milestone', projectId: m.projectId ? toId(m.projectId) : undefined, workspaceId: p ? toId(p.workspaceId) : undefined };
    }
    if (entityType === 'roadmapItem') {
      const item = devStore.roadmapItems.get(entityId);
      if (!item) return null;
      const r = item.roadmapId ? devStore.roadmaps.get(toId(item.roadmapId)) : null;
      const p = r?.projectId ? devStore.projects.get(toId(r.projectId)) : null;
      return {
        title: item.title || 'an item',
        projectId: r?.projectId ? toId(r.projectId) : undefined,
        workspaceId: p ? toId(p.workspaceId) : undefined,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export async function createComment(
  entityType: 'task' | 'roadmapItem' | 'post' | 'milestone',
  entityId: string,
  authorId: string,
  input: { body: string; parentId?: string; mentions?: string[] }
) {
  const mongoOk = await isMongoAvailable();
  const mentioned = await resolveMentions(input.body, authorId);
  const mentionIds = Array.from(new Set([...(input.mentions || []), ...mentioned]));

  if (mongoOk) {
    await connectDB();
    const comment = await Comment.create({
      entityType,
      entityId: new mongoose.Types.ObjectId(entityId),
      authorId: new mongoose.Types.ObjectId(authorId),
      body: input.body.trim(),
      parentId: input.parentId ? new mongoose.Types.ObjectId(input.parentId) : undefined,
      mentions: mentionIds.map((id) => new mongoose.Types.ObjectId(id)),
      reactions: {},
    });
    const populated = await Comment.findById(comment._id)
      .populate('authorId', 'name username email avatarUrl')
      .lean();
    const created: any = toJSON(populated || comment);
    if (populated?.authorId && typeof populated.authorId === 'object') {
      created.author = toJSON(populated.authorId);
    }
    const target = await resolveCommentTarget(entityType, entityId);
    if (target?.workspaceId) {
      await emitActivity({
        workspaceId: target.workspaceId,
        projectId: target.projectId,
        actorId: authorId,
        verb: 'comment.created',
        entityType: 'comment',
        entityId: created.id,
        entityTitle: target.title,
        meta: { parentType: entityType, parentId: entityId },
      });
    }
    await afterCommentCreated(created.id, entityType, entityId, authorId, input.body, target);
    if (entityType === 'task') {
      await recordTaskHistory({
        taskId: entityId,
        projectId: target?.projectId || null,
        workspaceId: target?.workspaceId || null,
        actorId: authorId,
        action: 'COMMENT_CREATED',
        metadata: { commentId: created.id },
      });
    }
    return created;
  }

  const id = `comment-${Date.now()}`;
  const c = {
    _id: id,
    id,
    entityType,
    entityId,
    authorId,
    body: input.body.trim(),
    parentId: input.parentId,
    mentions: mentionIds,
    reactions: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.comments.set(id, c);
  const author = devStore.users.get(authorId);
  const created = {
    ...toJSON(c),
    author: author ? toJSON(author) : { id: authorId, name: 'Team Member' },
  };
  const target = await resolveCommentTarget(entityType, entityId);
  if (target?.workspaceId) {
    await emitActivity({
      workspaceId: target.workspaceId,
      projectId: target.projectId,
      actorId: authorId,
      verb: 'comment.created',
      entityType: 'comment',
      entityId: id,
      entityTitle: target.title,
      meta: { parentType: entityType, parentId: entityId },
    });
  }
  await afterCommentCreated(id, entityType, entityId, authorId, input.body, target);
  if (entityType === 'task') {
    await recordTaskHistory({
      taskId: entityId,
      projectId: target?.projectId || null,
      workspaceId: target?.workspaceId || null,
      actorId: authorId,
      action: 'COMMENT_CREATED',
      metadata: { commentId: id },
    });
  }
  return created;
}

export async function getEntityComments(
  entityType: 'task' | 'roadmapItem' | 'post' | 'milestone',
  entityId: string
) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const comments = await Comment.find({
      entityType,
      entityId: new mongoose.Types.ObjectId(entityId),
      deletedAt: null,
    })
      .populate('authorId', 'name username email avatarUrl')
      .sort({ createdAt: 1 })
      .lean();
    return comments.map((c) => {
      const obj: any = toJSON(c);
      if (c.authorId && typeof c.authorId === 'object') {
        obj.author = toJSON(c.authorId);
      }
      return obj;
    });
  }

  const list: any[] = [];
  for (const c of devStore.comments.values()) {
    if (c.entityType === entityType && String(c.entityId) === String(entityId) && !c.deletedAt) {
      const author = devStore.users.get(c.authorId);
      list.push({
        ...toJSON(c),
        author: author ? toJSON(author) : { id: c.authorId, name: 'Team Member' },
      });
    }
  }
  return list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
}

export async function deleteComment(
  commentId: string,
  opts?: { taskId?: string; actorId?: string }
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Comment.findByIdAndUpdate(commentId, { $set: { deletedAt: new Date() } });
    if (opts?.taskId) {
      await recordTaskHistory({
        taskId: opts.taskId,
        actorId: opts.actorId || null,
        action: 'COMMENT_DELETED',
        metadata: { commentId },
      });
    }
    return { success: true };
  }
  const existing = devStore.comments.get(commentId);
  if (existing) {
    existing.deletedAt = new Date();
  }
  if (opts?.taskId) {
    await recordTaskHistory({
      taskId: opts.taskId,
      actorId: opts.actorId || null,
      action: 'COMMENT_DELETED',
      metadata: { commentId },
    });
  }
  return { success: true };
}

/** Edit a comment — authors only. Returns the updated comment. */
export async function updateComment(
  commentId: string,
  authorId: string,
  body: string
): Promise<any> {
  const text = String(body || '').trim();
  if (!text) throw new Error('Comment cannot be empty.');
  if (text.length > 5000) throw new Error('Comment is too long.');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const existing = await Comment.findOne({ _id: commentId, deletedAt: null }).lean();
    if (!existing) throw new Error('Comment not found.');
    if (toId((existing as any).authorId) !== String(authorId)) {
      throw new Error('You can only edit your own comments.');
    }
    const updated = await Comment.findByIdAndUpdate(
      commentId,
      { $set: { body: text, editedAt: new Date(), updatedAt: new Date() } },
      { new: true }
    )
      .populate('authorId', 'name username email avatarUrl')
      .lean();
    const obj: any = toJSON(updated);
    if (updated && (updated as any).authorId && typeof (updated as any).authorId === 'object') {
      obj.author = toJSON((updated as any).authorId);
    }
    return obj;
  }
  const existing = devStore.comments.get(commentId);
  if (!existing || existing.deletedAt) throw new Error('Comment not found.');
  if (String(existing.authorId) !== String(authorId)) {
    throw new Error('You can only edit your own comments.');
  }
  existing.body = text;
  existing.editedAt = new Date();
  existing.updatedAt = new Date();
  const author = devStore.users.get(existing.authorId);
  return {
    ...toJSON(existing),
    author: author ? toJSON(author) : { id: existing.authorId, name: 'Team Member' },
  };
}

const ALLOWED_REACTIONS = ['👍', '❤️', '🚀', '👀', '🎉'];

/** Toggle an emoji reaction on a comment. Returns the reactions map. */
export async function toggleCommentReaction(
  commentId: string,
  userId: string,
  emoji: string
): Promise<Record<string, string[]>> {
  if (!ALLOWED_REACTIONS.includes(emoji)) throw new Error('Reaction not supported.');
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) {
    const existing = devStore.comments.get(commentId);
    if (!existing) throw new Error('Comment not found.');
    const current: Record<string, string[]> = existing.reactions || {};
    const list = Array.isArray(current[emoji]) ? [...current[emoji]] : [];
    const idx = list.indexOf(String(userId));
    if (idx >= 0) list.splice(idx, 1);
    else list.push(String(userId));
    existing.reactions = { ...current, [emoji]: list };
    return existing.reactions;
  }
  await connectDB();
  const existing = await Comment.findOne({ _id: commentId, deletedAt: null }).lean();
  if (!existing) throw new Error('Comment not found.');
  const current: Record<string, string[]> =
    ((existing as any).reactions && typeof (existing as any).reactions === 'object'
      ? (existing as any).reactions
      : {}) || {};
  const list = Array.isArray(current[emoji]) ? [...current[emoji]] : [];
  const idx = list.indexOf(String(userId));
  if (idx >= 0) list.splice(idx, 1);
  else list.push(String(userId));
  const next = { ...current, [emoji]: list };
  await Comment.updateOne({ _id: commentId }, { $set: { reactions: next } });
  return next;
}
