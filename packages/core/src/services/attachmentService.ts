import mongoose from 'mongoose';
import { connectDB, Task, FileAsset, Attachment } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import { recordTaskHistory } from './taskHistoryService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

export interface AttachmentInput {
  name: string;
  size: number;
  mimeType: string;
  key: string;
  url: string;
}

export interface StoredAttachment {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  key: string;
  url: string;
  uploadedBy?: string;
  createdAt: Date;
}

/**
 * Get all attachments associated with a task.
 */
export async function getTaskAttachments(taskId: string): Promise<StoredAttachment[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId)) return [];
    const task = await Task.findById(taskId).select('attachments').lean();
    if (!task) return [];
    return ((task as any).attachments || []).map((att: any) => ({
      id: att.id || toId(att._id),
      name: att.name,
      size: att.size,
      mimeType: att.mimeType,
      key: att.key,
      url: att.url,
      uploadedBy: att.uploadedBy ? toId(att.uploadedBy) : undefined,
      createdAt: att.createdAt || new Date(),
    }));
  }

  const t = devStore.tasks.get(taskId);
  if (!t || !Array.isArray(t.attachments)) return [];
  return t.attachments;
}

/**
 * Add a newly uploaded file as an attachment to a task.
 */
export async function addTaskAttachment(
  taskId: string,
  input: AttachmentInput,
  userId: string
): Promise<StoredAttachment> {
  const attachmentId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const attachmentObj: StoredAttachment = {
    id: attachmentId,
    name: input.name,
    size: input.size,
    mimeType: input.mimeType,
    key: input.key,
    url: input.url,
    uploadedBy: userId,
    createdAt: new Date(),
  };

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const taskOid = new mongoose.Types.ObjectId(taskId);
    const userOid = new mongoose.Types.ObjectId(userId);

    // 1. Record FileAsset
    try {
      const fileDoc = await FileAsset.create({
        uploadedBy: userOid,
        name: input.name,
        originalName: input.name,
        mimeType: input.mimeType,
        size: input.size,
        storageKey: input.key,
      });

      // 2. Record Attachment link
      await Attachment.create({
        fileId: fileDoc._id,
        resourceType: 'task',
        resourceId: taskId,
        createdBy: userOid,
      });
    } catch {
      // Best-effort for auxiliary records
    }

    // 3. Push to Task.attachments
    const updatedTask = await Task.findByIdAndUpdate(
      taskOid,
      {
        $push: {
          attachments: {
            id: attachmentId,
            name: input.name,
            size: input.size,
            mimeType: input.mimeType,
            key: input.key,
            url: input.url,
            uploadedBy: userId,
            createdAt: attachmentObj.createdAt,
          },
        },
      },
      { new: true }
    )
      .select('title workspaceId projectId')
      .lean();

    if (updatedTask && (updatedTask as any).workspaceId) {
      await emitActivity({
        workspaceId: toId((updatedTask as any).workspaceId),
        projectId: (updatedTask as any).projectId ? toId((updatedTask as any).projectId) : undefined,
        actorId: userId,
        verb: 'task.updated',
        entityType: 'task',
        entityId: taskId,
        entityTitle: (updatedTask as any).title || 'Task',
        meta: { action: 'attachment_added', fileName: input.name },
      });
      await recordTaskHistory({
        taskId,
        projectId: (updatedTask as any).projectId ? toId((updatedTask as any).projectId) : null,
        workspaceId: toId((updatedTask as any).workspaceId),
        actorId: userId,
        action: 'FILE_ATTACHED',
        newValue: input.name,
      });
    }

    return attachmentObj;
  }

  // devStore fallback
  const task = devStore.tasks.get(taskId);
  if (task) {
    if (!Array.isArray(task.attachments)) task.attachments = [];
    task.attachments.push(attachmentObj);
    devStore.tasks.set(taskId, { ...task, updatedAt: new Date() });

    if (task.workspaceId) {
      await emitActivity({
        workspaceId: toId(task.workspaceId),
        projectId: task.projectId ? toId(task.projectId) : undefined,
        actorId: userId,
        verb: 'task.updated',
        entityType: 'task',
        entityId: taskId,
        entityTitle: task.title || 'Task',
        meta: { action: 'attachment_added', fileName: input.name },
      });
      await recordTaskHistory({
        taskId,
        projectId: task.projectId ? toId(task.projectId) : null,
        workspaceId: toId(task.workspaceId),
        actorId: userId,
        action: 'FILE_ATTACHED',
        newValue: input.name,
      });
    }
  }

  return attachmentObj;
}

/**
 * Remove an attachment from a task.
 */
export async function deleteTaskAttachment(
  taskId: string,
  attachmentId: string,
  userId: string
): Promise<{ success: boolean }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const taskOid = new mongoose.Types.ObjectId(taskId);

    const task = await Task.findByIdAndUpdate(
      taskOid,
      {
        $pull: {
          attachments: {
            $or: [{ id: attachmentId }, { _id: mongoose.Types.ObjectId.isValid(attachmentId) ? new mongoose.Types.ObjectId(attachmentId) : undefined }],
          },
        },
      },
      { new: true }
    )
      .select('title workspaceId projectId')
      .lean();

    if (task && (task as any).workspaceId) {
      await emitActivity({
        workspaceId: toId((task as any).workspaceId),
        projectId: (task as any).projectId ? toId((task as any).projectId) : undefined,
        actorId: userId,
        verb: 'task.updated',
        entityType: 'task',
        entityId: taskId,
        entityTitle: (task as any).title || 'Task',
        meta: { action: 'attachment_removed', attachmentId },
      });
      await recordTaskHistory({
        taskId,
        projectId: (task as any).projectId ? toId((task as any).projectId) : null,
        workspaceId: toId((task as any).workspaceId),
        actorId: userId,
        action: 'FILE_REMOVED',
        metadata: { attachmentId },
      });
    }

    return { success: true };
  }

  const task = devStore.tasks.get(taskId);
  if (task && Array.isArray(task.attachments)) {
    task.attachments = task.attachments.filter((a: any) => a.id !== attachmentId && a._id !== attachmentId);
    devStore.tasks.set(taskId, { ...task, updatedAt: new Date() });

    if (task.workspaceId) {
      await emitActivity({
        workspaceId: toId(task.workspaceId),
        projectId: task.projectId ? toId(task.projectId) : undefined,
        actorId: userId,
        verb: 'task.updated',
        entityType: 'task',
        entityId: taskId,
        entityTitle: task.title || 'Task',
        meta: { action: 'attachment_removed', attachmentId },
      });
      await recordTaskHistory({
        taskId,
        projectId: task.projectId ? toId(task.projectId) : null,
        workspaceId: toId(task.workspaceId),
        actorId: userId,
        action: 'FILE_REMOVED',
        metadata: { attachmentId },
      });
    }
  }

  return { success: true };
}
