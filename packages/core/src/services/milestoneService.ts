import mongoose from 'mongoose';
import { connectDB, Milestone, Project, Task } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

export interface MilestoneProgress {
  total: number;
  done: number;
  percent: number;
  isOverdue: boolean;
}

export async function createMilestone(
  projectId: string,
  input: {
    title: string;
    description?: string;
    dueDate?: string;
    status?: 'open' | 'in_progress' | 'completed' | 'missed';
  }
) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const milestone = await Milestone.create({
      projectId: new mongoose.Types.ObjectId(projectId),
      title: input.title.trim(),
      description: input.description || '',
      dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
      status: input.status || 'open',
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
    status: input.status || 'open',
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
    const projectOid = new mongoose.Types.ObjectId(projectId);
    const milestones = await Milestone.find({ projectId: projectOid })
      .sort({ order: 1, dueDate: 1 })
      .lean();

    const now = new Date();
    // Enrich with dynamic task progress
    const enriched = await Promise.all(
      milestones.map(async (m: any) => {
        const mid = m._id;
        const [total, done] = await Promise.all([
          Task.countDocuments({ milestoneId: mid, trashedAt: null }),
          Task.countDocuments({ milestoneId: mid, status: 'done', trashedAt: null }),
        ]);

        const percent = total > 0 ? Math.round((done / total) * 100) : 0;
        const isOverdue = !!(m.dueDate && new Date(m.dueDate) < now && m.status !== 'completed');

        return {
          ...toJSON(m),
          progress: {
            total,
            done,
            percent,
            isOverdue,
          },
        };
      })
    );

    return enriched;
  }

  // devStore
  const list: any[] = [];
  const now = new Date();
  for (const m of devStore.milestones.values()) {
    if (m.projectId === projectId) {
      const mid = m.id || m._id;
      let total = 0;
      let done = 0;
      for (const t of devStore.tasks.values()) {
        if (t.milestoneId === mid && !t.trashedAt) {
          total++;
          if (t.status === 'done') done++;
        }
      }
      const percent = total > 0 ? Math.round((done / total) * 100) : 0;
      const isOverdue = !!(m.dueDate && new Date(m.dueDate) < now && m.status !== 'completed');

      list.push({
        ...toJSON(m),
        progress: {
          total,
          done,
          percent,
          isOverdue,
        },
      });
    }
  }

  return list;
}

export async function getMilestoneById(milestoneId: string) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(milestoneId)) return null;
    const m = await Milestone.findById(milestoneId).lean();
    if (!m) return null;

    const [tasks, project] = await Promise.all([
      Task.find({ milestoneId: m._id, trashedAt: null })
        .select('id key number title status priority estimateHours dueDate assigneeIds')
        .sort({ boardOrder: 1, createdAt: 1 })
        .lean(),
      m.projectId ? Project.findById(m.projectId).select('name key color workspaceId').lean() : null,
    ]);

    const total = tasks.length;
    const done = tasks.filter((t: any) => t.status === 'done').length;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    const isOverdue = !!(m.dueDate && new Date(m.dueDate) < new Date() && (m as any).status !== 'completed');

    return {
      ...toJSON(m),
      project: project ? toJSON(project) : null,
      tasks: tasks.map(toJSON),
      progress: { total, done, percent, isOverdue },
    };
  }

  const m = devStore.milestones.get(milestoneId);
  if (!m) return null;

  const tasks: any[] = [];
  let done = 0;
  for (const t of devStore.tasks.values()) {
    if (t.milestoneId === milestoneId && !t.trashedAt) {
      tasks.push(toJSON(t));
      if (t.status === 'done') done++;
    }
  }
  const total = tasks.length;
  const percent = total > 0 ? Math.round((done / total) * 100) : 0;
  const isOverdue = !!(m.dueDate && new Date(m.dueDate) < new Date() && m.status !== 'completed');
  const project = m.projectId ? devStore.projects.get(m.projectId) : null;

  return {
    ...toJSON(m),
    project: project ? toJSON(project) : null,
    tasks,
    progress: { total, done, percent, isOverdue },
  };
}

export async function getWorkspaceMilestones(workspaceId: string) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const wsOid = new mongoose.Types.ObjectId(workspaceId);
    const projects = await Project.find({ workspaceId: wsOid }).select('_id name key color').lean();
    const projectMap = new Map(projects.map((p) => [toId(p._id), p]));
    const projectIds = projects.map((p) => p._id);

    const milestones = await Milestone.find({ projectId: { $in: projectIds } })
      .sort({ dueDate: 1, order: 1 })
      .lean();

    const now = new Date();
    const enriched = await Promise.all(
      milestones.map(async (m: any) => {
        const mid = m._id;
        const [total, done] = await Promise.all([
          Task.countDocuments({ milestoneId: mid, trashedAt: null }),
          Task.countDocuments({ milestoneId: mid, status: 'done', trashedAt: null }),
        ]);

        const percent = total > 0 ? Math.round((done / total) * 100) : 0;
        const isOverdue = !!(m.dueDate && new Date(m.dueDate) < now && m.status !== 'completed');
        const proj = projectMap.get(toId(m.projectId));

        return {
          ...toJSON(m),
          projectName: (proj as any)?.name || 'Project',
          projectKey: (proj as any)?.key || 'PROJ',
          projectColor: (proj as any)?.color || '#2563EB',
          progress: {
            total,
            done,
            percent,
            isOverdue,
          },
        };
      })
    );

    return enriched;
  }

  // devStore
  const projectMap = new Map<string, any>();
  for (const p of devStore.projects.values()) {
    if (p.workspaceId === workspaceId) {
      projectMap.set(toId(p.id || p._id), p);
    }
  }

  const list: any[] = [];
  const now = new Date();
  for (const m of devStore.milestones.values()) {
    const proj = projectMap.get(toId(m.projectId));
    if (proj) {
      const mid = m.id || m._id;
      let total = 0;
      let done = 0;
      for (const t of devStore.tasks.values()) {
        if (t.milestoneId === mid && !t.trashedAt) {
          total++;
          if (t.status === 'done') done++;
        }
      }
      const percent = total > 0 ? Math.round((done / total) * 100) : 0;
      const isOverdue = !!(m.dueDate && new Date(m.dueDate) < now && m.status !== 'completed');

      list.push({
        ...toJSON(m),
        projectName: proj.name || 'Project',
        projectKey: proj.key || 'PROJ',
        projectColor: proj.color || '#2563EB',
        progress: {
          total,
          done,
          percent,
          isOverdue,
        },
      });
    }
  }

  return list;
}

export async function updateMilestone(milestoneId: string, updates: Record<string, any>) {
  const mongoOk = await isMongoAvailable();
  if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);
  if (updates.status === 'completed' && !updates.completedAt) {
    updates.completedAt = new Date();
  } else if (updates.status && updates.status !== 'completed') {
    updates.completedAt = null;
  }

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
    await Promise.all([
      Milestone.findByIdAndDelete(milestoneId),
      Task.updateMany(
        { milestoneId: new mongoose.Types.ObjectId(milestoneId) },
        { $unset: { milestoneId: 1 } }
      ),
    ]);
    return { success: true };
  }

  devStore.milestones.delete(milestoneId);
  for (const [tid, t] of devStore.tasks.entries()) {
    if (t.milestoneId === milestoneId) {
      devStore.tasks.set(tid, { ...t, milestoneId: undefined });
    }
  }
  return { success: true };
}
