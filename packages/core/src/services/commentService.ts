import mongoose from 'mongoose';
import { connectDB, Comment, Task, RoadmapItem, Roadmap, Milestone } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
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

  if (mongoOk) {
    await connectDB();
    const comment = await Comment.create({
      entityType,
      entityId: new mongoose.Types.ObjectId(entityId),
      authorId: new mongoose.Types.ObjectId(authorId),
      body: input.body.trim(),
      parentId: input.parentId ? new mongoose.Types.ObjectId(input.parentId) : undefined,
      mentions: (input.mentions || []).map((id) => new mongoose.Types.ObjectId(id)),
      reactions: {},
    });
    const created = toJSON(comment);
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
    mentions: input.mentions || [],
    reactions: {},
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const created = toJSON(c);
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
      .sort({ createdAt: 1 })
      .lean();
    return comments.map(toJSON);
  }

  return [];
}

export async function deleteComment(commentId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Comment.findByIdAndUpdate(commentId, { $set: { deletedAt: new Date() } });
    return { success: true };
  }
  return { success: true };
}
