import mongoose from 'mongoose';
import { connectDB, Comment, Task } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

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
    return toJSON(comment);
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
  return toJSON(c);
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
