import mongoose from 'mongoose';
import {
  connectDB,
  FigmaFile,
  IFigmaFileDocument,
  Task,
  Project,
} from '@klyro/db';
import type {
  FigmaFile as IFigmaFile,
  LinkFigmaFileInput,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Extracts fileKey, nodeId, and default fileName from any Figma URL (§9).
 * Supports:
 * - https://www.figma.com/design/:key/:title?node-id=...
 * - https://www.figma.com/file/:key/:title?node-id=...
 * - https://www.figma.com/proto/:key/:title?node-id=...
 */
export function extractFigmaDetails(url: string): {
  fileKey: string;
  nodeId?: string;
  inferredName?: string;
} {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('figma.com')) {
      throw new Error('Not a valid figma.com URL');
    }

    const pathParts = parsed.pathname.split('/').filter(Boolean);
    // Patterns: ['design', 'FILE_KEY', 'Title-Here'] or ['file', 'FILE_KEY', 'Title-Here']
    let fileKey = '';
    let slug = '';

    if (['design', 'file', 'proto'].includes(pathParts[0]) && pathParts[1]) {
      fileKey = pathParts[1];
      slug = pathParts[2] || '';
    } else if (pathParts[0]) {
      fileKey = pathParts[0];
      slug = pathParts[1] || '';
    }

    if (!fileKey) {
      throw new Error('Could not parse Figma file key from URL');
    }

    // Node ID (frame/component selection)
    let nodeId = parsed.searchParams.get('node-id') || undefined;
    if (nodeId) {
      // Decode and normalize e.g. 1-2 or 1%3A2 to 1:2
      nodeId = decodeURIComponent(nodeId).replace('-', ':');
    }

    let inferredName = '';
    if (slug) {
      inferredName = decodeURIComponent(slug).replace(/[-_]+/g, ' ').trim();
    }

    return { fileKey, nodeId, inferredName };
  } catch (err: any) {
    throw new Error(err.message || 'Invalid Figma URL format');
  }
}

/**
 * Constructs a secure iframe embed URL for Figma.
 */
export function generateFigmaEmbedUrl(url: string): string {
  return `https://www.figma.com/embed?embed_host=klyro&url=${encodeURIComponent(url)}`;
}

// ==========================================
// Figma Service Methods (§9)
// ==========================================

export async function linkFigmaFile(
  workspaceId: string,
  input: LinkFigmaFileInput,
  userId?: string
): Promise<IFigmaFile> {
  const { fileKey, nodeId, inferredName } = extractFigmaDetails(input.url);
  const embedUrl = generateFigmaEmbedUrl(input.url);
  const name = input.name?.trim() || inferredName || `Figma Design (${fileKey.slice(0, 6)})`;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const doc = await FigmaFile.create({
      workspaceId: oid(workspaceId),
      projectId: input.projectId ? oid(input.projectId) : undefined,
      taskId: input.taskId ? oid(input.taskId) : undefined,
      name,
      fileKey,
      nodeId,
      url: input.url,
      embedUrl,
      createdBy: userId ? oid(userId) : undefined,
    });

    if (input.taskId) {
      await Task.updateOne(
        { _id: oid(input.taskId) },
        {
          $push: {
            figmaFiles: {
              id: toId(doc._id),
              name,
              url: input.url,
              embedUrl,
              nodeId,
              fileKey,
            },
          },
        }
      ).catch(() => {});

      if (userId) {
        emitActivity({
          workspaceId,
          projectId: input.projectId,
          actorId: userId,
          verb: 'task.updated',
          entityType: 'task',
          entityId: input.taskId,
          entityTitle: name,
          meta: { action: 'figma_linked', figmaUrl: input.url },
        }).catch(() => {});
      }
    }

    return toJSON(doc);
  }

  // devStore
  const id = `figma-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date();
  const figmaObj = {
    _id: id,
    id,
    workspaceId,
    projectId: input.projectId || null,
    taskId: input.taskId || null,
    name,
    fileKey,
    nodeId: nodeId || null,
    url: input.url,
    embedUrl,
    createdBy: userId || null,
    createdAt: now,
    updatedAt: now,
  };

  devStore.figmaFiles.set(id, figmaObj);

  if (input.taskId) {
    const task = devStore.tasks.get(input.taskId);
    if (task) {
      task.figmaFiles = task.figmaFiles || [];
      task.figmaFiles.push({
        id,
        name,
        url: input.url,
        embedUrl,
        nodeId,
        fileKey,
      });
      task.updatedAt = now;
      devStore.tasks.set(input.taskId, task);
    }
  }

  return toJSON(figmaObj);
}

export async function getProjectFigmaFiles(projectId: string): Promise<IFigmaFile[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(projectId)) return [];
    const docs = await FigmaFile.find({ projectId: oid(projectId) })
      .sort({ createdAt: -1 })
      .lean();
    return docs.map(toJSON);
  }

  const list: any[] = [];
  for (const f of devStore.figmaFiles.values()) {
    if (toId(f.projectId) === projectId) list.push(f);
  }
  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return list.map(toJSON);
}

export async function getTaskFigmaFiles(taskId: string): Promise<IFigmaFile[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId)) {
      // Look up by task key if not ObjectId
      const task = await Task.findOne({ key: taskId.toUpperCase() }).lean();
      if (task) {
        const docs = await FigmaFile.find({ taskId: task._id }).sort({ createdAt: -1 }).lean();
        return docs.map(toJSON);
      }
      return [];
    }
    const docs = await FigmaFile.find({ taskId: oid(taskId) }).sort({ createdAt: -1 }).lean();
    return docs.map(toJSON);
  }

  const list: any[] = [];
  for (const f of devStore.figmaFiles.values()) {
    if (toId(f.taskId) === taskId) list.push(f);
  }
  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return list.map(toJSON);
}

export async function unlinkFigmaFile(fileId: string, userId?: string): Promise<{ success: boolean }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(fileId)) return { success: false };
    const doc = await FigmaFile.findById(fileId).lean();
    if (doc) {
      if (doc.taskId) {
        await Task.updateOne(
          { _id: doc.taskId },
          { $pull: { figmaFiles: { id: fileId } } }
        ).catch(() => {});
      }
      await FigmaFile.deleteOne({ _id: oid(fileId) });
    }
    return { success: true };
  }

  const existing = devStore.figmaFiles.get(fileId);
  if (existing) {
    if (existing.taskId) {
      const task = devStore.tasks.get(existing.taskId);
      if (task && Array.isArray(task.figmaFiles)) {
        task.figmaFiles = task.figmaFiles.filter((f: any) => f.id !== fileId);
        task.updatedAt = new Date();
      }
    }
    devStore.figmaFiles.delete(fileId);
  }
  return { success: true };
}
