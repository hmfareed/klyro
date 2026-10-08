import mongoose from 'mongoose';
import crypto from 'crypto';
import { connectDB, Roadmap, RoadmapItem, RoadmapConnection, RoadmapSnapshot, Milestone, Task, Project } from '@klyro/db';
import {
  CreateRoadmapInput,
  UpdateRoadmapInput,
  CreateRoadmapItemInput,
  UpdateRoadmapItemInput,
  CreateRoadmapConnectionInput,
  UpdateRoadmapConnectionInput,
  CanvasBulkSaveInput,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import { notifyRoadmap } from './notificationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function isOid(v: unknown): boolean {
  return typeof v === 'string' && mongoose.Types.ObjectId.isValid(v);
}

function toOid(v: unknown): mongoose.Types.ObjectId | undefined {
  return isOid(v) ? new mongoose.Types.ObjectId(v as string) : undefined;
}

function parseDateOrUndefined(v: unknown): Date | undefined {
  if (v === undefined || v === null || v === '') return undefined;
  const d = new Date(v as any);
  return Number.isNaN(+d) ? undefined : d;
}

function stripUndefined<T extends Record<string, any>>(obj: T): Partial<T> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as Partial<T>;
}

const DEFAULT_LANES = [
  { id: 'core', name: 'Core Initiatives', color: '#6366f1', order: 0 },
  { id: 'frontend', name: 'Frontend & UI', color: '#3b82f6', order: 1 },
  { id: 'backend', name: 'Backend & API', color: '#10b981', order: 2 },
  { id: 'research', name: 'Research & AI', color: '#8b5cf6', order: 3 },
];

export async function getProjectRoadmaps(projectId: string) {  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    let roadmaps = await Roadmap.find({
      projectId: new mongoose.Types.ObjectId(projectId),
    })
      .sort({ createdAt: 1 })
      .lean();

    if (roadmaps.length === 0) {
      const defaultRm = await Roadmap.create({
        projectId: new mongoose.Types.ObjectId(projectId),
        name: 'Product Delivery Roadmap',
        description: 'Quarterly milestones and cross-functional feature timeline.',
        lanes: DEFAULT_LANES,
      });
      return [toJSON(defaultRm)];
    }

    return roadmaps.map(toJSON);
  }

  const list: any[] = [];
  for (const rm of devStore.roadmaps.values()) {
    if (rm.projectId === projectId) {
      list.push(rm);
    }
  }

  if (list.length === 0) {
    const id = new mongoose.Types.ObjectId().toString();
    const defaultRm = {
      _id: id,
      id,
      projectId,
      name: 'Product Delivery Roadmap',
      description: 'Quarterly milestones and cross-functional feature timeline.',
      viewDefaults: {
        mode: 'timeline',
        zoom: 'month',
        showDependencies: true,
        showIcons: true,
        showProgress: true,
      },
      lanes: DEFAULT_LANES,
      theme: 'light',
      shareEnabled: false,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    devStore.roadmaps.set(id, defaultRm);
    return [toJSON(defaultRm)];
  }

  return list.map(toJSON);
}

/**
 * Roadmap context for a work item: roadmap items carrying its linkedTaskId,
 * each resolved to its roadmap (+ milestone title when set). Permission
 * filtering happens at the route layer through the task's read gate.
 */
export async function listTaskRoadmapLinks(taskId: string): Promise<any[]> {
  const mongoOk = await isMongoAvailable();
  const toIdLocal = (v: any): string => v?.toString?.() ?? String(v ?? '');
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(taskId)) return [];
    const oid = new mongoose.Types.ObjectId(taskId);
    const items = await RoadmapItem.find({ linkedTaskId: oid }).lean();
    const out: any[] = [];
    for (const it of items as any[]) {
      const rm = await Roadmap.findById(it.roadmapId).select('name projectId').lean();
      let milestoneTitle: string | null = null;
      if (it.milestoneId) {
        const ms = await Milestone.findById(it.milestoneId).select('title').lean();
        milestoneTitle = (ms as any)?.title || null;
      }
      out.push({
        itemId: toIdLocal(it._id),
        itemTitle: it.title || 'Roadmap item',
        itemStatus: it.status || 'planned',
        milestoneId: it.milestoneId ? toIdLocal(it.milestoneId) : null,
        milestoneTitle,
        roadmapId: toIdLocal(it.roadmapId),
        roadmapName: (rm as any)?.name || 'Roadmap',
        projectId: (rm as any)?.projectId ? toIdLocal((rm as any).projectId) : null,
      });
    }
    return out;
  }
  const out: any[] = [];
  for (const it of devStore.roadmapItems.values()) {
    if (String(it.linkedTaskId || '') !== String(taskId)) continue;
    const rm = devStore.roadmaps.get(toIdLocal(it.roadmapId));
    let milestoneTitle: string | null = null;
    if (it.milestoneId) {
      const ms = [...devStore.milestones.values()].find(
        (m: any) => String(m._id || m.id) === String(it.milestoneId)
      );
      milestoneTitle = ms?.title || null;
    }
    out.push({
      itemId: toIdLocal(it._id || it.id),
      itemTitle: it.title || 'Roadmap item',
      itemStatus: it.status || 'planned',
      milestoneId: it.milestoneId ? toIdLocal(it.milestoneId) : null,
      milestoneTitle,
      roadmapId: toIdLocal(it.roadmapId),
      roadmapName: rm?.name || 'Roadmap',
      projectId: rm?.projectId ? toIdLocal(rm.projectId) : null,
    });
  }
  return out;
}

export async function createRoadmap(projectId: string, input: CreateRoadmapInput, opts?: { ownerId?: string }) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      ownerId: opts?.ownerId && mongoose.Types.ObjectId.isValid(opts.ownerId)
        ? new mongoose.Types.ObjectId(opts.ownerId)
        : undefined,
      name: input.name.trim(),
      description: input.description || '',
      viewDefaults: input.viewDefaults,
      lanes: input.lanes && input.lanes.length > 0 ? input.lanes : DEFAULT_LANES,
    });
    await emitRoadmapCreated(rm.toObject(), opts?.ownerId);
    return toJSON(rm);
  }

  const id = new mongoose.Types.ObjectId().toString();
  const rm = {
    _id: id,
    id,
    projectId,
    ownerId: opts?.ownerId,
    name: input.name.trim(),
    description: input.description || '',
    viewDefaults: input.viewDefaults || {
      mode: 'timeline',
      zoom: 'month',
      showDependencies: true,
      showIcons: true,
      showProgress: true,
    },
    lanes: input.lanes && input.lanes.length > 0 ? input.lanes : DEFAULT_LANES,
    theme: 'light',
    shareEnabled: false,
    version: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.roadmaps.set(id, rm);
  await emitRoadmapCreated(rm, opts?.ownerId);
  return toJSON(rm);
}

/** Shared emit for both creation paths (§29). */
async function emitRoadmapCreated(rm: any, ownerId?: string) {
  if (!ownerId) return;
  const project = await getRoadmapProject(rm.projectId);
  if (!project?.workspaceId) return;
  const rmId = toId(rm._id || rm.id);
  await emitActivity({
    workspaceId: toId(project.workspaceId),
    projectId: toId(rm.projectId),
    actorId: ownerId,
    verb: 'roadmap.created',
    entityType: 'roadmap',
    entityId: rmId,
    entityTitle: rm.name || 'a roadmap',
  });
  const projOwner = project.ownerId ? toId(project.ownerId) : null;
  if (projOwner && projOwner !== ownerId) {
    await notifyRoadmap(projOwner, ownerId, {
      id: rmId,
      name: rm.name || 'a roadmap',
      projectId: toId(rm.projectId),
      workspaceId: toId(project.workspaceId),
    }, 'created');
  }
}

async function getRoadmapProject(projectId: any): Promise<any | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(toId(projectId))) return null;
    return await Project.findById(toId(projectId)).select('workspaceId name ownerId').lean();
  }
  return devStore.projects.get(toId(projectId)) || null;
}

export async function getRoadmapById(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.findById(roadmapId).lean();
    return rm ? toJSON(rm) : null;
  }
  const rm = devStore.roadmaps.get(roadmapId);
  return rm ? toJSON(rm) : null;
}

export async function updateRoadmap(roadmapId: string, input: UpdateRoadmapInput, opts?: { actorId?: string }) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await Roadmap.findByIdAndUpdate(
      roadmapId,
      { $set: input, $inc: { version: 1 } },
      { new: true, runValidators: true }
    ).lean();
    if (updated && opts?.actorId && (input.name !== undefined || input.description !== undefined || (input as any).status !== undefined)) {
      await emitRoadmapUpdated(updated, opts.actorId);
    }
    return updated ? toJSON(updated) : null;
  }

  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) return null;
  const updated = {
    ...rm,
    ...input,
    version: (rm.version || 1) + 1,
    updatedAt: new Date(),
  };
  devStore.roadmaps.set(roadmapId, updated);
  if (opts?.actorId && (input.name !== undefined || input.description !== undefined || (input as any).status !== undefined)) {
    await emitRoadmapUpdated(updated, opts.actorId);
  }
  return toJSON(updated);
}

/** Metadata updates only — canvas autosaves use the bulk endpoint (§58) and stay quiet. */
async function emitRoadmapUpdated(rm: any, actorId: string) {
  const project = await getRoadmapProject(rm.projectId);
  if (!project?.workspaceId) return;
  const rmId = toId(rm._id || rm.id);
  await emitActivity({
    workspaceId: toId(project.workspaceId),
    projectId: toId(rm.projectId),
    actorId,
    verb: 'roadmap.updated',
    entityType: 'roadmap',
    entityId: rmId,
    entityTitle: rm.name || 'a roadmap',
  });
  const projOwner = project.ownerId ? toId(project.ownerId) : null;
  if (projOwner && projOwner !== actorId) {
    await notifyRoadmap(projOwner, actorId, {
      id: rmId,
      name: rm.name || 'a roadmap',
      projectId: toId(rm.projectId),
      workspaceId: toId(project.workspaceId),
    }, 'updated');
  }
}

export async function deleteRoadmap(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Roadmap.findByIdAndDelete(roadmapId);
    await RoadmapItem.deleteMany({ roadmapId: new mongoose.Types.ObjectId(roadmapId) });
    return { success: true };
  }

  devStore.roadmaps.delete(roadmapId);
  for (const [id, item] of devStore.roadmapItems.entries()) {
    if (item.roadmapId === roadmapId) {
      devStore.roadmapItems.delete(id);
    }
  }
  return { success: true };
}

// -------------------------------------------------------------
// Roadmap Items
// -------------------------------------------------------------

export async function getRoadmapItems(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const items = await RoadmapItem.find({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
    })
      .sort({ start: 1 })
      .lean();
    const list = items.map(toJSON);
    const byId = new Map<string, any>();
    for (const it of list) {
      const k = String(it.id || it._id || '');
      if (k) byId.set(k, it);
    }
    return Array.from(byId.values());
  }

  const byId = new Map<string, any>();
  const unkeyed: any[] = [];
  for (const item of devStore.roadmapItems.values()) {
    if (item.roadmapId === roadmapId) {
      const k = String(item.id || item._id || '');
      if (k) byId.set(k, item);
      else unkeyed.push(item);
    }
  }
  const all = [...Array.from(byId.values()), ...unkeyed];
  return all.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()).map(toJSON);
}

function toObjectIdOrUndefined(v: unknown) {
  if (v === undefined || v === null || v === '') return undefined;
  try {
    return new mongoose.Types.ObjectId(v as string);
  } catch {
    return undefined;
  }
}

function canvasFieldsFromInput(input: Record<string, any>) {
  const out: Record<string, any> = {};
  if (input.shapeKind !== undefined) out.shapeKind = input.shapeKind;
  if (input.position !== undefined) out.position = input.position;
  if (input.width !== undefined) out.width = input.width;
  if (input.height !== undefined) out.height = input.height;
  if (input.rotation !== undefined) out.rotation = input.rotation;
  if (input.zIndex !== undefined) out.zIndex = input.zIndex;
  if (input.content !== undefined) out.content = input.content;
  if (input.style !== undefined) out.style = input.style;
  if (input.frameId !== undefined) out.frameId = input.frameId || undefined;
  if (input.groupId !== undefined) out.groupId = input.groupId || undefined;
  if (input.locked !== undefined) out.locked = input.locked;
  if (input.hidden !== undefined) out.hidden = input.hidden;
  const lt = toObjectIdOrUndefined(input.linkedTaskId);
  if (lt !== undefined) out.linkedTaskId = lt;
  else if (input.linkedTaskId === null) out.linkedTaskId = undefined;
  const lm = toObjectIdOrUndefined(input.linkedMilestoneId);
  if (lm !== undefined) out.linkedMilestoneId = lm;
  else if (input.linkedMilestoneId === null) out.linkedMilestoneId = undefined;
  const lc = toObjectIdOrUndefined(input.linkedCalendarEventId);
  if (lc !== undefined) out.linkedCalendarEventId = lc;
  else if (input.linkedCalendarEventId === null) out.linkedCalendarEventId = undefined;
  return out;
}

export async function createRoadmapItem(
  roadmapId: string,
  projectId: string,
  input: CreateRoadmapItemInput
) {
  const canvas = canvasFieldsFromInput(input as Record<string, any>);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const item = await RoadmapItem.create({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
      projectId: new mongoose.Types.ObjectId(projectId),
      type: (input as any).type ?? 'feature',
      title: input.title.trim(),
      description: (input as any).description || '',
      laneId: (input as any).laneId || 'core',
      start: new Date(input.start as any),
      end: (input as any).end ? new Date((input as any).end) : undefined,
      status: (input as any).status ?? 'planned',
      icon: (input as any).icon ?? 'sparkles',
      color: (input as any).color ?? '#2563EB',
      dependsOn: ((input as any).dependsOn ?? []).map((d: any) => ({
        itemId: new mongoose.Types.ObjectId(d.itemId),
        type: d.type,
      })),
      progress: (input as any).progress ?? 0,
      ...canvas,
    });
    return toJSON(item);
  }

  const id = new mongoose.Types.ObjectId().toString();
  const item = {
    _id: id,
    id,
    roadmapId,
    projectId,
    type: (input as any).type ?? 'feature',
    title: input.title.trim(),
    description: (input as any).description || '',
    laneId: (input as any).laneId || 'core',
    start: new Date(input.start as any),
    end: (input as any).end ? new Date((input as any).end) : undefined,
    status: (input as any).status ?? 'planned',
    icon: (input as any).icon ?? 'sparkles',
    color: (input as any).color ?? '#2563EB',
    dependsOn: (input as any).dependsOn || [],
    progress: (input as any).progress ?? 0,
    ...canvasFieldsFromInput({ ...input, linkedTaskId: (input as any).linkedTaskId?.toString?.() ?? (input as any).linkedTaskId }),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.roadmapItems.set(id, item);
  return toJSON(item);
}

export async function updateRoadmapItem(itemId: string, input: UpdateRoadmapItemInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updates: any = { ...(input as Record<string, any>) };
    if ((input as any).start) updates.start = new Date((input as any).start);
    if ((input as any).end !== undefined) updates.end = (input as any).end ? new Date((input as any).end) : null;
    if ((input as any).dependsOn) {
      updates.dependsOn = (input as any).dependsOn.map((d: any) => ({
        itemId: new mongoose.Types.ObjectId(d.itemId),
        type: d.type,
      }));
    }
    Object.assign(updates, canvasFieldsFromInput(input as Record<string, any>));
    // Normalize explicit nulls to unset for links/frames
    for (const k of ['linkedTaskId', 'linkedMilestoneId', 'linkedCalendarEventId', 'frameId', 'groupId'] as const) {
      if ((input as any)[k] === null) updates[k] = undefined;
    }

    const updated = await RoadmapItem.findByIdAndUpdate(
      itemId,
      { $set: updates, $unset: Object.fromEntries(Object.entries(updates).filter(([, v]) => v === undefined).map(([k]) => [k, 1])) },
      { new: true, runValidators: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }

  const item = devStore.roadmapItems.get(itemId);
  if (!item) return null;
  const updated = {
    ...item,
    ...(input as Record<string, any>),
    start: (input as any).start ? new Date((input as any).start) : item.start,
    end: (input as any).end !== undefined ? ((input as any).end ? new Date((input as any).end) : undefined) : item.end,
    updatedAt: new Date(),
  };
  devStore.roadmapItems.set(itemId, updated);
  return toJSON(updated);
}

export async function deleteRoadmapItem(itemId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await RoadmapItem.findByIdAndDelete(itemId);
    return { success: true };
  }

  devStore.roadmapItems.delete(itemId);
  return { success: true };
}

// -------------------------------------------------------------
// Sharing & Milestones Import
// -------------------------------------------------------------

export async function generateRoadmapShareToken(roadmapId: string) {
  const token = crypto.randomBytes(24).toString('hex');
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await Roadmap.findByIdAndUpdate(
      roadmapId,
      { $set: { shareToken: token, shareEnabled: true } },
      { new: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }

  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) return null;
  rm.shareToken = token;
  rm.shareEnabled = true;
  rm.updatedAt = new Date();
  devStore.roadmaps.set(roadmapId, rm);
  return toJSON(rm);
}

export async function revokeRoadmapShareToken(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await Roadmap.findByIdAndUpdate(
      roadmapId,
      { $set: { shareEnabled: false } },
      { new: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }

  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) return null;
  rm.shareEnabled = false;
  rm.updatedAt = new Date();
  devStore.roadmaps.set(roadmapId, rm);
  return toJSON(rm);
}

export async function getPublicRoadmapByToken(shareToken: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.findOne({ shareToken, shareEnabled: true }).lean();
    if (!rm) return null;
    const items = await RoadmapItem.find({ roadmapId: rm._id }).sort({ start: 1 }).lean();
    const conns = await RoadmapConnection.find({ roadmapId: rm._id }).lean();
    return {
      roadmap: toJSON(rm),
      items: items.map(toJSON),
      connections: conns.map(toJSON),
    };
  }

  ensureCanvasStores();
  for (const rm of devStore.roadmaps.values()) {
    if (rm.shareToken === shareToken && rm.shareEnabled) {
      const items: any[] = [];
      for (const it of devStore.roadmapItems.values()) {
        if (it.roadmapId === rm.id) {
          items.push(it);
        }
      }
      const conns: any[] = [];
      for (const c of (devStore as any).roadmapConnections.values()) {
        if (c.roadmapId === rm.id) {
          conns.push(c);
        }
      }
      return {
        roadmap: toJSON(rm),
        items: items.map(toJSON),
        connections: conns.map(toJSON),
      };
    }
  }

  return null;
}

export async function importMilestonesToRoadmap(roadmapId: string, projectId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const milestones = await Milestone.find({
      projectId: new mongoose.Types.ObjectId(projectId),
    }).lean();

    const createdItems: any[] = [];
    for (const m of milestones) {
      const item = await RoadmapItem.create({
        roadmapId: new mongoose.Types.ObjectId(roadmapId),
        projectId: new mongoose.Types.ObjectId(projectId),
        milestoneId: m._id,
        type: 'milestone',
        title: m.title,
        description: m.description || '',
        laneId: 'core',
        start: m.dueDate ? new Date(m.dueDate) : new Date(),
        status: m.status === 'completed' ? 'done' : 'planned',
        progress: (typeof m.progress === 'object' && m.progress !== null ? (m.progress as any).percent : m.progress) ?? 0,
        icon: 'flag',
        color: '#6366f1',
      });
      createdItems.push(toJSON(item));
    }
    return createdItems;
  }

  const createdItems: any[] = [];
  for (const m of devStore.milestones.values()) {
    if (m.projectId === projectId) {
      const id = new mongoose.Types.ObjectId().toString();
      const item = {
        _id: id,
        id,
        roadmapId,
        projectId,
        milestoneId: m.id,
        type: 'milestone',
        title: m.title,
        description: m.description || '',
        laneId: 'core',
        start: m.dueDate ? new Date(m.dueDate) : new Date(),
        status: m.status === 'completed' ? 'done' : 'planned',
        progress: (typeof m.progress === 'object' && m.progress !== null ? (m.progress as any).percent : m.progress) ?? 0,
        icon: 'flag',
        color: '#6366f1',
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      devStore.roadmapItems.set(id, item);
      createdItems.push(toJSON(item));
    }
  }
  return createdItems;
}

// =============================================================
// Visual Workspace Engine — connections, canvas bulk save,
// duplicate, convert <-> tasks, templates, versions, export
// Spec §8, §11-12, §15-17, §56-60
// =============================================================

function ensureCanvasStores() {
  if (!(devStore as any).roadmapConnections) (devStore as any).roadmapConnections = new Map();
  if (!(devStore as any).roadmapSnapshots) (devStore as any).roadmapSnapshots = new Map();
}

// --- Connections (Spec §8) ---

export async function getRoadmapConnections(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const conns = await RoadmapConnection.find({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
    })
      .sort({ createdAt: 1 })
      .lean();
    const list = conns.map(toJSON);
    const byId = new Map<string, any>();
    for (const c of list) {
      const k = String(c.id || c._id || '');
      if (k) byId.set(k, c);
    }
    return Array.from(byId.values());
  }
  ensureCanvasStores();
  const byId = new Map<string, any>();
  const unkeyed: any[] = [];
  for (const c of (devStore as any).roadmapConnections.values()) {
    if (c.roadmapId === roadmapId) {
      const k = String(c.id || c._id || '');
      if (k) byId.set(k, c);
      else unkeyed.push(c);
    }
  }
  return [...Array.from(byId.values()), ...unkeyed].map(toJSON);
}

export async function createRoadmapConnection(roadmapId: string, input: CreateRoadmapConnectionInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const conn = await RoadmapConnection.create({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
      sourceObjectId: new mongoose.Types.ObjectId(input.sourceObjectId),
      targetObjectId: new mongoose.Types.ObjectId(input.targetObjectId),
      connectionType: (input as any).connectionType ?? 'straight',
      arrowStyle: (input as any).arrowStyle ?? 'end',
      label: (input as any).label || '',
      style: (input as any).style,
    });
    return toJSON(conn);
  }
  ensureCanvasStores();
  const id = new mongoose.Types.ObjectId().toString();
  const conn = {
    _id: id,
    id,
    roadmapId,
    sourceObjectId: input.sourceObjectId,
    targetObjectId: input.targetObjectId,
    connectionType: (input as any).connectionType ?? 'straight',
    arrowStyle: (input as any).arrowStyle ?? 'end',
    label: (input as any).label || '',
    style: (input as any).style,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  (devStore as any).roadmapConnections.set(id, conn);
  return toJSON(conn);
}

export async function updateRoadmapConnection(connId: string, input: UpdateRoadmapConnectionInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await RoadmapConnection.findByIdAndUpdate(
      connId,
      { $set: input },
      { new: true, runValidators: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }
  ensureCanvasStores();
  const conn = (devStore as any).roadmapConnections.get(connId);
  if (!conn) return null;
  const updated = { ...conn, ...(input as Record<string, any>), updatedAt: new Date() };
  (devStore as any).roadmapConnections.set(connId, updated);
  return toJSON(updated);
}

export async function deleteRoadmapConnection(connId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await RoadmapConnection.findByIdAndDelete(connId);
    return { success: true };
  }
  ensureCanvasStores();
  (devStore as any).roadmapConnections.delete(connId);
  return { success: true };
}

// --- Bulk canvas save / autosave (Spec §58) ---

export async function saveRoadmapCanvas(roadmapId: string, input: CanvasBulkSaveInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.findById(roadmapId).lean();
    if (!rm) throw new Error('Roadmap not found');

    if (input.viewport || input.settings) {
      const set: Record<string, any> = {};
      if (input.viewport) {
        for (const [k, v] of Object.entries(input.viewport)) {
          if (v !== undefined) set[`viewport.${k}`] = v;
        }
      }
      if (input.settings) {
        for (const [k, v] of Object.entries(input.settings)) {
          if (v !== undefined) set[`settings.${k}`] = v;
        }
      }
      if (Object.keys(set).length > 0) {
        await Roadmap.findByIdAndUpdate(roadmapId, { $set: set });
      }
    }

    const savedItems: any[] = [];
    for (const u of input.upsertItems ?? []) {
      const rawId = (u as any).id;
      const validId = isOid(rawId);
      // Never overwrite a stored title with an empty canvas string.
      const title = typeof (u as any).title === 'string' && (u as any).title.trim()
        ? (u as any).title
        : undefined;
      const start = parseDateOrUndefined((u as any).start);
      const endRaw = (u as any).end;
      const end = endRaw === null ? null : parseDateOrUndefined(endRaw);
      const base = stripUndefined({
        type: (u as any).type,
        title,
        description: (u as any).description,
        status: (u as any).status,
        laneId: (u as any).laneId,
        position: (u as any).position,
        width: (u as any).width,
        height: (u as any).height,
        rotation: (u as any).rotation,
        zIndex: (u as any).zIndex,
        shapeKind: (u as any).shapeKind,
        color: (u as any).color,
        progress: (u as any).progress,
        content: (u as any).content,
        style: (u as any).style,
        frameId: (u as any).frameId ?? undefined,
        groupId: (u as any).groupId ?? undefined,
        linkedTaskId: toOid((u as any).linkedTaskId),
        linkedMilestoneId: toOid((u as any).linkedMilestoneId),
        linkedCalendarEventId: toOid((u as any).linkedCalendarEventId),
        locked: (u as any).locked,
        hidden: (u as any).hidden,
        ...(start !== undefined ? { start } : {}),
        ...(end !== undefined ? { end } : {}),
      });
      if (validId) {
        const updated = await RoadmapItem.findByIdAndUpdate(
          rawId,
          { $set: base },
          { new: true, runValidators: true }
        ).lean();
        if (updated) {
          savedItems.push(toJSON(updated));
          continue;
        }
        // Client-generated ObjectId that doesn't exist yet — adopt it as _id
        // so connections referencing it stay valid across saves.
        const created = await RoadmapItem.create({
          _id: new mongoose.Types.ObjectId(rawId),
          roadmapId: new mongoose.Types.ObjectId(roadmapId),
          projectId: (rm as any).projectId,
          type: (u as any).type ?? 'shape',
          title: title ?? 'Untitled',
          description: (u as any).description ?? '',
          status: (u as any).status ?? 'planned',
          start: start ?? new Date(),
          ...(end ? { end } : {}),
          laneId: (u as any).laneId,
          position: (u as any).position,
          width: (u as any).width,
          height: (u as any).height,
          rotation: (u as any).rotation,
          zIndex: (u as any).zIndex,
          shapeKind: (u as any).shapeKind,
          color: (u as any).color,
          progress: (u as any).progress,
          content: (u as any).content,
          style: (u as any).style,
          frameId: (u as any).frameId ?? undefined,
          groupId: (u as any).groupId ?? undefined,
          linkedTaskId: toOid((u as any).linkedTaskId),
          linkedMilestoneId: toOid((u as any).linkedMilestoneId),
          locked: (u as any).locked,
          hidden: (u as any).hidden,
        });
        savedItems.push(toJSON(created));
      } else {
        const created = await RoadmapItem.create({
          roadmapId: new mongoose.Types.ObjectId(roadmapId),
          projectId: (rm as any).projectId,
          type: (u as any).type ?? 'shape',
          title: title ?? 'Untitled',
          description: (u as any).description ?? '',
          status: (u as any).status ?? 'planned',
          start: start ?? new Date(),
          ...(end ? { end } : {}),
          laneId: (u as any).laneId,
          position: (u as any).position,
          width: (u as any).width,
          height: (u as any).height,
          rotation: (u as any).rotation,
          zIndex: (u as any).zIndex,
          shapeKind: (u as any).shapeKind,
          color: (u as any).color,
          progress: (u as any).progress,
          content: (u as any).content,
          style: (u as any).style,
          frameId: (u as any).frameId ?? undefined,
          groupId: (u as any).groupId ?? undefined,
          linkedTaskId: toOid((u as any).linkedTaskId),
          linkedMilestoneId: toOid((u as any).linkedMilestoneId),
          locked: (u as any).locked,
          hidden: (u as any).hidden,
        });
        savedItems.push(toJSON(created));
      }
    }
    for (const delId of input.deleteItemIds ?? []) {
      if (!isOid(delId)) continue;
      await RoadmapItem.findByIdAndDelete(delId);
      await RoadmapConnection.deleteMany({
        roadmapId: new mongoose.Types.ObjectId(roadmapId),
        $or: [
          { sourceObjectId: new mongoose.Types.ObjectId(delId) },
          { targetObjectId: new mongoose.Types.ObjectId(delId) },
        ],
      });
    }

    const savedConns: any[] = [];
    for (const c of input.upsertConnections ?? []) {
      const sourceOid = toOid((c as any).sourceObjectId);
      const targetOid = toOid((c as any).targetObjectId);
      // Legacy UUID references can't resolve to documents — skip, don't 400.
      if (!sourceOid || !targetOid) continue;
      const rawConnId = (c as any).id;
      const validConnId = isOid(rawConnId);
      const connBase = stripUndefined({
        sourceObjectId: sourceOid,
        targetObjectId: targetOid,
        sourceAnchor: (c as any).sourceAnchor,
        targetAnchor: (c as any).targetAnchor,
        connectionType: (c as any).connectionType ?? 'straight',
        arrowStyle: (c as any).arrowStyle ?? 'end',
        startArrow: (c as any).startArrow,
        endArrow: (c as any).endArrow,
        semanticType: (c as any).semanticType,
        label: (c as any).label || '',
        style: (c as any).style,
      });
      if (validConnId) {
        const updated = await RoadmapConnection.findByIdAndUpdate(
          rawConnId,
          { $set: connBase },
          { new: true }
        ).lean();
        if (updated) {
          savedConns.push(toJSON(updated));
          continue;
        }
        const created = await RoadmapConnection.create({
          _id: new mongoose.Types.ObjectId(rawConnId),
          roadmapId: new mongoose.Types.ObjectId(roadmapId),
          ...connBase,
        });
        savedConns.push(toJSON(created));
      } else {
        const created = await RoadmapConnection.create({
          roadmapId: new mongoose.Types.ObjectId(roadmapId),
          sourceObjectId: sourceOid,
          targetObjectId: targetOid,
          sourceAnchor: (c as any).sourceAnchor,
          targetAnchor: (c as any).targetAnchor,
          connectionType: (c as any).connectionType ?? 'straight',
          arrowStyle: (c as any).arrowStyle ?? 'end',
          startArrow: (c as any).startArrow,
          endArrow: (c as any).endArrow,
          semanticType: (c as any).semanticType,
          label: (c as any).label || '',
          style: (c as any).style,
        });
        savedConns.push(toJSON(created));
      }
    }
    for (const delId of input.deleteConnectionIds ?? []) {
      if (!isOid(delId)) continue;
      await RoadmapConnection.findByIdAndDelete(delId);
    }

    await Roadmap.findByIdAndUpdate(roadmapId, { $inc: { version: 1 } });
    const roadmap = await Roadmap.findById(roadmapId).lean();
    return { roadmap: roadmap ? toJSON(roadmap) : null, items: savedItems, connections: savedConns };
  }

  // In-memory fallback
  ensureCanvasStores();
  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) throw new Error('Roadmap not found');
  if (input.viewport) rm.viewport = { ...(rm.viewport ?? { x: 0, y: 0, zoom: 1 }), ...input.viewport };
  if (input.settings) rm.settings = { ...(rm.settings ?? {}), ...input.settings };

  const savedItems: any[] = [];
  for (const u of input.upsertItems ?? []) {
    const rawId = (u as any).id;
    if (rawId && devStore.roadmapItems.has(rawId)) {
      const existing = devStore.roadmapItems.get(rawId);
      const merged = { ...existing, ...(u as Record<string, any>), id: rawId, _id: rawId, updatedAt: new Date() };
      devStore.roadmapItems.set(rawId, merged);
      savedItems.push(toJSON(merged));
    } else {
      const id = rawId || new mongoose.Types.ObjectId().toString();
      const created = {
        roadmapId,
        projectId: rm.projectId,
        type: (u as any).type ?? 'shape',
        title: (u as any).title ?? 'Untitled',
        status: (u as any).status ?? 'planned',
        start: (u as any).start ? new Date((u as any).start) : new Date(),
        ...(u as Record<string, any>),
        _id: id,
        id,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      devStore.roadmapItems.set(id, created);
      savedItems.push(toJSON(created));
    }
  }
  for (const delId of input.deleteItemIds ?? []) {
    devStore.roadmapItems.delete(delId);
    for (const [cid, c] of (devStore as any).roadmapConnections.entries()) {
      if (c.roadmapId === roadmapId && (c.sourceObjectId === delId || c.targetObjectId === delId)) {
        (devStore as any).roadmapConnections.delete(cid);
      }
    }
  }
  const savedConns: any[] = [];
  for (const c of input.upsertConnections ?? []) {
    const rawId = (c as any).id;
    if (rawId && (devStore as any).roadmapConnections.has(rawId)) {
      const merged = { ...(devStore as any).roadmapConnections.get(rawId), ...(c as Record<string, any>), id: rawId, _id: rawId, updatedAt: new Date() };
      (devStore as any).roadmapConnections.set(rawId, merged);
      savedConns.push(toJSON(merged));
    } else {
      const id = rawId || new mongoose.Types.ObjectId().toString();
      const created = { roadmapId, ...(c as Record<string, any>), _id: id, id, createdAt: new Date(), updatedAt: new Date() };
      (devStore as any).roadmapConnections.set(id, created);
      savedConns.push(toJSON(created));
    }
  }
  for (const delId of input.deleteConnectionIds ?? []) {
    (devStore as any).roadmapConnections.delete(delId);
  }
  rm.version = (rm.version ?? 1) + 1;
  rm.updatedAt = new Date();
  devStore.roadmaps.set(roadmapId, rm);
  return { roadmap: toJSON(rm), items: savedItems, connections: savedConns };
}

// --- Duplicate (Spec §63) ---

export async function duplicateRoadmapItem(itemId: string, offset = 40) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const src = await RoadmapItem.findById(itemId).lean();
    if (!src) throw new Error('Item not found');
    const copy = await RoadmapItem.create({
      ...(src as Record<string, any>),
      _id: undefined,
      title: `${(src as any).title} (copy)`,
      position: (src as any).position
        ? { x: (src as any).position.x + offset, y: (src as any).position.y + offset }
        : undefined,
      linkedTaskId: undefined,
      createdAt: undefined,
      updatedAt: undefined,
    });
    return toJSON(copy);
  }
  const src = devStore.roadmapItems.get(itemId);
  if (!src) throw new Error('Item not found');
  const id = new mongoose.Types.ObjectId().toString();
  const copy = {
    ...src,
    _id: id,
    id,
    title: `${src.title} (copy)`,
    position: src.position ? { x: src.position.x + offset, y: src.position.y + offset } : src.position,
    linkedTaskId: undefined,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.roadmapItems.set(id, copy);
  return toJSON(copy);
}

export async function duplicateRoadmap(roadmapId: string, name?: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const src = await Roadmap.findById(roadmapId).lean();
    if (!src) throw new Error('Roadmap not found');
    const copy = await Roadmap.create({
      projectId: (src as any).projectId,
      workspaceId: (src as any).workspaceId,
      ownerId: (src as any).ownerId,
      name: name || `${(src as any).name} (copy)`,
      description: (src as any).description || '',
      viewDefaults: (src as any).viewDefaults,
      viewport: (src as any).viewport,
      settings: (src as any).settings,
      lanes: (src as any).lanes,
      theme: (src as any).theme,
      shareEnabled: false,
    });
    const items = await RoadmapItem.find({ roadmapId: new mongoose.Types.ObjectId(roadmapId) }).lean();
    const idMap = new Map<string, string>();
    for (const it of items) {
      const nid = new mongoose.Types.ObjectId();
      idMap.set((it as any)._id.toString(), nid.toString());
      await RoadmapItem.create({
        ...(it as Record<string, any>),
        _id: nid,
        roadmapId: (copy as any)._id,
        linkedTaskId: undefined,
        createdAt: undefined,
        updatedAt: undefined,
      });
    }
    const conns = await RoadmapConnection.find({ roadmapId: new mongoose.Types.ObjectId(roadmapId) }).lean();
    for (const c of conns) {
      const s = idMap.get((c as any).sourceObjectId.toString());
      const t = idMap.get((c as any).targetObjectId.toString());
      if (!s || !t) continue;
      await RoadmapConnection.create({
        roadmapId: (copy as any)._id,
        sourceObjectId: new mongoose.Types.ObjectId(s),
        targetObjectId: new mongoose.Types.ObjectId(t),
        connectionType: (c as any).connectionType,
        arrowStyle: (c as any).arrowStyle,
        label: (c as any).label,
        style: (c as any).style,
      });
    }
    return toJSON(copy);
  }
  ensureCanvasStores();
  const src = devStore.roadmaps.get(roadmapId);
  if (!src) throw new Error('Roadmap not found');
  const id = new mongoose.Types.ObjectId().toString();
  const copy = { ...src, _id: id, id, name: name || `${src.name} (copy)`, shareEnabled: false, shareToken: undefined, version: 1, createdAt: new Date(), updatedAt: new Date() };
  devStore.roadmaps.set(id, copy);
  const idMap = new Map<string, string>();
  for (const it of devStore.roadmapItems.values()) {
    if (it.roadmapId === roadmapId) {
      const nid = new mongoose.Types.ObjectId().toString();
      idMap.set(it.id || it._id, nid);
      devStore.roadmapItems.set(nid, { ...it, _id: nid, id: nid, roadmapId: id, linkedTaskId: undefined, createdAt: new Date(), updatedAt: new Date() });
    }
  }
  for (const c of (devStore as any).roadmapConnections.values()) {
    if (c.roadmapId === roadmapId) {
      const s = idMap.get(c.sourceObjectId);
      const t = idMap.get(c.targetObjectId);
      if (!s || !t) continue;
      const nid = new mongoose.Types.ObjectId().toString();
      (devStore as any).roadmapConnections.set(nid, { ...c, _id: nid, id: nid, roadmapId: id, sourceObjectId: s, targetObjectId: t });
    }
  }
  return toJSON(copy);
}

// --- Convert roadmap object <-> task (Spec §11-12) ---

export async function convertRoadmapItemToTask(itemId: string, projectId: string, reporterId: string, titleOverride?: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const item = await RoadmapItem.findById(itemId).lean();
    if (!item) throw new Error('Roadmap item not found');
    const project = await Project.findById(projectId).lean();
    if (!project) throw new Error('Project not found');
    const seq = ((project as any).taskSeq ?? 0) + 1;
    await Project.findByIdAndUpdate(projectId, { $set: { taskSeq: seq } });
    const key = `${(project as any).key || 'KLY'}-${seq}`;
    const task = await Task.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      workspaceId: (project as any).workspaceId,
      number: seq,
      key,
      title: titleOverride || (item as any).title,
      description: (item as any).description || '',
      status: 'todo',
      priority: 'medium',
      reporterId: new mongoose.Types.ObjectId(reporterId),
      roadmapItemId: (item as any)._id,
      dueDate: (item as any).end ? new Date((item as any).end) : (item as any).start ? new Date((item as any).start) : undefined,
    });
    await RoadmapItem.findByIdAndUpdate(itemId, {
      $set: { type: 'task', linkedTaskId: (task as any)._id },
    });
    return toJSON(task);
  }
  const item = devStore.roadmapItems.get(itemId);
  if (!item) throw new Error('Roadmap item not found');
  const project = devStore.projects.get(projectId);
  const seq = ((project as any)?.taskSeq ?? devStore.tasks.size) + 1;
  if (project) {
    project.taskSeq = seq;
    devStore.projects.set(projectId, project);
  }
  const id = new mongoose.Types.ObjectId().toString();
  const task = {
    _id: id,
    id,
    projectId,
    workspaceId: project?.workspaceId ?? project?.workspaceId,
    number: seq,
    key: `${project?.key || 'KLY'}-${seq}`,
    title: titleOverride || item.title,
    description: item.description || '',
    status: 'todo',
    priority: 'medium',
    assigneeIds: [],
    reporterId,
    roadmapItemId: itemId,
    dueDate: item.end ? new Date(item.end) : item.start ? new Date(item.start) : undefined,
    checklist: [],
    spentSeconds: 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.tasks.set(id, task);
  devStore.roadmapItems.set(itemId, { ...item, type: 'task', linkedTaskId: id, updatedAt: new Date() });
  return toJSON(task);
}

export async function createRoadmapItemFromTask(roadmapId: string, taskId: string, opts?: { position?: { x: number; y: number }; laneId?: string; frameId?: string }) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findById(taskId).lean();
    if (!task) throw new Error('Task not found');
    const rm = await Roadmap.findById(roadmapId).lean();
    if (!rm) throw new Error('Roadmap not found');
    const item = await RoadmapItem.create({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
      projectId: (task as any).projectId,
      type: 'task',
      title: `${(task as any).key} — ${(task as any).title}`,
      description: (task as any).description || '',
      laneId: opts?.laneId || 'core',
      start: (task as any).dueDate ? new Date((task as any).dueDate) : new Date(),
      end: (task as any).dueDate ? new Date((task as any).dueDate) : undefined,
      status: (task as any).status === 'done' ? 'done' : (task as any).status === 'in_progress' ? 'in_progress' : 'planned',
      icon: 'check-square',
      color: '#2563EB',
      position: opts?.position,
      frameId: opts?.frameId,
      linkedTaskId: (task as any)._id,
      progress: (task as any).status === 'done' ? 100 : 0,
    });
    return toJSON(item);
  }
  const task = devStore.tasks.get(taskId);
  if (!task) throw new Error('Task not found');
  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) throw new Error('Roadmap not found');
  const id = new mongoose.Types.ObjectId().toString();
  const item = {
    _id: id,
    id,
    roadmapId,
    projectId: task.projectId,
    type: 'task',
    title: `${task.key} — ${task.title}`,
    description: task.description || '',
    laneId: opts?.laneId || 'core',
    start: task.dueDate ? new Date(task.dueDate) : new Date(),
    end: task.dueDate ? new Date(task.dueDate) : undefined,
    status: task.status === 'done' ? 'done' : task.status === 'in_progress' ? 'in_progress' : 'planned',
    icon: 'check-square',
    color: '#2563EB',
    position: opts?.position,
    frameId: opts?.frameId,
    linkedTaskId: taskId,
    progress: task.status === 'done' ? 100 : 0,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.roadmapItems.set(id, item);
  return toJSON(item);
}

// --- Templates (Spec §15) ---

const TEMPLATE_DEFS: Record<string, Array<{ title: string; type: string; laneId: string; dayOffset: number; durationDays: number; color: string; x: number; y: number }>> = {
  'product-launch': [
    { title: 'Research', type: 'phase', laneId: 'research', dayOffset: 0, durationDays: 14, color: '#8b5cf6', x: 80, y: 80 },
    { title: 'Design', type: 'phase', laneId: 'frontend', dayOffset: 14, durationDays: 21, color: '#3b82f6', x: 80, y: 240 },
    { title: 'Frontend', type: 'feature', laneId: 'frontend', dayOffset: 35, durationDays: 21, color: '#3b82f6', x: 360, y: 240 },
    { title: 'Backend', type: 'feature', laneId: 'backend', dayOffset: 35, durationDays: 21, color: '#10b981', x: 360, y: 400 },
    { title: 'Testing', type: 'checkpoint', laneId: 'core', dayOffset: 56, durationDays: 14, color: '#f59e0b', x: 640, y: 240 },
    { title: 'Launch', type: 'release', laneId: 'core', dayOffset: 70, durationDays: 7, color: '#2563EB', x: 920, y: 240 },
  ],
  'software-development': [
    { title: 'Planning', type: 'phase', laneId: 'core', dayOffset: 0, durationDays: 7, color: '#6366f1', x: 80, y: 120 },
    { title: 'Frontend', type: 'epic', laneId: 'frontend', dayOffset: 7, durationDays: 28, color: '#3b82f6', x: 360, y: 120 },
    { title: 'Backend', type: 'epic', laneId: 'backend', dayOffset: 7, durationDays: 28, color: '#10b981', x: 360, y: 300 },
    { title: 'QA', type: 'checkpoint', laneId: 'core', dayOffset: 35, durationDays: 14, color: '#f59e0b', x: 640, y: 200 },
    { title: 'Deploy', type: 'release', laneId: 'core', dayOffset: 49, durationDays: 7, color: '#2563EB', x: 920, y: 200 },
  ],
  'startup': [
    { title: 'Idea', type: 'goal', laneId: 'core', dayOffset: 0, durationDays: 7, color: '#8b5cf6', x: 80, y: 160 },
    { title: 'MVP', type: 'milestone', laneId: 'core', dayOffset: 7, durationDays: 30, color: '#2563EB', x: 360, y: 160 },
    { title: 'Feedback', type: 'checkpoint', laneId: 'research', dayOffset: 37, durationDays: 14, color: '#f59e0b', x: 640, y: 160 },
    { title: 'Iterate', type: 'feature', laneId: 'core', dayOffset: 51, durationDays: 21, color: '#10b981', x: 920, y: 160 },
  ],
  'study-plan': [
    { title: 'Syllabus', type: 'phase', laneId: 'core', dayOffset: 0, durationDays: 3, color: '#6366f1', x: 80, y: 120 },
    { title: 'Learn', type: 'epic', laneId: 'core', dayOffset: 3, durationDays: 21, color: '#3b82f6', x: 360, y: 120 },
    { title: 'Practice', type: 'feature', laneId: 'core', dayOffset: 24, durationDays: 14, color: '#10b981', x: 640, y: 120 },
    { title: 'Exam', type: 'milestone', laneId: 'core', dayOffset: 38, durationDays: 2, color: '#ef4444', x: 920, y: 120 },
  ],
  'career-roadmap': [
    { title: 'Skills', type: 'goal', laneId: 'core', dayOffset: 0, durationDays: 30, color: '#8b5cf6', x: 80, y: 120 },
    { title: 'Projects', type: 'project', laneId: 'core', dayOffset: 30, durationDays: 30, color: '#3b82f6', x: 360, y: 120 },
    { title: 'Portfolio', type: 'feature', laneId: 'frontend', dayOffset: 60, durationDays: 14, color: '#10b981', x: 640, y: 120 },
    { title: 'Interviews', type: 'milestone', laneId: 'core', dayOffset: 74, durationDays: 14, color: '#2563EB', x: 920, y: 120 },
  ],
  'marketing-campaign': [
    { title: 'Audience', type: 'phase', laneId: 'research', dayOffset: 0, durationDays: 7, color: '#8b5cf6', x: 80, y: 120 },
    { title: 'Content', type: 'feature', laneId: 'frontend', dayOffset: 7, durationDays: 14, color: '#3b82f6', x: 360, y: 120 },
    { title: 'Launch', type: 'release', laneId: 'core', dayOffset: 21, durationDays: 7, color: '#2563EB', x: 640, y: 120 },
    { title: 'Measure', type: 'checkpoint', laneId: 'core', dayOffset: 28, durationDays: 14, color: '#f59e0b', x: 920, y: 120 },
  ],
  'project-timeline': [
    { title: 'Kickoff', type: 'milestone', laneId: 'core', dayOffset: 0, durationDays: 2, color: '#6366f1', x: 80, y: 160 },
    { title: 'Milestone 1', type: 'milestone', laneId: 'core', dayOffset: 14, durationDays: 14, color: '#3b82f6', x: 360, y: 160 },
    { title: 'Delivery', type: 'release', laneId: 'core', dayOffset: 42, durationDays: 7, color: '#2563EB', x: 640, y: 160 },
    { title: 'Retro', type: 'checkpoint', laneId: 'core', dayOffset: 49, durationDays: 3, color: '#10b981', x: 920, y: 160 },
  ],
  'quarterly-planning': [
    { title: 'Q Goals', type: 'goal', laneId: 'core', dayOffset: 0, durationDays: 7, color: '#6366f1', x: 80, y: 80 },
    { title: 'Month 1', type: 'phase', laneId: 'core', dayOffset: 7, durationDays: 30, color: '#3b82f6', x: 360, y: 80 },
    { title: 'Month 2', type: 'phase', laneId: 'core', dayOffset: 37, durationDays: 30, color: '#10b981', x: 640, y: 80 },
    { title: 'Review', type: 'checkpoint', laneId: 'core', dayOffset: 67, durationDays: 7, color: '#f59e0b', x: 920, y: 80 },
  ],
};

export function listRoadmapTemplates() {
  return [
    { key: 'product-launch', name: 'Product Launch', description: 'Research → Design → Build → Test → Launch' },
    { key: 'software-development', name: 'Software Development', description: 'Plan → Frontend + Backend → QA → Deploy' },
    { key: 'startup', name: 'Startup', description: 'Idea → MVP → Feedback → Iterate → Scale' },
    { key: 'study-plan', name: 'Study Plan', description: 'Syllabus → Learn → Practice → Revise → Exam' },
    { key: 'career-roadmap', name: 'Career Roadmap', description: 'Skills → Projects → Portfolio → Interviews' },
    { key: 'marketing-campaign', name: 'Marketing Campaign', description: 'Audience → Content → Launch → Measure' },
    { key: 'project-timeline', name: 'Project Timeline', description: 'Kickoff → Milestones → Delivery → Retro' },
    { key: 'quarterly-planning', name: 'Quarterly Planning', description: 'Goals → Monthly milestones → Review' },
  ];
}

export async function createRoadmapFromTemplate(projectId: string, templateKey: string, name?: string, opts?: { ownerId?: string }) {
  const def = TEMPLATE_DEFS[templateKey];
  if (!def) throw new Error(`Unknown template: ${templateKey}`);
  const meta = listRoadmapTemplates().find((t) => t.key === templateKey);
  const roadmap = await createRoadmap(projectId, {
    name: name || meta?.name || 'New Roadmap',
    description: meta?.description || '',
  } as CreateRoadmapInput, opts);
  const rmId = (roadmap as any).id;
  const createdIds: string[] = [];
  const now = Date.now();
  for (const d of def) {
    const item = await createRoadmapItem(rmId, projectId, {
      type: d.type as any,
      title: d.title,
      description: '',
      laneId: d.laneId,
      start: new Date(now + d.dayOffset * 86400000).toISOString() as any,
      end: new Date(now + (d.dayOffset + d.durationDays) * 86400000).toISOString() as any,
      status: 'planned',
      icon: 'sparkles',
      color: d.color,
      dependsOn: [],
      progress: 0,
      position: { x: d.x, y: d.y },
      width: 220,
      height: 110,
    } as CreateRoadmapItemInput);
    createdIds.push((item as any).id);
  }
  // Chain connections: item[i] -> item[i+1] (Spec §8 labels)
  for (let i = 0; i + 1 < createdIds.length; i++) {
    try {
      await createRoadmapConnection(rmId, {
        sourceObjectId: createdIds[i],
        targetObjectId: createdIds[i + 1],
        connectionType: 'straight',
        arrowStyle: 'end',
        label: 'Leads to',
      } as CreateRoadmapConnectionInput);
    } catch {
      // non-fatal
    }
  }
  return getRoadmapById(rmId);
}

// --- Versions (Spec §16) ---

export async function listRoadmapVersions(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const snaps = await RoadmapSnapshot.find({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
    })
      .sort({ version: -1 })
      .limit(50)
      .lean();
    return snaps.map(toJSON);
  }
  ensureCanvasStores();
  const list: any[] = [];
  for (const s of (devStore as any).roadmapSnapshots.values()) {
    if (s.roadmapId === roadmapId) list.push(s);
  }
  return list.sort((a, b) => b.version - a.version).slice(0, 50).map(toJSON);
}

export async function createRoadmapVersion(roadmapId: string, userId: string, note = '') {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.findById(roadmapId).lean();
    if (!rm) throw new Error('Roadmap not found');
    const items = await RoadmapItem.find({ roadmapId: new mongoose.Types.ObjectId(roadmapId) }).lean();
    const conns = await RoadmapConnection.find({ roadmapId: new mongoose.Types.ObjectId(roadmapId) }).lean();
    const version = ((rm as any).version ?? 1);
    const snap = await RoadmapSnapshot.create({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
      version,
      note,
      data: { roadmap: toJSON(rm), items: items.map(toJSON), connections: conns.map(toJSON) },
      createdBy: new mongoose.Types.ObjectId(userId),
    });
    return toJSON(snap);
  }
  ensureCanvasStores();
  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) throw new Error('Roadmap not found');
  const items: any[] = [];
  for (const it of devStore.roadmapItems.values()) {
    if (it.roadmapId === roadmapId) items.push(it);
  }
  const conns: any[] = [];
  for (const c of (devStore as any).roadmapConnections.values()) {
    if (c.roadmapId === roadmapId) conns.push(c);
  }
  const id = new mongoose.Types.ObjectId().toString();
  const snap = {
    _id: id,
    id,
    roadmapId,
    version: rm.version ?? 1,
    note,
    data: { roadmap: toJSON(rm), items: items.map(toJSON), connections: conns.map(toJSON) },
    createdBy: userId,
    createdAt: new Date(),
  };
  (devStore as any).roadmapSnapshots.set(id, snap);
  return toJSON(snap);
}

export async function restoreRoadmapVersion(roadmapId: string, version: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const snap = await RoadmapSnapshot.findOne({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
      version,
    }).lean();
    if (!snap) throw new Error('Version not found');
    const data = (snap as any).data ?? {};
    await RoadmapItem.deleteMany({ roadmapId: new mongoose.Types.ObjectId(roadmapId) });
    await RoadmapConnection.deleteMany({ roadmapId: new mongoose.Types.ObjectId(roadmapId) });
    for (const it of data.items ?? []) {
      const { id, _id, ...rest } = it;
      await RoadmapItem.create({ ...rest, roadmapId: new mongoose.Types.ObjectId(roadmapId) });
    }
    for (const c of data.connections ?? []) {
      const { id, _id, ...rest } = c;
      // Remap is best-effort: match by title order is skipped; store raw ids
      try {
        await RoadmapConnection.create({ ...rest, roadmapId: new mongoose.Types.ObjectId(roadmapId) });
      } catch {
        // skip invalid refs after restore
      }
    }
    const updated = await Roadmap.findByIdAndUpdate(
      roadmapId,
      { $inc: { version: 1 } },
      { new: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }
  ensureCanvasStores();
  let snap: any = null;
  for (const s of (devStore as any).roadmapSnapshots.values()) {
    if (s.roadmapId === roadmapId && s.version === version) {
      snap = s;
      break;
    }
  }
  if (!snap) throw new Error('Version not found');
  for (const [id, it] of devStore.roadmapItems.entries()) {
    if (it.roadmapId === roadmapId) devStore.roadmapItems.delete(id);
  }
  for (const [id, c] of (devStore as any).roadmapConnections.entries()) {
    if (c.roadmapId === roadmapId) (devStore as any).roadmapConnections.delete(id);
  }
  for (const it of snap.data?.items ?? []) {
    const nid = new mongoose.Types.ObjectId().toString();
    devStore.roadmapItems.set(nid, { ...it, _id: nid, id: nid, roadmapId });
  }
  const rm = devStore.roadmaps.get(roadmapId);
  if (rm) {
    rm.version = (rm.version ?? 1) + 1;
    rm.updatedAt = new Date();
    devStore.roadmaps.set(roadmapId, rm);
    return toJSON(rm);
  }
  return null;
}

// --- Export data builder (Spec §17, §60) ---
// Returns object-based data; format-specific rendering (SVG/PNG/PDF)
// happens client-side or in a dedicated export worker so the same
// canvas objects render to every format.

export async function buildRoadmapExport(roadmapId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.findById(roadmapId).lean();
    if (!rm) throw new Error('Roadmap not found');
    const items = await RoadmapItem.find({ roadmapId: new mongoose.Types.ObjectId(roadmapId) })
      .sort({ createdAt: 1 })
      .lean();
    const conns = await RoadmapConnection.find({ roadmapId: new mongoose.Types.ObjectId(roadmapId) }).lean();
    return {
      roadmap: toJSON(rm),
      items: items.map(toJSON),
      connections: conns.map(toJSON),
      exportedAt: new Date().toISOString(),
    };
  }
  ensureCanvasStores();
  const rm = devStore.roadmaps.get(roadmapId);
  if (!rm) throw new Error('Roadmap not found');
  const items: any[] = [];
  for (const it of devStore.roadmapItems.values()) {
    if (it.roadmapId === roadmapId) items.push(it);
  }
  const conns: any[] = [];
  for (const c of (devStore as any).roadmapConnections.values()) {
    if (c.roadmapId === roadmapId) conns.push(c);
  }
  return {
    roadmap: toJSON(rm),
    items: items.map(toJSON),
    connections: conns.map(toJSON),
    exportedAt: new Date().toISOString(),
  };
}

export interface ServerRoadmapExportOptions {
  background?: boolean | string;
  includeBackground?: boolean;
  includeTaskInfo?: boolean;
  includeDates?: boolean;
  includeBranding?: boolean;
  area?: 'entire' | 'selected' | 'viewport' | 'frame';
  selectedIds?: string[];
  viewport?: { x: number; y: number; zoom?: number; width?: number; height?: number };
}

export interface RoadmapExportJob {
  id: string;
  roadmapId: string;
  userId?: string;
  format: 'png' | 'jpeg' | 'jpg' | 'svg' | 'pdf' | 'json';
  quality: 'standard' | 'high' | 'print';
  options: ServerRoadmapExportOptions;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  progress: number;
  downloadUrl?: string;
  resultData?: string;
  mimeType?: string;
  fileName?: string;
  error?: string;
  createdAt: string;
  completedAt?: string;
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/[\s_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'roadmap'
  );
}

export function renderRoadmapExportSVG(
  payload: { roadmap: any; items: any[]; connections: any[]; exportedAt?: string },
  options?: ServerRoadmapExportOptions
) {
  let items = payload.items ?? [];
  let conns = payload.connections ?? [];
  const esc = (s: string) =>
    String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  // Area: selected filter
  if (options?.area === 'selected' && options.selectedIds && options.selectedIds.length > 0) {
    const selSet = new Set(options.selectedIds.map(String));
    const selItems = items.filter((it: any) => selSet.has(String(it.id || it._id)));
    if (selItems.length > 0) {
      items = selItems;
      conns = conns.filter(
        (c: any) => selSet.has(String(c.sourceObjectId)) && selSet.has(String(c.targetObjectId))
      );
    }
  }

  const includeBranding = options?.includeBranding !== false;
  const includeBackground = options?.includeBackground !== false;
  const includeTaskInfo = options?.includeTaskInfo !== false;
  const includeDates = options?.includeDates !== false;
  const bg = includeBackground
    ? (typeof options?.background === 'string' ? options.background : '#F8FAFC')
    : 'none';

  const has2D = items.some((it: any) => it.position && typeof it.position.x === 'number');

  if (!has2D) {
    const W = 1200;
    const rowH = 64;
    const H = Math.max(320, 140 + items.length * rowH);
    const bars = items
      .map((it: any, i: number) => {
        const y = 90 + i * rowH;
        const color = esc(it.color || '#2563EB');
        const title = esc(it.title || 'Untitled');
        const meta = esc(`${it.type || ''} · ${it.status || ''} · ${it.progress ?? 0}%`);
        return `<g><rect x="60" y="${y}" width="1080" height="44" rx="10" fill="${color}" opacity="0.92"/><text x="80" y="${y + 20}" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="700" fill="#fff">${title}</text><text x="80" y="${y + 35}" font-family="Inter,Arial,sans-serif" font-size="10" fill="#ffffff" opacity="0.85">${meta}</text></g>`;
      })
      .join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${includeBackground ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : ''}${includeBranding ? `<text x="60" y="44" font-family="Inter,Arial,sans-serif" font-size="20" font-weight="800" fill="#0f172a">${esc(payload.roadmap?.name || 'Roadmap')}</text><text x="60" y="66" font-family="Inter,Arial,sans-serif" font-size="11" fill="#64748b">${includeDates ? `Exported ${esc(payload.exportedAt || '')} · ` : ''}${items.length} objects · ${conns.length} connections · Powered by Klyro</text>` : ''}${bars}</svg>`;
  }

  // 2D Spatial Canvas Layout
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const itemMap = new Map<string, any>();
  for (const it of items) {
    const id = String(it.id || it._id);
    itemMap.set(id, it);
    const x = it.position?.x ?? 80;
    const y = it.position?.y ?? 80;
    const w = it.width ?? 240;
    const h = it.height ?? 110;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
  }

  const pad = 100;
  const topPad = includeBranding ? 120 : 80;
  minX = Number.isFinite(minX) ? minX - pad : 0;
  minY = Number.isFinite(minY) ? minY - topPad : 0;
  maxX = Number.isFinite(maxX) ? maxX + pad : 1200;
  maxY = Number.isFinite(maxY) ? maxY + pad : 800;

  // Viewport override
  if (options?.area === 'viewport' && options.viewport) {
    const vp = options.viewport;
    const zoom = Math.max(0.1, vp.zoom || 1);
    const vpW = (vp.width || 1200) / zoom;
    const vpH = (vp.height || 800) / zoom;
    minX = -vp.x / zoom;
    minY = -vp.y / zoom;
    maxX = minX + vpW;
    maxY = minY + vpH;
  }

  const W = Math.max(900, maxX - minX);
  const H = Math.max(600, maxY - minY);

  function getAnchor(it: any, anchor?: string) {
    const x = it.position?.x ?? 0;
    const y = it.position?.y ?? 0;
    const w = it.width ?? 240;
    const h = it.height ?? 110;
    if (anchor === 'top') return { x: x + w / 2, y };
    if (anchor === 'bottom') return { x: x + w / 2, y: y + h };
    if (anchor === 'left') return { x, y: y + h / 2 };
    return { x: x + w, y: y + h / 2 };
  }

  // Render connections
  const renderedConns = conns
    .map((c: any) => {
      const src = itemMap.get(String(c.sourceObjectId));
      const tgt = itemMap.get(String(c.targetObjectId));
      if (!src || !tgt) return '';
      const p1 = getAnchor(src, c.sourceAnchor);
      const p2 = getAnchor(tgt, c.targetAnchor);
      const isBlocks = c.semanticType === 'blocks';
      const stroke = isBlocks ? '#EF4444' : '#94A3B8';
      const strokeDash = isBlocks ? 'stroke-dasharray="6,4"' : '';
      const midX = (p1.x + p2.x) / 2;
      const d = `M ${p1.x} ${p1.y} C ${midX} ${p1.y}, ${midX} ${p2.y}, ${p2.x} ${p2.y}`;
      const marker = isBlocks ? 'url(#arrow-blocks)' : 'url(#arrow-default)';
      const label = c.label || (isBlocks ? 'Blocks' : '');
      const labelEl = label
        ? `<rect x="${midX - 24}" y="${(p1.y + p2.y) / 2 - 9}" width="48" height="18" rx="4" fill="${isBlocks ? '#FEE2E2' : '#F1F5F9'}" stroke="${stroke}" stroke-width="1"/><text x="${midX}" y="${(p1.y + p2.y) / 2 + 4}" font-family="Inter,Arial,sans-serif" font-size="9" font-weight="700" fill="${isBlocks ? '#B91C1C' : '#475569'}" text-anchor="middle">${esc(label)}</text>`
        : '';
      return `<g><path d="${d}" fill="none" stroke="${stroke}" stroke-width="2" ${strokeDash} marker-end="${marker}"/>${labelEl}</g>`;
    })
    .join('');

  // Render canvas items
  const renderedItems = items
    .map((it: any) => {
      const x = it.position?.x ?? 0;
      const y = it.position?.y ?? 0;
      const w = it.width ?? 240;
      const h = it.height ?? 110;
      const title = esc(it.title || 'Untitled');
      const isMilestone = it.type === 'milestone';
      const fill = esc(it.color || it.style?.fill || (isMilestone ? '#1E293B' : '#FFFFFF'));
      const stroke = esc(it.style?.stroke || '#E2E8F0');
      const radius = it.style?.borderRadius ?? (isMilestone ? 8 : 12);
      const live = it.content || it.liveData || {};
      const status = String(live.status || it.status || 'planned');
      const taskKey = esc(live.key || '');
      const isBlocked = Boolean(live.isBlocked);
      const commentsCount = typeof live.commentsCount === 'number' ? live.commentsCount : 0;

      if (isMilestone) {
        const dateStr = includeDates && (it.startDate || live.date) ? new Date(it.startDate || live.date).toLocaleDateString() : '';
        return `<g transform="translate(${x}, ${y})"><rect width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="#334155" stroke-width="1.5"/><text x="18" y="${h / 2 + 5}" font-family="Inter,Arial,sans-serif" font-size="14" fill="#F59E0B">◆</text><text x="36" y="${h / 2 + (dateStr ? 0 : 5)}" font-family="Inter,Arial,sans-serif" font-size="12" font-weight="700" fill="#FFFFFF">${title}</text>${dateStr ? `<text x="36" y="${h / 2 + 14}" font-family="Inter,Arial,sans-serif" font-size="9" fill="#94A3B8">${esc(dateStr)}</text>` : ''}</g>`;
      }

      if (!includeTaskInfo) {
        return `<g transform="translate(${x}, ${y})"><rect width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${stroke}" stroke-width="1.5" filter="url(#shadow)"/><text x="16" y="${h / 2 + 5}" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="600" fill="#1E293B">${title}</text></g>`;
      }

      const accentStrip = `<rect x="0" y="0" width="4" height="${h}" fill="${isBlocked ? '#EF4444' : '#2563EB'}" rx="2"/>`;
      const keyPill = taskKey
        ? `<text x="14" y="22" font-family="Inter,Arial,sans-serif" font-size="10" font-weight="700" fill="#64748B">${taskKey}</text>`
        : '';
      const statusPill = `<rect x="14" y="${h - 26}" width="65" height="18" rx="9" fill="#EFF6FF"/><text x="46" y="${h - 14}" font-family="Inter,Arial,sans-serif" font-size="9" font-weight="600" fill="#2563EB" text-anchor="middle">${esc(status)}</text>`;
      const blockedPill = isBlocked
        ? `<rect x="${w - 68}" y="10" width="58" height="18" rx="6" fill="#FEE2E2" stroke="#FECACA"/><text x="${w - 39}" y="22" font-family="Inter,Arial,sans-serif" font-size="9" font-weight="700" fill="#DC2626" text-anchor="middle">Blocked</text>`
        : '';
      const commentPill = commentsCount > 0
        ? `<rect x="${w - (isBlocked ? 104 : 44)}" y="10" width="32" height="18" rx="6" fill="#EEF2FF" stroke="#C7D2FE"/><text x="${w - (isBlocked ? 88 : 28)}" y="22" font-family="Inter,Arial,sans-serif" font-size="9" font-weight="700" fill="#4F46E5" text-anchor="middle">💬 ${commentsCount}</text>`
        : '';

      return `<g transform="translate(${x}, ${y})"><rect width="${w}" height="${h}" rx="${radius}" fill="${fill}" stroke="${isBlocked ? '#FCA5A5' : stroke}" stroke-width="${isBlocked ? 2 : 1.5}" filter="url(#shadow)"/><clipPath id="clip-${it.id}"><rect width="${w}" height="${h}" rx="${radius}"/></clipPath><g clip-path="url(#clip-${it.id})">${accentStrip}</g>${keyPill}${commentPill}${blockedPill}<text x="14" y="44" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="600" fill="#1E293B">${title}</text>${statusPill}</g>`;
    })
    .join('');

  const bgEl = includeBackground ? `<rect x="${minX}" y="${minY}" width="${W}" height="${H}" fill="${bg}"/>` : '';
  const headerEl = includeBranding
    ? `<!-- Header Bar -->
  <rect x="${minX}" y="${minY}" width="${W}" height="70" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="1"/>
  <text x="${minX + 32}" y="${minY + 34}" font-family="Inter,Arial,sans-serif" font-size="18" font-weight="800" fill="#0F172A">${esc(payload.roadmap?.name || 'Roadmap')}</text>
  <text x="${minX + 32}" y="${minY + 54}" font-family="Inter,Arial,sans-serif" font-size="11" fill="#64748B">${includeDates ? `Exported ${esc(payload.exportedAt || new Date().toISOString())} · ` : ''}${items.length} objects · ${conns.length} connections · Powered by Klyro</text>`
    : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${minX} ${minY} ${W} ${H}">
  <defs>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="115%">
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-opacity="0.08"/>
    </filter>
    <marker id="arrow-default" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#94A3B8"/>
    </marker>
    <marker id="arrow-blocks" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#EF4444"/>
    </marker>
  </defs>
  ${bgEl}
  ${headerEl}
  <!-- Connections -->
  ${renderedConns}
  <!-- Objects -->
  ${renderedItems}
</svg>`;
}

export async function processRoadmapExportJob(jobId: string, jobData?: any): Promise<RoadmapExportJob> {
  const job: RoadmapExportJob | undefined = (devStore as any).roadmapExportJobs?.get(jobId);
  if (!job) throw new Error(`Roadmap export job ${jobId} not found`);

  try {
    job.status = 'processing';
    job.progress = 25;

    const payload = await buildRoadmapExport(job.roadmapId);
    job.progress = 60;

    const title = payload.roadmap?.name || 'Roadmap';
    const baseSlug = slugify(title);

    if (job.format === 'json') {
      job.resultData = JSON.stringify(payload, null, 2);
      job.mimeType = 'application/json';
      job.fileName = `${baseSlug}-roadmap.json`;
    } else if (job.format === 'svg') {
      job.resultData = renderRoadmapExportSVG(payload, job.options);
      job.mimeType = 'image/svg+xml';
      job.fileName = `${baseSlug}-roadmap.svg`;
    } else if (job.format === 'pdf') {
      job.resultData = renderRoadmapExportSVG(payload, job.options);
      job.mimeType = 'application/pdf';
      job.fileName = `${baseSlug}-roadmap.pdf`;
    } else if (job.format === 'jpg' || job.format === 'jpeg') {
      job.resultData = renderRoadmapExportSVG(payload, { ...job.options, background: '#FFFFFF' });
      job.mimeType = 'image/jpeg';
      job.fileName = `${baseSlug}-roadmap.jpg`;
    } else {
      // png
      job.resultData = renderRoadmapExportSVG(payload, job.options);
      job.mimeType = 'image/png';
      job.fileName = `${baseSlug}-roadmap.png`;
    }

    job.status = 'completed';
    job.progress = 100;
    job.completedAt = new Date().toISOString();
    job.downloadUrl = `/api/v1/roadmaps/${job.roadmapId}/export/download/${job.id}`;
    return job;
  } catch (err: any) {
    job.status = 'failed';
    job.error = err?.message || 'Export generation failed';
    return job;
  }
}

export async function queueRoadmapExport(
  roadmapId: string,
  format: string = 'svg',
  options: any = {},
  userId?: string
): Promise<RoadmapExportJob> {
  const jobId = `exp_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const validFormat = (['png', 'jpeg', 'jpg', 'svg', 'pdf', 'json'].includes(String(format).toLowerCase())
    ? String(format).toLowerCase()
    : 'svg') as RoadmapExportJob['format'];
  const validQuality = (['standard', 'high', 'print'].includes(options.quality)
    ? options.quality
    : 'high') as RoadmapExportJob['quality'];

  const job: RoadmapExportJob = {
    id: jobId,
    roadmapId,
    userId,
    format: validFormat,
    quality: validQuality,
    options: {
      background: options.background,
      includeBackground: options.includeBackground ?? (options.background !== false),
      includeTaskInfo: options.taskInfo ?? options.includeTaskInfo,
      includeDates: options.dates ?? options.includeDates,
      includeBranding: options.branding ?? options.includeBranding,
      area: options.area || 'entire',
      selectedIds: options.selectedIds,
      viewport: options.viewport,
    },
    status: 'pending',
    progress: 0,
    createdAt: new Date().toISOString(),
  };

  (devStore as any).roadmapExportJobs?.set(jobId, job);

  // Run in background asynchronously so it completes promptly even without BullMQ
  setTimeout(() => {
    processRoadmapExportJob(jobId).catch((e) =>
      console.error('[roadmap-export] Background job error:', e)
    );
  }, 15);

  return job;
}

export async function getRoadmapExportJob(jobId: string): Promise<RoadmapExportJob | null> {
  const job = (devStore as any).roadmapExportJobs?.get(jobId);
  return job || null;
}

