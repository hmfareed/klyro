import mongoose from 'mongoose';
import { connectDB, Goal } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import type { UpdateGoalInput } from '@klyro/types';

/** What direct callers may pass (routes send zod-defaulted payloads). */
export type CreateGoalOptions = {
  title: string;
  detail?: string;
  targetDate?: string;
  linkedProjectIds?: string[];
};

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function shape(raw: any): any {
  const j = toJSON(raw);
  return {
    ...j,
    workspaceId: j.workspaceId?.toString?.() ?? j.workspaceId,
    ownerId: j.ownerId?.toString?.() ?? j.ownerId,
    targetDate: j.targetDate ? new Date(j.targetDate).toISOString().slice(0, 10) : null,
    linkedProjectIds: (j.linkedProjectIds || []).map((x: any) => x?.toString?.() ?? x),
  };
}

function cleanLinks(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  const out: string[] = [];
  for (const v of ids) {
    const s = String(v || '').trim();
    if (s && !out.includes(s) && out.length < 20) out.push(s);
  }
  return out;
}

export async function createGoal(workspaceId: string, ownerId: string, input: CreateGoalOptions) {
  const title = input.title.trim().slice(0, 200);
  if (!title) throw new Error('Give your goal a name.');
  const targetDate = input.targetDate?.trim() ? new Date(input.targetDate) : null;
  if (input.targetDate?.trim() && Number.isNaN(targetDate!.getTime())) {
    throw new Error('That target date is not valid.');
  }
  const linkedProjectIds = cleanLinks(input.linkedProjectIds);
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const goal = await Goal.create({
      workspaceId: oid(workspaceId),
      ownerId: oid(ownerId),
      title,
      detail: (input.detail || '').slice(0, 2000),
      targetDate,
      status: 'active',
      linkedProjectIds: linkedProjectIds.filter((id) => mongoose.Types.ObjectId.isValid(id)).map(oid),
    });
    return shape(goal.toObject());
  }
  const id = new mongoose.Types.ObjectId().toString();
  const goal = {
    _id: id,
    id,
    workspaceId,
    ownerId,
    title,
    detail: (input.detail || '').slice(0, 2000),
    targetDate: targetDate ? targetDate.toISOString() : null,
    status: 'active',
    linkedProjectIds,
    completedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.goals.set(id, goal);
  return shape(goal);
}

export async function listWorkspaceGoals(workspaceId: string, ownerId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const goals = await Goal.find({
      workspaceId: oid(workspaceId),
      ownerId: oid(ownerId),
    })
      .sort({ status: 1, updatedAt: -1 })
      .lean();
    return goals.map(shape);
  }
  const list: any[] = [];
  for (const g of devStore.goals.values()) {
    if (String(g.workspaceId) === workspaceId && String(g.ownerId) === ownerId) list.push(g);
  }
  list.sort((a, b) => {
    if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
    return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
  });
  return list.map(shape);
}

export async function updateGoal(goalId: string, ownerId: string, input: UpdateGoalInput) {
  const patch: Record<string, any> = { updatedAt: new Date() };
  if (input.title !== undefined) {
    const t = input.title.trim().slice(0, 200);
    if (!t) throw new Error('Give your goal a name.');
    patch.title = t;
  }
  if (input.detail !== undefined) patch.detail = input.detail.slice(0, 2000);
  if (input.targetDate !== undefined) {
    if (!input.targetDate) {
      patch.targetDate = null;
    } else {
      const d = new Date(input.targetDate);
      if (Number.isNaN(d.getTime())) throw new Error('That target date is not valid.');
      patch.targetDate = d;
    }
  }
  if (input.linkedProjectIds !== undefined) patch.linkedProjectIds = cleanLinks(input.linkedProjectIds);
  if (input.status !== undefined) {
    patch.status = input.status;
    patch.completedAt = input.status === 'done' ? new Date() : null;
  }

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (Array.isArray(patch.linkedProjectIds)) {
      patch.linkedProjectIds = patch.linkedProjectIds
        .filter((id: string) => mongoose.Types.ObjectId.isValid(id))
        .map(oid);
    }
    const goal = await Goal.findOneAndUpdate(
      { _id: oid(goalId), ownerId: oid(ownerId) },
      { $set: patch },
      { new: true }
    ).lean();
    if (!goal) throw new Error('Goal not found.');
    return shape(goal);
  }
  const goal = devStore.goals.get(goalId);
  if (!goal || String(goal.ownerId) !== ownerId) throw new Error('Goal not found.');
  const next = { ...goal, ...patch };
  devStore.goals.set(goalId, next);
  return shape(next);
}

export async function deleteGoal(goalId: string, ownerId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const res = await Goal.deleteOne({ _id: oid(goalId), ownerId: oid(ownerId) });
    if (res.deletedCount === 0) throw new Error('Goal not found.');
    return { success: true };
  }
  const goal = devStore.goals.get(goalId);
  if (!goal || String(goal.ownerId) !== ownerId) throw new Error('Goal not found.');
  devStore.goals.delete(goalId);
  return { success: true };
}
