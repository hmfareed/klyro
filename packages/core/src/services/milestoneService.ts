import mongoose from 'mongoose';
import { connectDB, Milestone, Project } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

export async function createMilestone(
  projectId: string,
  input: { title: string; description?: string; dueDate?: string }
) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const milestone = await Milestone.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      title: input.title.trim(),
      description: input.description || '',
      dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
      status: 'open',
      order: 0,
      progress: { total: 0, done: 0, percent: 0 },
    });
    return toJSON(milestone);
  }

  const id = `milestone-${Date.now()}`;
  const m = {
    _id: id,
    id,
    projectId,
    title: input.title.trim(),
    description: input.description || '',
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
    status: 'open',
    order: 0,
    progress: { total: 0, done: 0, percent: 0 },
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.milestones.set(id, m);
  return toJSON(m);
}

export async function getProjectMilestones(projectId: string) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const milestones = await Milestone.find({
      projectId: new mongoose.Types.ObjectId(projectId),
    })
      .sort({ order: 1, dueDate: 1 })
      .lean();
    return milestones.map(toJSON);
  }

  const list: any[] = [];
  for (const m of devStore.milestones.values()) {
    if (m.projectId === projectId) {
      list.push(m);
    }
  }
  return list.map(toJSON);
}

export async function updateMilestone(milestoneId: string, updates: Record<string, any>) {
  const mongoOk = await isMongoAvailable();
  if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);

  if (mongoOk) {
    await connectDB();
    const m = await Milestone.findByIdAndUpdate(milestoneId, { $set: updates }, { new: true }).lean();
    return m ? toJSON(m) : null;
  }

  const m = devStore.milestones.get(milestoneId);
  if (!m) return null;
  const updated = { ...m, ...updates, updatedAt: new Date() };
  devStore.milestones.set(milestoneId, updated);
  return toJSON(updated);
}

export async function deleteMilestone(milestoneId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Milestone.findByIdAndDelete(milestoneId);
    return { success: true };
  }

  devStore.milestones.delete(milestoneId);
  return { success: true };
}
