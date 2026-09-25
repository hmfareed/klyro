import mongoose from 'mongoose';
import { connectDB, Label } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

export async function createLabel(
  projectId: string,
  input: { name: string; color?: string }
) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const label = await Label.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      name: input.name.trim(),
      color: input.color || '#6366f1',
    });
    return toJSON(label);
  }

  const id = `label-${Date.now()}`;
  const l = {
    _id: id,
    id,
    projectId,
    name: input.name.trim(),
    color: input.color || '#6366f1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.labels.set(id, l);
  return toJSON(l);
}

export async function getProjectLabels(projectId: string) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const labels = await Label.find({
      projectId: new mongoose.Types.ObjectId(projectId),
    }).sort({ name: 1 }).lean();
    return labels.map(toJSON);
  }

  const list: any[] = [];
  for (const l of devStore.labels.values()) {
    if (l.projectId === projectId) {
      list.push(l);
    }
  }
  return list.map(toJSON);
}

export async function deleteLabel(labelId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Label.findByIdAndDelete(labelId);
    return { success: true };
  }

  devStore.labels.delete(labelId);
  return { success: true };
}
