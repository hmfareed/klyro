import mongoose from 'mongoose';
import crypto from 'crypto';
import { connectDB, Roadmap, RoadmapItem, Milestone } from '@klyro/db';
import {
  CreateRoadmapInput,
  UpdateRoadmapInput,
  CreateRoadmapItemInput,
  UpdateRoadmapItemInput,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

const DEFAULT_LANES = [
  { id: 'core', name: 'Core Initiatives', color: '#6366f1', order: 0 },
  { id: 'frontend', name: 'Frontend & UI', color: '#3b82f6', order: 1 },
  { id: 'backend', name: 'Backend & API', color: '#10b981', order: 2 },
  { id: 'research', name: 'Research & AI', color: '#8b5cf6', order: 3 },
];

export async function getProjectRoadmaps(projectId: string) {
  const mongoOk = await isMongoAvailable();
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

export async function createRoadmap(projectId: string, input: CreateRoadmapInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const rm = await Roadmap.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      name: input.name.trim(),
      description: input.description || '',
      viewDefaults: input.viewDefaults,
      lanes: input.lanes && input.lanes.length > 0 ? input.lanes : DEFAULT_LANES,
    });
    return toJSON(rm);
  }

  const id = new mongoose.Types.ObjectId().toString();
  const rm = {
    _id: id,
    id,
    projectId,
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
  return toJSON(rm);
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

export async function updateRoadmap(roadmapId: string, input: UpdateRoadmapInput) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const updated = await Roadmap.findByIdAndUpdate(
      roadmapId,
      { $set: input, $inc: { version: 1 } },
      { new: true, runValidators: true }
    ).lean();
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
  return toJSON(updated);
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
    return items.map(toJSON);
  }

  const list: any[] = [];
  for (const item of devStore.roadmapItems.values()) {
    if (item.roadmapId === roadmapId) {
      list.push(item);
    }
  }
  return list.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()).map(toJSON);
}

export async function createRoadmapItem(
  roadmapId: string,
  projectId: string,
  input: CreateRoadmapItemInput
) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const item = await RoadmapItem.create({
      roadmapId: new mongoose.Types.ObjectId(roadmapId),
      projectId: new mongoose.Types.ObjectId(projectId),
      type: input.type,
      title: input.title.trim(),
      description: input.description || '',
      laneId: input.laneId || 'core',
      start: new Date(input.start),
      end: input.end ? new Date(input.end) : undefined,
      status: input.status,
      icon: input.icon,
      color: input.color,
      dependsOn: input.dependsOn?.map((d) => ({
        itemId: new mongoose.Types.ObjectId(d.itemId),
        type: d.type,
      })) || [],
      progress: input.progress ?? 0,
    });
    return toJSON(item);
  }

  const id = new mongoose.Types.ObjectId().toString();
  const item = {
    _id: id,
    id,
    roadmapId,
    projectId,
    type: input.type,
    title: input.title.trim(),
    description: input.description || '',
    laneId: input.laneId || 'core',
    start: new Date(input.start),
    end: input.end ? new Date(input.end) : undefined,
    status: input.status,
    icon: input.icon,
    color: input.color,
    dependsOn: input.dependsOn || [],
    progress: input.progress ?? 0,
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
    const updates: any = { ...input };
    if (input.start) updates.start = new Date(input.start);
    if (input.end !== undefined) updates.end = input.end ? new Date(input.end) : null;
    if (input.dependsOn) {
      updates.dependsOn = input.dependsOn.map((d) => ({
        itemId: new mongoose.Types.ObjectId(d.itemId),
        type: d.type,
      }));
    }

    const updated = await RoadmapItem.findByIdAndUpdate(
      itemId,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return updated ? toJSON(updated) : null;
  }

  const item = devStore.roadmapItems.get(itemId);
  if (!item) return null;
  const updated = {
    ...item,
    ...input,
    start: input.start ? new Date(input.start) : item.start,
    end: input.end !== undefined ? (input.end ? new Date(input.end) : undefined) : item.end,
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
    return {
      roadmap: toJSON(rm),
      items: items.map(toJSON),
    };
  }

  for (const rm of devStore.roadmaps.values()) {
    if (rm.shareToken === shareToken && rm.shareEnabled) {
      const items: any[] = [];
      for (const it of devStore.roadmapItems.values()) {
        if (it.roadmapId === rm.id) {
          items.push(it);
        }
      }
      return {
        roadmap: toJSON(rm),
        items: items.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime()).map(toJSON),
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
