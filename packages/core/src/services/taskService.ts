import mongoose from 'mongoose';
import { connectDB, Project, Task } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

export async function createTask(
  projectId: string,
  workspaceId: string,
  userId: string,
  input: {
    title: string;
    description?: string;
    type?: string;
    status?: string;
    priority?: string;
    assigneeIds?: string[];
    labelIds?: string[];
    milestoneId?: string;
    parentId?: string;
    startDate?: string;
    dueDate?: string;
    estimateHours?: number;
  }
) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const session = await mongoose.startSession();
    try {
      let task: any;
      await session.withTransaction(async () => {
        // Atomically increment task sequence
        const project = await Project.findOneAndUpdate(
          { _id: new mongoose.Types.ObjectId(projectId) },
          { $inc: { taskSeq: 1, 'progress.counts.total': 1 } },
          { session, returnDocument: 'after' }
        );
        if (!project) throw new Error('Project not found');

        const taskNumber = project.taskSeq;
        const taskKey = `${project.key}-${taskNumber}`;

        const tasks = await Task.create(
          [
            {
              projectId: new mongoose.Types.ObjectId(projectId),
              workspaceId: new mongoose.Types.ObjectId(workspaceId),
              number: taskNumber,
              key: taskKey,
              title: input.title.trim(),
              description: input.description || '',
              type: input.type || 'task',
              status: input.status || 'todo',
              priority: input.priority || 'medium',
              assigneeIds: (input.assigneeIds || []).map((id) => new mongoose.Types.ObjectId(id)),
              reporterId: new mongoose.Types.ObjectId(userId),
              labelIds: (input.labelIds || []).map((id) => new mongoose.Types.ObjectId(id)),
              milestoneId: input.milestoneId ? new mongoose.Types.ObjectId(input.milestoneId) : undefined,
              parentId: input.parentId ? new mongoose.Types.ObjectId(input.parentId) : undefined,
              startDate: input.startDate ? new Date(input.startDate) : undefined,
              dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
              estimateHours: input.estimateHours,
              boardOrder: '0|hzzzzz:',
              spentSeconds: 0,
              checklist: [],
              blockedBy: [],
              blocks: [],
            } as any,
          ],
          { session }
        );
        task = tasks[0];

        // If this is a subtask, update parent's subtask counter
        if (input.parentId) {
          await Task.updateOne(
            { _id: new mongoose.Types.ObjectId(input.parentId) },
            { $inc: { 'counters.subtasks': 1 } },
            { session }
          );
        }
      });
      return toJSON(task);
    } finally {
      await session.endSession();
    }
  }

  // In-memory fallback
  const id = `task-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
  const p = devStore.projects.get(projectId);
  if (!p) throw new Error('Project not found');
  const taskNumber = (p.taskSeq || 0) + 1;
  p.taskSeq = taskNumber;
  if (p.progress?.counts) p.progress.counts.total = (p.progress.counts.total || 0) + 1;

  const task = {
    _id: id,
    id,
    projectId,
    workspaceId,
    number: taskNumber,
    key: `${p.key || 'KLY'}-${taskNumber}`,
    title: input.title.trim(),
    description: input.description || '',
    type: input.type || 'task',
    status: input.status || 'todo',
    priority: input.priority || 'medium',
    assigneeIds: input.assigneeIds || [userId],
    reporterId: userId,
    labelIds: input.labelIds || [],
    milestoneId: input.milestoneId,
    parentId: input.parentId,
    startDate: input.startDate ? new Date(input.startDate) : undefined,
    dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
    estimateHours: input.estimateHours,
    boardOrder: '0|hzzzzz:',
    spentSeconds: 0,
    checklist: [],
    blockedBy: [],
    blocks: [],
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.tasks.set(id, task);
  return toJSON(task);
}

export async function getTaskById(taskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findById(taskId).lean();
    return task ? toJSON(task) : null;
  }
  const t = devStore.tasks.get(taskId);
  return t ? toJSON(t) : null;
}

export async function getTaskByKey(projectId: string, taskNumber: number) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findOne({
      projectId: new mongoose.Types.ObjectId(projectId),
      number: taskNumber,
    }).lean();
    return task ? toJSON(task) : null;
  }

  for (const t of devStore.tasks.values()) {
    if (t.projectId === projectId && t.number === taskNumber) return toJSON(t);
  }
  return null;
}

export async function getProjectTasks(
  projectId: string,
  opts: {
    limit?: number;
    cursor?: string;
    status?: string;
    priority?: string;
    assigneeId?: string;
    milestoneId?: string;
    parentId?: string | null;
    sortBy?: string;
  } = {}
) {
  const mongoOk = await isMongoAvailable();
  const { limit = 30, cursor, status, priority, assigneeId, milestoneId, parentId, sortBy } = opts;

  if (mongoOk) {
    await connectDB();
    const filter: any = { projectId: new mongoose.Types.ObjectId(projectId) };
    if (cursor) filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (assigneeId) filter.assigneeIds = new mongoose.Types.ObjectId(assigneeId);
    if (milestoneId) filter.milestoneId = new mongoose.Types.ObjectId(milestoneId);
    if (parentId === null) filter.parentId = { $exists: false };
    else if (parentId) filter.parentId = new mongoose.Types.ObjectId(parentId);

    let sort: any = { _id: -1 };
    if (sortBy === 'boardOrder') sort = { status: 1, boardOrder: 1 };
    if (sortBy === 'priority') sort = { priority: 1, _id: -1 };
    if (sortBy === 'dueDate') sort = { dueDate: 1, _id: -1 };

    const tasks = await Task.find(filter).sort(sort).limit(limit + 1).lean();
    const hasMore = tasks.length > limit;
    const data = hasMore ? tasks.slice(0, -1) : tasks;

    return {
      data: data.map(toJSON),
      nextCursor: hasMore ? (data[data.length - 1] as any)._id.toString() : null,
    };
  }

  const list: any[] = [];
  for (const t of devStore.tasks.values()) {
    if (t.projectId === projectId) {
      if (status && t.status !== status) continue;
      if (priority && t.priority !== priority) continue;
      if (assigneeId && !t.assigneeIds?.includes(assigneeId)) continue;
      if (milestoneId && t.milestoneId !== milestoneId) continue;
      if (parentId === null && t.parentId) continue;
      if (parentId && t.parentId !== parentId) continue;
      list.push(t);
    }
  }

  const hasMore = list.length > limit;
  const data = hasMore ? list.slice(0, -1) : list;
  return {
    data: data.map(toJSON),
    nextCursor: null,
  };
}

export async function updateTask(taskId: string, updates: Record<string, any>) {
  const mongoOk = await isMongoAvailable();

  if (updates.startDate) updates.startDate = new Date(updates.startDate);
  if (updates.dueDate) updates.dueDate = new Date(updates.dueDate);
  if (updates.startDate === null) updates.startDate = null;
  if (updates.dueDate === null) updates.dueDate = null;

  if (updates.status === 'done') {
    updates.completedAt = new Date();
  } else if (updates.status && updates.status !== 'done') {
    updates.completedAt = null;
  }

  if (mongoOk) {
    await connectDB();
    if (updates.assigneeIds) {
      updates.assigneeIds = updates.assigneeIds.map((id: string) => new mongoose.Types.ObjectId(id));
    }
    if (updates.labelIds) {
      updates.labelIds = updates.labelIds.map((id: string) => new mongoose.Types.ObjectId(id));
    }
    if (updates.milestoneId) updates.milestoneId = new mongoose.Types.ObjectId(updates.milestoneId);
    if (updates.milestoneId === null) updates.milestoneId = null;

    const task = await Task.findByIdAndUpdate(
      taskId,
      { $set: updates },
      { new: true, runValidators: true }
    ).lean();
    return task ? toJSON(task) : null;
  }

  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  const updated = { ...t, ...updates, updatedAt: new Date() };
  devStore.tasks.set(taskId, updated);
  return toJSON(updated);
}

export async function moveTask(taskId: string, status: string, boardOrder?: string) {
  const mongoOk = await isMongoAvailable();
  const updateFields: any = { status };
  if (boardOrder) updateFields.boardOrder = boardOrder;
  if (status === 'done') updateFields.completedAt = new Date();
  else updateFields.completedAt = null;

  if (mongoOk) {
    await connectDB();
    const task = await Task.findByIdAndUpdate(taskId, { $set: updateFields }, { new: true }).lean();
    if (task) {
      updateProjectProgress(task.projectId.toString()).catch(console.error);
    }
    return task ? toJSON(task) : null;
  }

  const t = devStore.tasks.get(taskId);
  if (!t) return null;
  const updated = { ...t, ...updateFields, updatedAt: new Date() };
  devStore.tasks.set(taskId, updated);

  const p = devStore.projects.get(t.projectId);
  if (p?.progress?.counts) {
    let done = 0;
    let inProgress = 0;
    let total = 0;
    for (const item of devStore.tasks.values()) {
      if (item.projectId === t.projectId) {
        total++;
        if (item.status === 'done') done++;
        if (item.status === 'in_progress') inProgress++;
      }
    }
    p.progress.counts.done = done;
    p.progress.counts.inProgress = inProgress;
    p.progress.counts.total = total;
    p.progress.percent = total > 0 ? Math.round((done / total) * 100) : 0;
  }

  return toJSON(updated);
}

export async function deleteTask(taskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const task = await Task.findById(taskId);
    if (!task) throw new Error('Task not found');

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await Task.deleteOne({ _id: task._id }, { session });
        await Project.updateOne({ _id: task.projectId }, { $inc: { 'progress.counts.total': -1 } }, { session });
        if (task.parentId) {
          await Task.updateOne({ _id: task.parentId }, { $inc: { 'counters.subtasks': -1 } }, { session });
        }
        await Task.updateMany({ blockedBy: task._id }, { $pull: { blockedBy: task._id } }, { session });
        await Task.updateMany({ blocks: task._id }, { $pull: { blocks: task._id } }, { session });
      });
      return { success: true };
    } finally {
      await session.endSession();
    }
  }

  const t = devStore.tasks.get(taskId);
  if (t) {
    devStore.tasks.delete(taskId);
    const p = devStore.projects.get(t.projectId);
    if (p?.progress?.counts) p.progress.counts.total = Math.max(0, (p.progress.counts.total || 1) - 1);
  }
  return { success: true };
}

export async function addTaskDependency(taskId: string, blockedByTaskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const [task, blocker] = await Promise.all([
      Task.findById(taskId).lean(),
      Task.findById(blockedByTaskId).lean(),
    ]);
    if (!task || !blocker) throw new Error('Task not found');
    if (task.projectId.toString() !== blocker.projectId.toString()) {
      throw new Error('Tasks must be in the same project');
    }
    if (taskId === blockedByTaskId) throw new Error('A task cannot depend on itself');

    await Task.updateOne(
      { _id: taskId },
      { $addToSet: { blockedBy: new mongoose.Types.ObjectId(blockedByTaskId) } }
    );
    await Task.updateOne({ _id: blockedByTaskId }, { $addToSet: { blocks: new mongoose.Types.ObjectId(taskId) } });
    return { success: true };
  }

  const t = devStore.tasks.get(taskId);
  const b = devStore.tasks.get(blockedByTaskId);
  if (!t || !b) throw new Error('Task not found');
  if (taskId === blockedByTaskId) throw new Error('A task cannot depend on itself');

  t.blockedBy = t.blockedBy || [];
  if (!t.blockedBy.includes(blockedByTaskId)) t.blockedBy.push(blockedByTaskId);
  b.blocks = b.blocks || [];
  if (!b.blocks.includes(taskId)) b.blocks.push(taskId);

  return { success: true };
}

export async function removeTaskDependency(taskId: string, blockedByTaskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Task.updateOne({ _id: taskId }, { $pull: { blockedBy: new mongoose.Types.ObjectId(blockedByTaskId) } });
    await Task.updateOne(
      { _id: blockedByTaskId },
      { $pull: { blocks: new mongoose.Types.ObjectId(taskId) } }
    );
    return { success: true };
  }

  const t = devStore.tasks.get(taskId);
  const b = devStore.tasks.get(blockedByTaskId);
  if (t?.blockedBy) t.blockedBy = t.blockedBy.filter((id: string) => id !== blockedByTaskId);
  if (b?.blocks) b.blocks = b.blocks.filter((id: string) => id !== taskId);

  return { success: true };
}

export async function getTaskSubtasks(parentTaskId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const subtasks = await Task.find({ parentId: new mongoose.Types.ObjectId(parentTaskId) })
      .sort({ _id: 1 })
      .lean();
    return subtasks.map(toJSON);
  }

  const list: any[] = [];
  for (const t of devStore.tasks.values()) {
    if (t.parentId === parentTaskId) list.push(t);
  }
  return list.map(toJSON);
}

async function updateProjectProgress(projectId: string) {
  await connectDB();

  const pipeline = await Task.aggregate([
    { $match: { projectId: new mongoose.Types.ObjectId(projectId), parentId: { $exists: false } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        done: { $sum: { $cond: [{ $eq: ['$status', 'done'] }, 1, 0] } },
        inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        blocked: { $sum: { $cond: [{ $gt: [{ $size: { $ifNull: ['$blockedBy', []] } }, 0] }, 1, 0] } },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'done'] },
                  { $lt: ['$dueDate', new Date()] },
                  { $ne: [{ $type: '$dueDate' }, 'missing'] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const stats = pipeline[0] || { total: 0, done: 0, inProgress: 0, blocked: 0, overdue: 0 };
  const percent = stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0;

  await Project.updateOne(
    { _id: new mongoose.Types.ObjectId(projectId) },
    {
      $set: {
        'progress.percent': percent,
        'progress.counts': stats,
        'progress.updatedAt': new Date(),
      },
    }
  );
}
