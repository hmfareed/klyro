import mongoose from 'mongoose';
import {
  connectDB,
  Bookmark,
  Task,
  Project,
  Meeting,
  Milestone,
  Roadmap,
  FileAsset,
  Message,
  Channel,
} from '@klyro/db';
import type {
  Bookmark as BookmarkType,
  ToggleBookmarkInput,
  BookmarkResourceType,
  BookmarkListResponse,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

/**
 * Auto-resolves missing display title, subtitle, url, and metadata for a bookmarked resource.
 */
export async function resolveResourceDetails(
  resourceType: BookmarkResourceType,
  resourceId: string,
  workspaceId: string
): Promise<{ title: string; subtitle?: string; url: string; meta?: Record<string, any> }> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (resourceType === 'task') {
      const task = await Task.findById(oid(resourceId)).select('title key status priority projectId').lean();
      if (task) {
        return {
          title: (task as any).title || 'Task',
          subtitle: `${(task as any).key ? (task as any).key + ' · ' : ''}${(task as any).status || 'todo'}`,
          url: `/spaces/${toId((task as any).projectId)}/work-items/${toId((task as any)._id)}`,
          meta: { key: (task as any).key, status: (task as any).status, priority: (task as any).priority },
        };
      }
    } else if (resourceType === 'project') {
      const project = await Project.findById(oid(resourceId)).select('name key description').lean();
      if (project) {
        return {
          title: (project as any).name || 'Space',
          subtitle: (project as any).key ? `Space ${(project as any).key}` : (project as any).description,
          url: `/spaces/${toId((project as any)._id)}`,
          meta: { key: (project as any).key },
        };
      }
    } else if (resourceType === 'meeting') {
      const meeting = await Meeting.findById(oid(resourceId)).select('title scheduledStart status').lean();
      if (meeting) {
        const dateStr = (meeting as any).scheduledStart ? new Date((meeting as any).scheduledStart).toLocaleDateString() : '';
        return {
          title: (meeting as any).title || 'Meeting',
          subtitle: `Meeting${dateStr ? ' · ' + dateStr : ''} · ${(meeting as any).status || 'scheduled'}`,
          url: `/workspace?meeting=${toId((meeting as any)._id)}`,
          meta: { status: (meeting as any).status },
        };
      }
    } else if (resourceType === 'milestone') {
      const milestone = await Milestone.findById(oid(resourceId)).select('title status dueDate projectId').lean();
      if (milestone) {
        return {
          title: (milestone as any).title || 'Milestone',
          subtitle: `Milestone · ${(milestone as any).status || 'open'}`,
          url: `/spaces/${toId((milestone as any).projectId)}/roadmap`,
          meta: { status: (milestone as any).status },
        };
      }
    } else if (resourceType === 'roadmap') {
      const roadmap = await Roadmap.findById(oid(resourceId)).select('name projectId description').lean();
      if (roadmap) {
        return {
          title: (roadmap as any).name || 'Roadmap',
          subtitle: (roadmap as any).description || 'Strategic Roadmap',
          url: `/spaces/${toId((roadmap as any).projectId)}/roadmap`,
        };
      }
    } else if (resourceType === 'file') {
      const file = await FileAsset.findById(oid(resourceId)).select('name originalName mimeType size').lean();
      if (file) {
        const name = (file as any).name || (file as any).originalName || 'File';
        const sizeStr = (file as any).size ? `${((file as any).size / (1024 * 1024)).toFixed(1)} MB` : '';
        return {
          title: name,
          subtitle: `${(file as any).mimeType || 'File'}${sizeStr ? ' · ' + sizeStr : ''}`,
          url: `/api/v1/files/${toId((file as any)._id)}/download`,
          meta: { mimeType: (file as any).mimeType, size: (file as any).size },
        };
      }
    } else if (resourceType === 'message') {
      const message = await Message.findById(oid(resourceId)).select('content channelId').lean();
      if (message) {
        const channel = await Channel.findById((message as any).channelId).select('name').lean();
        return {
          title: channel ? `Message in #${(channel as any).name}` : 'Saved Message',
          subtitle: (message as any).content ? `${(message as any).content.slice(0, 60)}...` : undefined,
          url: `/workspace?channel=${toId((message as any).channelId)}`,
        };
      }
    }
  } else {
    // devStore resolution
    if (resourceType === 'task') {
      const task = devStore.tasks.get(resourceId);
      if (task) {
        return {
          title: task.title || 'Task',
          subtitle: `${task.key ? task.key + ' · ' : ''}${task.status || 'todo'}`,
          url: `/spaces/${toId(task.projectId)}/work-items/${toId(task._id || task.id)}`,
          meta: { key: task.key, status: task.status, priority: task.priority },
        };
      }
    } else if (resourceType === 'project') {
      const project = devStore.projects.get(resourceId);
      if (project) {
        return {
          title: project.name || 'Space',
          subtitle: project.key ? `Space ${project.key}` : project.description,
          url: `/spaces/${toId(project._id || project.id)}`,
          meta: { key: project.key },
        };
      }
    } else if (resourceType === 'meeting') {
      const meeting = devStore.meetings.get(resourceId);
      if (meeting) {
        return {
          title: meeting.title || 'Meeting',
          subtitle: `Meeting · ${meeting.status || 'scheduled'}`,
          url: `/workspace?meeting=${toId(meeting._id || meeting.id)}`,
          meta: { status: meeting.status },
        };
      }
    } else if (resourceType === 'milestone') {
      const milestone = devStore.milestones.get(resourceId);
      if (milestone) {
        return {
          title: milestone.title || 'Milestone',
          subtitle: `Milestone · ${milestone.status || 'open'}`,
          url: `/spaces/${toId(milestone.projectId)}/roadmap`,
          meta: { status: milestone.status },
        };
      }
    } else if (resourceType === 'roadmap') {
      const roadmap = devStore.roadmaps.get(resourceId);
      if (roadmap) {
        return {
          title: roadmap.name || 'Roadmap',
          subtitle: roadmap.description || 'Strategic Roadmap',
          url: `/spaces/${toId(roadmap.projectId)}/roadmap`,
        };
      }
    } else if (resourceType === 'file') {
      const file = devStore.fileAssets.get(resourceId);
      if (file) {
        return {
          title: file.name || file.originalName || 'File',
          subtitle: file.mimeType || 'File',
          url: `/api/v1/files/${toId(file._id || file.id)}/download`,
          meta: { mimeType: file.mimeType },
        };
      }
    } else if (resourceType === 'message') {
      const message = devStore.messages.get(resourceId);
      if (message) {
        const channel = devStore.channels.get(toId(message.channelId));
        return {
          title: channel ? `Message in #${channel.name}` : 'Saved Message',
          subtitle: message.content ? `${message.content.slice(0, 60)}...` : undefined,
          url: `/workspace?channel=${toId(message.channelId)}`,
        };
      }
    }
  }

  // Fallback
  return {
    title: `${resourceType.charAt(0).toUpperCase() + resourceType.slice(1)} #${resourceId.slice(0, 8)}`,
    url: `/spaces`,
  };
}

/**
 * Toggles a bookmark for the user. If already bookmarked, removes it; otherwise creates it.
 */
export async function toggleBookmark(
  userId: string,
  workspaceId: string,
  input: ToggleBookmarkInput
): Promise<{ bookmarked: boolean; bookmark?: BookmarkType; bookmarkId?: string }> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const existing = await Bookmark.findOne({
      userId: oid(userId),
      resourceType: input.resourceType,
      resourceId: input.resourceId,
    });

    if (existing) {
      await Bookmark.deleteOne({ _id: existing._id });
      return { bookmarked: false, bookmarkId: toId(existing._id) };
    }

    // Auto-resolve missing details
    let title = input.title;
    let subtitle = input.subtitle;
    let url = input.url;
    let meta = input.meta;

    if (!title || !url) {
      const resolved = await resolveResourceDetails(input.resourceType, input.resourceId, workspaceId);
      title = title || resolved.title;
      subtitle = subtitle || resolved.subtitle;
      url = url || resolved.url;
      meta = { ...(resolved.meta || {}), ...(meta || {}) };
    }

    const created = await Bookmark.create({
      userId: oid(userId),
      workspaceId: oid(workspaceId),
      resourceType: input.resourceType,
      resourceId: input.resourceId,
      title,
      subtitle,
      url,
      meta: meta || {},
    });

    return {
      bookmarked: true,
      bookmark: toJSON(created) as BookmarkType,
    };
  }

  // devStore
  let foundId: string | null = null;
  for (const [id, b] of devStore.bookmarks.entries()) {
    if (
      toId(b.userId) === userId &&
      b.resourceType === input.resourceType &&
      b.resourceId === input.resourceId
    ) {
      foundId = id;
      break;
    }
  }

  if (foundId) {
    devStore.bookmarks.delete(foundId);
    return { bookmarked: false, bookmarkId: foundId };
  }

  let title = input.title;
  let subtitle = input.subtitle;
  let url = input.url;
  let meta = input.meta;

  if (!title || !url) {
    const resolved = await resolveResourceDetails(input.resourceType, input.resourceId, workspaceId);
    title = title || resolved.title;
    subtitle = subtitle || resolved.subtitle;
    url = url || resolved.url;
    meta = { ...(resolved.meta || {}), ...(meta || {}) };
  }

  const id = `bm-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const newBm = {
    _id: id,
    id,
    userId,
    workspaceId,
    resourceType: input.resourceType,
    resourceId: input.resourceId,
    title,
    subtitle,
    url,
    meta: meta || {},
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.bookmarks.set(id, newBm);

  return {
    bookmarked: true,
    bookmark: toJSON(newBm) as BookmarkType,
  };
}

/**
 * Retrieves the current user's personal bookmarks.
 *
 * `workspaceId` is optional. Omit it (or pass null) to aggregate across every
 * workspace the user belongs to — the sidebar's Starred section is global, so it
 * cannot scope to a single one. The read is always filtered by `userId`, so the
 * unscoped form still only ever returns the caller's own rows.
 */
export async function getUserBookmarks(
  userId: string,
  workspaceId?: string | null,
  options?: {
    resourceType?: BookmarkResourceType;
    query?: string;
    limit?: number;
    skip?: number;
  }
): Promise<BookmarkListResponse> {
  const mongoOk = await isMongoAvailable();
  const limit = Math.min(options?.limit ?? 50, 100);
  const skip = options?.skip ?? 0;
  const qLower = (options?.query || '').trim().toLowerCase();
  const scopedWorkspaceId = workspaceId || null;

  if (mongoOk) {
    await connectDB();
    const query: any = { userId: oid(userId) };
    if (scopedWorkspaceId) {
      query.workspaceId = oid(scopedWorkspaceId);
    }

    if (options?.resourceType) {
      query.resourceType = options.resourceType;
    }

    if (qLower) {
      const regex = new RegExp(qLower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ title: regex }, { subtitle: regex }];
    }

    const [rawBookmarks, totalCount] = await Promise.all([
      Bookmark.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Bookmark.countDocuments(query),
    ]);

    return {
      bookmarks: rawBookmarks.map((b) => ({
        ...toJSON(b),
        id: toId(b._id),
      })) as BookmarkType[],
      totalCount,
    };
  }

  // devStore
  const filtered: any[] = [];
  for (const b of devStore.bookmarks.values()) {
    if (toId(b.userId) !== userId) continue;
    if (scopedWorkspaceId && toId(b.workspaceId) !== scopedWorkspaceId) continue;
    if (options?.resourceType && b.resourceType !== options.resourceType) continue;
    if (qLower) {
      const matchTitle = b.title && b.title.toLowerCase().includes(qLower);
      const matchSubtitle = b.subtitle && b.subtitle.toLowerCase().includes(qLower);
      if (!matchTitle && !matchSubtitle) continue;
    }
    filtered.push(b);
  }

  filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const totalCount = filtered.length;
  const paged = filtered.slice(skip, skip + limit);

  return {
    bookmarks: paged.map((b) => ({
      ...toJSON(b),
      id: toId(b._id || b.id),
    })) as BookmarkType[],
    totalCount,
  };
}

/**
 * Checks if a specific resource is bookmarked by the user.
 */
export async function isResourceBookmarked(
  userId: string,
  resourceType: BookmarkResourceType,
  resourceId: string
): Promise<boolean> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const exists = await Bookmark.exists({
      userId: oid(userId),
      resourceType,
      resourceId,
    });
    return Boolean(exists);
  }

  for (const b of devStore.bookmarks.values()) {
    if (toId(b.userId) === userId && b.resourceType === resourceType && b.resourceId === resourceId) {
      return true;
    }
  }
  return false;
}

/**
 * Batch checks bookmark states for multiple resource IDs (useful for card lists).
 */
export async function batchCheckBookmarks(
  userId: string,
  resourceType: BookmarkResourceType,
  resourceIds: string[]
): Promise<Record<string, boolean>> {
  const result: Record<string, boolean> = {};
  for (const id of resourceIds) result[id] = false;

  if (resourceIds.length === 0) return result;

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const bookmarks = await Bookmark.find({
      userId: oid(userId),
      resourceType,
      resourceId: { $in: resourceIds },
    })
      .select('resourceId')
      .lean();

    for (const b of bookmarks) {
      result[b.resourceId] = true;
    }
    return result;
  }

  for (const b of devStore.bookmarks.values()) {
    if (toId(b.userId) === userId && b.resourceType === resourceType && resourceIds.includes(b.resourceId)) {
      result[b.resourceId] = true;
    }
  }
  return result;
}

/**
 * Removes a specific bookmark owned by the user.
 */
export async function removeBookmark(
  userId: string,
  bookmarkId: string
): Promise<{ success: boolean }> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (mongoose.Types.ObjectId.isValid(bookmarkId)) {
      await Bookmark.deleteOne({ _id: oid(bookmarkId), userId: oid(userId) });
    }
    return { success: true };
  }

  const existing = devStore.bookmarks.get(bookmarkId);
  if (existing && toId(existing.userId) === userId) {
    devStore.bookmarks.delete(bookmarkId);
  }
  return { success: true };
}
