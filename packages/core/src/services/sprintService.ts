import mongoose from 'mongoose';
import { connectDB, Sprint, Task, Project } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import {
  CreateSprintInput,
  UpdateSprintInput,
  CompleteSprintInput,
  SprintResponse,
  SprintBurndownResponse,
  SprintBurndownPoint,
  ProjectVelocityResponse,
  SprintVelocityItem,
  SprintStatus,
} from '@klyro/types';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function mapSprintDoc(doc: any, tasksSummary?: { totalPoints: number; completedPoints: number; taskCount: number; completedTaskCount: number }): SprintResponse {
  const d = toJSON(doc);
  return {
    id: toId(d._id || d.id),
    projectId: toId(d.projectId),
    name: d.name,
    goal: d.goal || '',
    status: d.status,
    startDate: d.startDate ? new Date(d.startDate).toISOString() : undefined,
    endDate: d.endDate ? new Date(d.endDate).toISOString() : undefined,
    startedAt: d.startDate ? new Date(d.startDate).toISOString() : undefined,
    completedAt: d.completedAt ? new Date(d.completedAt).toISOString() : undefined,
    totalStoryPoints: tasksSummary?.totalPoints ?? d.totalPoints ?? 0,
    completedStoryPoints: tasksSummary?.completedPoints ?? d.completedPoints ?? 0,
    taskCount: tasksSummary?.taskCount ?? 0,
    completedTaskCount: tasksSummary?.completedTaskCount ?? 0,
    createdBy: toId(d.createdBy),
    createdAt: new Date(d.createdAt || Date.now()).toISOString(),
    updatedAt: new Date(d.updatedAt || Date.now()).toISOString(),
  };
}

async function getSprintTasksSummary(sprintId: string): Promise<{
  totalPoints: number;
  completedPoints: number;
  taskCount: number;
  completedTaskCount: number;
}> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const tasks = await Task.find({ sprintId: new mongoose.Types.ObjectId(sprintId), isArchived: { $ne: true } })
      .select('status storyPoints')
      .lean();

    let totalPoints = 0;
    let completedPoints = 0;
    let taskCount = tasks.length;
    let completedTaskCount = 0;

    for (const t of tasks as any[]) {
      const pts = typeof t.storyPoints === 'number' && !isNaN(t.storyPoints) ? t.storyPoints : 0;
      totalPoints += pts;
      if (t.status === 'done') {
        completedPoints += pts;
        completedTaskCount += 1;
      }
    }

    return { totalPoints, completedPoints, taskCount, completedTaskCount };
  } else {
    let totalPoints = 0;
    let completedPoints = 0;
    let taskCount = 0;
    let completedTaskCount = 0;

    for (const [, t] of devStore.tasks.entries()) {
      if (toId(t.sprintId) === sprintId && !t.isArchived) {
        taskCount += 1;
        const pts = typeof t.storyPoints === 'number' && !isNaN(t.storyPoints) ? t.storyPoints : 0;
        totalPoints += pts;
        if (t.status === 'done') {
          completedPoints += pts;
          completedTaskCount += 1;
        }
      }
    }

    return { totalPoints, completedPoints, taskCount, completedTaskCount };
  }
}

export async function createSprint(
  projectId: string,
  userId: string,
  input: CreateSprintInput
): Promise<SprintResponse> {
  const mongoOk = await isMongoAvailable();
  const startDate = input.startDate ? new Date(input.startDate) : new Date();
  const endDate = input.endDate ? new Date(input.endDate) : new Date(startDate.getTime() + 14 * 24 * 60 * 60 * 1000);

  if (mongoOk) {
    await connectDB();
    const project = await Project.findById(projectId);
    if (!project) throw new Error('Project not found');

    const sprint = await Sprint.create({
      workspaceId: project.workspaceId,
      projectId: new mongoose.Types.ObjectId(projectId),
      name: input.name.trim(),
      goal: input.goal?.trim() || '',
      status: 'planned',
      startDate,
      endDate,
      totalPoints: 0,
      completedPoints: 0,
      createdBy: new mongoose.Types.ObjectId(userId),
    });

    await emitActivity({
      workspaceId: toId(project.workspaceId),
      projectId,
      actorId: userId,
      verb: 'sprint.created',
      entityType: 'sprint',
      entityId: toId(sprint._id),
      entityTitle: sprint.name,
    });

    return mapSprintDoc(sprint, { totalPoints: 0, completedPoints: 0, taskCount: 0, completedTaskCount: 0 });
  } else {
    const project = devStore.projects.get(projectId);
    if (!project) throw new Error('Project not found');

    const id = `sprint-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date();
    const sprintObj = {
      _id: id,
      id,
      workspaceId: toId(project.workspaceId),
      projectId,
      name: input.name.trim(),
      goal: input.goal?.trim() || '',
      status: 'planned' as SprintStatus,
      startDate,
      endDate,
      totalPoints: 0,
      completedPoints: 0,
      createdBy: userId,
      createdAt: now,
      updatedAt: now,
    };

    devStore.sprints.set(id, sprintObj);

    await emitActivity({
      workspaceId: toId(project.workspaceId),
      projectId,
      actorId: userId,
      verb: 'sprint.created',
      entityType: 'sprint',
      entityId: id,
      entityTitle: sprintObj.name,
    });

    return mapSprintDoc(sprintObj, { totalPoints: 0, completedPoints: 0, taskCount: 0, completedTaskCount: 0 });
  }
}

export async function getProjectSprints(
  projectId: string,
  status?: SprintStatus
): Promise<SprintResponse[]> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const filter: any = { projectId: new mongoose.Types.ObjectId(projectId) };
    if (status) filter.status = status;

    const sprints = await Sprint.find(filter).sort({ startDate: 1, createdAt: 1 }).lean();
    const result: SprintResponse[] = [];

    for (const s of sprints) {
      const summary = await getSprintTasksSummary(toId((s as any)._id));
      result.push(mapSprintDoc(s, summary));
    }

    return result;
  } else {
    const result: SprintResponse[] = [];
    for (const [, s] of devStore.sprints.entries()) {
      if (toId(s.projectId) === projectId) {
        if (!status || s.status === status) {
          const summary = await getSprintTasksSummary(toId(s._id || s.id));
          result.push(mapSprintDoc(s, summary));
        }
      }
    }

    result.sort((a, b) => {
      const timeA = a.startDate ? new Date(a.startDate).getTime() : new Date(a.createdAt).getTime();
      const timeB = b.startDate ? new Date(b.startDate).getTime() : new Date(b.createdAt).getTime();
      return timeA - timeB;
    });

    return result;
  }
}

export async function getSprintById(sprintId: string): Promise<SprintResponse> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sprint = await Sprint.findById(sprintId).lean();
    if (!sprint) throw new Error('Sprint not found');
    const summary = await getSprintTasksSummary(sprintId);
    return mapSprintDoc(sprint, summary);
  } else {
    const sprint = devStore.sprints.get(sprintId);
    if (!sprint) throw new Error('Sprint not found');
    const summary = await getSprintTasksSummary(sprintId);
    return mapSprintDoc(sprint, summary);
  }
}

export async function updateSprint(
  sprintId: string,
  userId: string,
  input: UpdateSprintInput
): Promise<SprintResponse> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sprint = await Sprint.findById(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    if (input.name !== undefined) sprint.name = input.name.trim();
    if (input.goal !== undefined) sprint.goal = input.goal.trim();
    if (input.startDate) sprint.startDate = new Date(input.startDate);
    if (input.endDate) sprint.endDate = new Date(input.endDate);
    if (input.status !== undefined) sprint.status = input.status;

    await sprint.save();
    const summary = await getSprintTasksSummary(sprintId);
    return mapSprintDoc(sprint, summary);
  } else {
    const sprint = devStore.sprints.get(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    if (input.name !== undefined) sprint.name = input.name.trim();
    if (input.goal !== undefined) sprint.goal = input.goal.trim();
    if (input.startDate) sprint.startDate = new Date(input.startDate);
    if (input.endDate) sprint.endDate = new Date(input.endDate);
    if (input.status !== undefined) sprint.status = input.status;
    sprint.updatedAt = new Date();

    devStore.sprints.set(sprintId, sprint);
    const summary = await getSprintTasksSummary(sprintId);
    return mapSprintDoc(sprint, summary);
  }
}

export async function deleteSprint(
  sprintId: string,
  userId: string
): Promise<{ success: boolean }> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sprint = await Sprint.findById(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    // Unassign tasks from sprint before deletion
    await Task.updateMany({ sprintId: new mongoose.Types.ObjectId(sprintId) }, { $set: { sprintId: null } });
    await Sprint.findByIdAndDelete(sprintId);
    return { success: true };
  } else {
    const sprint = devStore.sprints.get(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    for (const [, t] of devStore.tasks.entries()) {
      if (toId(t.sprintId) === sprintId) {
        t.sprintId = null;
        t.updatedAt = new Date();
      }
    }
    devStore.sprints.delete(sprintId);
    return { success: true };
  }
}

export async function startSprint(
  sprintId: string,
  userId: string
): Promise<SprintResponse> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sprint = await Sprint.findById(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    // Ensure no other sprint in the project is currently active
    const activeSprint = await Sprint.findOne({
      projectId: sprint.projectId,
      status: 'active',
      _id: { $ne: sprint._id },
    });
    if (activeSprint) {
      throw new Error(`Sprint "${activeSprint.name}" is currently active. Please complete or cancel it first.`);
    }

    const now = new Date();
    sprint.status = 'active';
    if (!sprint.startDate) sprint.startDate = now;
    if (!sprint.endDate) {
      sprint.endDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    }

    const summary = await getSprintTasksSummary(sprintId);
    sprint.totalPoints = summary.totalPoints;
    sprint.completedPoints = summary.completedPoints;

    // Initial snapshot
    sprint.snapshots = [
      {
        date: now,
        remainingPoints: Math.max(0, summary.totalPoints - summary.completedPoints),
        remainingTasks: Math.max(0, summary.taskCount - summary.completedTaskCount),
        completedPoints: summary.completedPoints,
      },
    ];

    await sprint.save();

    await emitActivity({
      workspaceId: toId(sprint.workspaceId),
      projectId: toId(sprint.projectId),
      actorId: userId,
      verb: 'sprint.started',
      entityType: 'sprint',
      entityId: toId(sprint._id),
      entityTitle: sprint.name,
    });

    return mapSprintDoc(sprint, summary);
  } else {
    const sprint = devStore.sprints.get(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    for (const [, s] of devStore.sprints.entries()) {
      if (toId(s.projectId) === toId(sprint.projectId) && s.status === 'active' && toId(s._id || s.id) !== sprintId) {
        throw new Error(`Sprint "${s.name}" is currently active. Please complete or cancel it first.`);
      }
    }

    const now = new Date();
    sprint.status = 'active';
    if (!sprint.startDate) sprint.startDate = now;
    if (!sprint.endDate) {
      sprint.endDate = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    }

    const summary = await getSprintTasksSummary(sprintId);
    sprint.totalPoints = summary.totalPoints;
    sprint.completedPoints = summary.completedPoints;
    sprint.snapshots = [
      {
        date: now,
        remainingPoints: Math.max(0, summary.totalPoints - summary.completedPoints),
        remainingTasks: Math.max(0, summary.taskCount - summary.completedTaskCount),
        completedPoints: summary.completedPoints,
      },
    ];
    sprint.updatedAt = now;

    devStore.sprints.set(sprintId, sprint);

    await emitActivity({
      workspaceId: toId(sprint.workspaceId || ''),
      projectId: toId(sprint.projectId),
      actorId: userId,
      verb: 'sprint.started',
      entityType: 'sprint',
      entityId: sprintId,
      entityTitle: sprint.name,
    });

    return mapSprintDoc(sprint, summary);
  }
}

export async function completeSprint(
  sprintId: string,
  userId: string,
  input: CompleteSprintInput
): Promise<SprintResponse> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const sprint = await Sprint.findById(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    const summary = await getSprintTasksSummary(sprintId);
    const now = new Date();
    sprint.status = 'completed';
    sprint.completedAt = now;
    sprint.totalPoints = summary.totalPoints;
    sprint.completedPoints = summary.completedPoints;

    await sprint.save();

    // Move incomplete tasks (not 'done' and not 'canceled')
    const destinationSprintId =
      input.moveRemainingTo && input.moveRemainingTo !== 'backlog'
        ? new mongoose.Types.ObjectId(input.moveRemainingTo)
        : null;

    await Task.updateMany(
      {
        sprintId: sprint._id,
        status: { $nin: ['done', 'canceled'] },
      },
      {
        $set: { sprintId: destinationSprintId },
      }
    );

    await emitActivity({
      workspaceId: toId(sprint.workspaceId),
      projectId: toId(sprint.projectId),
      actorId: userId,
      verb: 'sprint.completed',
      entityType: 'sprint',
      entityId: toId(sprint._id),
      entityTitle: sprint.name,
    });

    const finalSummary = await getSprintTasksSummary(sprintId);
    return mapSprintDoc(sprint, finalSummary);
  } else {
    const sprint = devStore.sprints.get(sprintId);
    if (!sprint) throw new Error('Sprint not found');

    const summary = await getSprintTasksSummary(sprintId);
    const now = new Date();
    sprint.status = 'completed';
    sprint.completedAt = now;
    sprint.totalPoints = summary.totalPoints;
    sprint.completedPoints = summary.completedPoints;
    sprint.updatedAt = now;

    const targetSprintId =
      input.moveRemainingTo && input.moveRemainingTo !== 'backlog'
        ? input.moveRemainingTo
        : null;

    for (const [, t] of devStore.tasks.entries()) {
      if (toId(t.sprintId) === sprintId && t.status !== 'done' && t.status !== 'canceled') {
        t.sprintId = targetSprintId;
        t.updatedAt = now;
      }
    }

    devStore.sprints.set(sprintId, sprint);

    await emitActivity({
      workspaceId: toId(sprint.workspaceId || ''),
      projectId: toId(sprint.projectId),
      actorId: userId,
      verb: 'sprint.completed',
      entityType: 'sprint',
      entityId: sprintId,
      entityTitle: sprint.name,
    });

    const finalSummary = await getSprintTasksSummary(sprintId);
    return mapSprintDoc(sprint, finalSummary);
  }
}

export async function addTasksToSprint(
  sprintId: string,
  taskIds: string[]
): Promise<{ addedCount: number }> {
  if (!taskIds.length) return { addedCount: 0 };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const objectIds = taskIds.map((id) => new mongoose.Types.ObjectId(id));
    const res = await Task.updateMany(
      { _id: { $in: objectIds } },
      { $set: { sprintId: new mongoose.Types.ObjectId(sprintId) } }
    );
    return { addedCount: res.modifiedCount };
  } else {
    let count = 0;
    const now = new Date();
    for (const id of taskIds) {
      const task = devStore.tasks.get(id);
      if (task) {
        task.sprintId = sprintId;
        task.updatedAt = now;
        count++;
      }
    }
    return { addedCount: count };
  }
}

export async function removeTasksFromSprint(
  taskIds: string[]
): Promise<{ removedCount: number }> {
  if (!taskIds.length) return { removedCount: 0 };
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const objectIds = taskIds.map((id) => new mongoose.Types.ObjectId(id));
    const res = await Task.updateMany(
      { _id: { $in: objectIds } },
      { $set: { sprintId: null } }
    );
    return { removedCount: res.modifiedCount };
  } else {
    let count = 0;
    const now = new Date();
    for (const id of taskIds) {
      const task = devStore.tasks.get(id);
      if (task) {
        task.sprintId = null;
        task.updatedAt = now;
        count++;
      }
    }
    return { removedCount: count };
  }
}

export async function getSprintBurndown(
  sprintId: string
): Promise<SprintBurndownResponse> {
  const sprint = await getSprintById(sprintId);
  const startDate = sprint.startDate ? new Date(sprint.startDate) : new Date(sprint.createdAt);
  const endDate = sprint.endDate ? new Date(sprint.endDate) : new Date(startDate.getTime() + 14 * 24 * 60 * 60 * 1000);

  const totalDays = Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)));
  const totalPoints = sprint.totalStoryPoints;
  const completedPoints = sprint.completedStoryPoints;
  const remainingPoints = Math.max(0, totalPoints - completedPoints);

  const points: SprintBurndownPoint[] = [];

  const now = new Date();
  const daysElapsed = Math.min(
    totalDays,
    Math.max(0, Math.round((now.getTime() - startDate.getTime()) / (24 * 60 * 60 * 1000)))
  );

  for (let day = 0; day <= totalDays; day++) {
    const curDate = new Date(startDate.getTime() + day * 24 * 60 * 60 * 1000);
    const idealPoints = Math.round(Math.max(0, totalPoints - (totalPoints / totalDays) * day));

    let actualPoints = totalPoints;
    if (day <= daysElapsed) {
      const progressRatio = daysElapsed > 0 ? day / daysElapsed : 0;
      actualPoints = Math.round(totalPoints - (totalPoints - remainingPoints) * progressRatio);
    } else {
      actualPoints = remainingPoints;
    }

    points.push({
      date: curDate.toISOString().split('T')[0],
      dayNumber: day,
      idealPoints,
      actualPoints,
    });
  }

  return {
    sprintId,
    sprintName: sprint.name,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    totalPoints,
    completedPoints,
    remainingPoints,
    points,
  };
}

export async function getProjectVelocity(
  projectId: string
): Promise<ProjectVelocityResponse> {
  const mongoOk = await isMongoAvailable();
  let completedSprints: any[] = [];

  if (mongoOk) {
    await connectDB();
    completedSprints = await Sprint.find({
      projectId: new mongoose.Types.ObjectId(projectId),
      status: 'completed',
    })
      .sort({ completedAt: -1 })
      .limit(6)
      .lean();
  } else {
    for (const [, s] of devStore.sprints.entries()) {
      if (toId(s.projectId) === projectId && s.status === 'completed') {
        completedSprints.push(s);
      }
    }
    completedSprints.sort((a, b) => {
      const timeA = a.completedAt ? new Date(a.completedAt).getTime() : 0;
      const timeB = b.completedAt ? new Date(b.completedAt).getTime() : 0;
      return timeB - timeA;
    });
    completedSprints = completedSprints.slice(0, 6);
  }

  const sprintHistory: SprintVelocityItem[] = [];
  let sumCompleted = 0;

  for (const s of completedSprints) {
    const committed = typeof s.totalPoints === 'number' ? s.totalPoints : 0;
    const completed = typeof s.completedPoints === 'number' ? s.completedPoints : 0;
    sumCompleted += completed;

    sprintHistory.push({
      sprintId: toId(s._id || s.id),
      name: s.name,
      pointsCommitted: committed,
      pointsCompleted: completed,
      completedAt: s.completedAt ? new Date(s.completedAt).toISOString() : new Date().toISOString(),
    });
  }

  const averageVelocity =
    sprintHistory.length > 0 ? Math.round((sumCompleted / sprintHistory.length) * 10) / 10 : 0;

  return {
    projectId,
    averageVelocity,
    sprintHistory,
  };
}
