import mongoose from 'mongoose';
import {
  connectDB,
  Deployment,
  IDeploymentDocument,
  Task,
  Project,
  Repository,
} from '@klyro/db';
import type {
  Deployment as IDeployment,
  CreateDeploymentInput,
  UpdateDeploymentStatusInput,
  TaskDeploymentInfo,
  DeploymentStatus,
  DeploymentEnvironment,
  DeploymentProvider,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import { triggerAutomations } from './automationService';
import { extractTaskKeysFromText } from './vcsService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

// ==========================================
// Deployments Service (§8.1, §8.2)
// ==========================================

export async function createOrUpdateDeployment(
  workspaceId: string,
  input: CreateDeploymentInput,
  userId?: string
): Promise<IDeployment> {
  const mongoOk = await isMongoAvailable();
  const provider = input.provider || 'vercel';
  const environment = input.environment || 'preview';
  const status = input.status || 'ready';

  // Extract task keys from commit message and branch
  const taskKeys = Array.from(
    new Set([
      ...extractTaskKeysFromText(input.commitMessage),
      ...extractTaskKeysFromText(input.branch),
    ])
  );

  let createdDoc: any = null;

  if (mongoOk) {
    await connectDB();
    const wOid = oid(workspaceId);
    const pOid = input.projectId ? oid(input.projectId) : undefined;
    const rOid = input.repositoryId ? oid(input.repositoryId) : undefined;

    const filter = {
      externalId: input.externalId,
      provider,
    };

    const update: any = {
      workspaceId: wOid,
      provider,
      externalId: input.externalId,
      environment,
      status,
      url: input.url,
      name: input.name || '',
      commitSha: input.commitSha || '',
      commitMessage: input.commitMessage || '',
      branch: input.branch || '',
      creator: input.creator || '',
      meta: input.meta || {},
      finishedAt: status === 'ready' || status === 'error' || status === 'canceled' ? new Date() : undefined,
    };

    if (pOid) update.projectId = pOid;
    if (rOid) update.repositoryId = rOid;

    createdDoc = await Deployment.findOneAndUpdate(
      filter,
      {
        $set: update,
        $setOnInsert: {
          startedAt: new Date(),
          createdAt: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();

    // Link deployment to matched tasks by key or commitSha
    if (taskKeys.length > 0 || input.commitSha) {
      const taskFilter: any = { workspaceId: wOid };
      const orClauses: any[] = [];
      if (taskKeys.length > 0) {
        orClauses.push({ key: { $in: taskKeys } });
      }
      if (input.commitSha) {
        orClauses.push({ 'vcsCommits.sha': input.commitSha });
      }
      if (input.branch) {
        orClauses.push({ 'vcsBranches.name': input.branch });
      }
      taskFilter.$or = orClauses;

      const matchingTasks = await Task.find(taskFilter);
      for (const t of matchingTasks) {
        const deploymentItem = {
          id: toId(createdDoc._id),
          provider,
          environment,
          status,
          url: input.url,
          commitSha: input.commitSha,
          branch: input.branch,
          createdAt: new Date(),
          finishedAt: createdDoc.finishedAt,
        };

        (t as any).vcsDeployments = (t as any).vcsDeployments || [];
        const existingIdx = (t as any).vcsDeployments.findIndex(
          (d: any) => d.id === toId(createdDoc._id) || (d.provider === provider && d.commitSha === input.commitSha)
        );
        if (existingIdx >= 0) {
          (t as any).vcsDeployments[existingIdx] = deploymentItem;
        } else {
          (t as any).vcsDeployments.push(deploymentItem);
        }
        await t.save();
      }
    }
  } else {
    // devStore
    let foundId: string | null = null;
    for (const [id, d] of devStore.deployments.entries()) {
      if (d.externalId === input.externalId && d.provider === provider) {
        foundId = id;
        break;
      }
    }

    const id = foundId || `dep-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const now = new Date();
    const existing = foundId ? devStore.deployments.get(foundId) : null;

    createdDoc = {
      _id: id,
      id,
      workspaceId,
      projectId: input.projectId || null,
      repositoryId: input.repositoryId || null,
      provider,
      externalId: input.externalId,
      environment,
      status,
      url: input.url,
      name: input.name || '',
      commitSha: input.commitSha || '',
      commitMessage: input.commitMessage || '',
      branch: input.branch || '',
      creator: input.creator || '',
      meta: input.meta || {},
      startedAt: existing?.startedAt || now,
      finishedAt: status === 'ready' || status === 'error' || status === 'canceled' ? now : undefined,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
    };

    devStore.deployments.set(id, createdDoc);

    // devStore matching tasks
    for (const [, t] of devStore.tasks.entries()) {
      const matchKey = taskKeys.includes(t.key);
      const matchCommit = input.commitSha && (t.vcsCommits || []).some((c: any) => c.sha === input.commitSha);
      const matchBranch = input.branch && (t.vcsBranches || []).some((b: any) => b.name === input.branch);

      if (matchKey || matchCommit || matchBranch) {
        t.vcsDeployments = t.vcsDeployments || [];
        const depItem = {
          id,
          provider,
          environment,
          status,
          url: input.url,
          commitSha: input.commitSha,
          branch: input.branch,
          createdAt: now,
          finishedAt: createdDoc.finishedAt,
        };
        const idx = t.vcsDeployments.findIndex((d: any) => d.id === id);
        if (idx >= 0) {
          t.vcsDeployments[idx] = depItem;
        } else {
          t.vcsDeployments.push(depItem);
        }
        t.updatedAt = now;
      }
    }
  }

  // Trigger automation and activity events
  const triggerType =
    status === 'building'
      ? 'deployment.started'
      : status === 'ready'
      ? 'deployment.succeeded'
      : status === 'error'
      ? 'deployment.failed'
      : null;

  if (triggerType) {
    triggerAutomations({
      type: triggerType as any,
      workspaceId,
      projectId: input.projectId,
      actorId: userId,
      data: {
        deploymentId: toId(createdDoc._id || createdDoc.id),
        environment,
        status,
        url: input.url,
        commitSha: input.commitSha,
        branch: input.branch,
      },
    }).catch(() => {});
  }

  return toJSON(createdDoc);
}

export async function updateDeploymentStatus(
  deploymentId: string,
  input: UpdateDeploymentStatusInput
): Promise<IDeployment | null> {
  const mongoOk = await isMongoAvailable();
  const now = new Date();

  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(deploymentId)) return null;

    const doc = await Deployment.findByIdAndUpdate(
      deploymentId,
      {
        $set: {
          status: input.status,
          ...(input.url ? { url: input.url } : {}),
          ...(input.error ? { 'meta.error': input.error } : {}),
          finishedAt: input.status !== 'building' ? now : undefined,
          updatedAt: now,
        },
      },
      { new: true }
    ).lean();

    if (!doc) return null;

    const triggerType =
      input.status === 'ready'
        ? 'deployment.succeeded'
        : input.status === 'error'
        ? 'deployment.failed'
        : null;

    if (triggerType) {
      triggerAutomations({
        type: triggerType as any,
        workspaceId: toId(doc.workspaceId),
        projectId: doc.projectId ? toId(doc.projectId) : undefined,
        data: {
          deploymentId: toId(doc._id),
          environment: doc.environment,
          status: doc.status,
          url: doc.url,
        },
      }).catch(() => {});
    }

    return toJSON(doc);
  }

  const existing = devStore.deployments.get(deploymentId);
  if (!existing) return null;

  existing.status = input.status;
  if (input.url) existing.url = input.url;
  if (input.error) {
    existing.meta = existing.meta || {};
    existing.meta.error = input.error;
  }
  if (input.status !== 'building') {
    existing.finishedAt = now;
  }
  existing.updatedAt = now;
  devStore.deployments.set(deploymentId, existing);

  return toJSON(existing);
}

export async function getDeployments(filter: {
  workspaceId: string;
  projectId?: string;
  environment?: string;
  status?: string;
  limit?: number;
  skip?: number;
}): Promise<{ deployments: IDeployment[]; totalCount: number }> {
  const mongoOk = await isMongoAvailable();
  const limit = Math.min(filter.limit || 50, 100);
  const skip = filter.skip || 0;

  if (mongoOk) {
    await connectDB();
    const q: any = { workspaceId: oid(filter.workspaceId) };
    if (filter.projectId) q.projectId = oid(filter.projectId);
    if (filter.environment && filter.environment !== 'all') q.environment = filter.environment;
    if (filter.status && filter.status !== 'all') q.status = filter.status;

    const [docs, totalCount] = await Promise.all([
      Deployment.find(q).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Deployment.countDocuments(q),
    ]);

    return {
      deployments: docs.map(toJSON),
      totalCount,
    };
  }

  // devStore
  let list: any[] = [];
  for (const d of devStore.deployments.values()) {
    if (toId(d.workspaceId) !== filter.workspaceId) continue;
    if (filter.projectId && toId(d.projectId) !== filter.projectId) continue;
    if (filter.environment && filter.environment !== 'all' && d.environment !== filter.environment) continue;
    if (filter.status && filter.status !== 'all' && d.status !== filter.status) continue;
    list.push(d);
  }

  list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  const totalCount = list.length;
  const paginated = list.slice(skip, skip + limit).map(toJSON);

  return {
    deployments: paginated,
    totalCount,
  };
}

export async function getDeploymentById(id: string): Promise<IDeployment | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(id)) return null;
    const doc = await Deployment.findById(id).lean();
    return doc ? toJSON(doc) : null;
  }
  const item = devStore.deployments.get(id);
  return item ? toJSON(item) : null;
}

export async function getTaskDeployments(taskId: string): Promise<TaskDeploymentInfo[]> {
  const mongoOk = await isMongoAvailable();
  let task: any = null;

  if (mongoOk) {
    await connectDB();
    if (mongoose.Types.ObjectId.isValid(taskId)) {
      task = await Task.findById(taskId).lean();
    }
    if (!task) {
      task = await Task.findOne({ key: taskId.toUpperCase() }).lean();
    }
  } else {
    task = devStore.tasks.get(taskId);
    if (!task) {
      for (const [, t] of devStore.tasks.entries()) {
        if (t.key === taskId.toUpperCase()) {
          task = t;
          break;
        }
      }
    }
  }

  if (!task) return [];

  const taskKey = task.key || '';
  const taskCommits = (task.vcsCommits || []).map((c: any) => c.sha);
  const taskBranches = (task.vcsBranches || []).map((b: any) => b.name);
  const explicitDeployments: TaskDeploymentInfo[] = (task.vcsDeployments || []).map((d: any) => ({
    id: d.id,
    provider: d.provider,
    environment: d.environment,
    status: d.status,
    url: d.url,
    commitSha: d.commitSha,
    branch: d.branch,
    createdAt: new Date(d.createdAt || Date.now()).toISOString(),
    finishedAt: d.finishedAt ? new Date(d.finishedAt).toISOString() : undefined,
  }));

  // Also query recent deployments that match this task's branch, commitSha, or key
  const matchedDeployments: TaskDeploymentInfo[] = [];

  if (mongoOk) {
    const q: any = { workspaceId: task.workspaceId };
    const orClauses: any[] = [];
    if (taskKey) {
      orClauses.push({ commitMessage: { $regex: taskKey, $options: 'i' } });
      orClauses.push({ branch: { $regex: taskKey, $options: 'i' } });
    }
    if (taskCommits.length > 0) {
      orClauses.push({ commitSha: { $in: taskCommits } });
    }
    if (taskBranches.length > 0) {
      orClauses.push({ branch: { $in: taskBranches } });
    }

    if (orClauses.length > 0) {
      q.$or = orClauses;
      const docs = await Deployment.find(q).sort({ createdAt: -1 }).limit(10).lean();
      for (const d of docs) {
        matchedDeployments.push({
          id: toId(d._id),
          provider: d.provider as DeploymentProvider,
          environment: d.environment as DeploymentEnvironment,
          status: d.status as DeploymentStatus,
          url: d.url,
          commitSha: d.commitSha,
          branch: d.branch,
          createdAt: new Date(d.createdAt).toISOString(),
          finishedAt: d.finishedAt ? new Date(d.finishedAt).toISOString() : undefined,
        });
      }
    }
  } else {
    for (const d of devStore.deployments.values()) {
      if (toId(d.workspaceId) !== toId(task.workspaceId)) continue;
      const keyMatch =
        taskKey &&
        (d.commitMessage?.toLowerCase().includes(taskKey.toLowerCase()) ||
          d.branch?.toLowerCase().includes(taskKey.toLowerCase()));
      const commitMatch = d.commitSha && taskCommits.includes(d.commitSha);
      const branchMatch = d.branch && taskBranches.includes(d.branch);

      if (keyMatch || commitMatch || branchMatch) {
        matchedDeployments.push({
          id: toId(d.id || d._id),
          provider: d.provider,
          environment: d.environment,
          status: d.status,
          url: d.url,
          commitSha: d.commitSha,
          branch: d.branch,
          createdAt: new Date(d.createdAt).toISOString(),
          finishedAt: d.finishedAt ? new Date(d.finishedAt).toISOString() : undefined,
        });
      }
    }
  }

  // Merge and deduplicate by id
  const map = new Map<string, TaskDeploymentInfo>();
  for (const item of [...explicitDeployments, ...matchedDeployments]) {
    map.set(item.id, item);
  }

  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

/**
 * Handles incoming Vercel webhook events (§8.1, §8.2).
 */
export async function handleVercelWebhook(payload: any): Promise<{
  processed: boolean;
  deploymentId?: string;
  error?: string;
}> {
  try {
    const deploymentObj = payload?.deployment || payload;
    const externalId = deploymentObj?.id || payload?.id;
    if (!externalId) {
      return { processed: false, error: 'Missing deployment external ID' };
    }

    const type = payload?.type || 'deployment.created';
    let status: DeploymentStatus = 'ready';
    if (type.includes('created') || type.includes('building')) {
      status = 'building';
    } else if (type.includes('error') || type.includes('failed')) {
      status = 'error';
    } else if (type.includes('canceled')) {
      status = 'canceled';
    } else if (type.includes('succeeded') || type.includes('ready')) {
      status = 'ready';
    }

    const rawUrl = deploymentObj?.url || payload?.url || '';
    const cleanUrl = rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`;
    const target = deploymentObj?.target || payload?.target;
    const environment: DeploymentEnvironment = target === 'production' ? 'production' : 'preview';

    const commitSha =
      deploymentObj?.meta?.githubCommitSha ||
      deploymentObj?.meta?.gitlabCommitSha ||
      payload?.meta?.githubCommitSha ||
      '';
    const commitMessage =
      deploymentObj?.meta?.githubCommitMessage ||
      payload?.meta?.githubCommitMessage ||
      '';
    const branch =
      deploymentObj?.meta?.githubCommitRef ||
      payload?.meta?.githubCommitRef ||
      '';
    const creator =
      deploymentObj?.creator?.username ||
      deploymentObj?.creator?.name ||
      payload?.creator?.username ||
      '';
    const name = deploymentObj?.name || payload?.name || 'Project Deployment';

    // Find workspace or project to associate
    let workspaceId = payload?.workspaceId || '';
    let projectId = payload?.projectId || '';

    const mongoOk = await isMongoAvailable();
    if (!workspaceId && mongoOk) {
      await connectDB();
      // Try to find project by repository full name if present
      const repoFullName = deploymentObj?.meta?.githubRepo || payload?.meta?.githubRepo;
      if (repoFullName) {
        const repo = await Repository.findOne({ fullName: repoFullName.toLowerCase() }).lean();
        if (repo) {
          workspaceId = toId(repo.workspaceId);
          projectId = toId(repo.projectId);
        }
      }
      if (!workspaceId) {
        // Fallback to first available workspace
        const firstProj = await Project.findOne({}).lean();
        if (firstProj) {
          workspaceId = toId(firstProj.workspaceId);
          projectId = toId(firstProj._id);
        }
      }
    } else if (!workspaceId) {
      for (const p of devStore.projects.values()) {
        workspaceId = toId(p.workspaceId);
        projectId = toId(p._id || p.id);
        break;
      }
    }

    if (!workspaceId) {
      workspaceId = 'default-workspace';
    }

    const deployment = await createOrUpdateDeployment(workspaceId, {
      workspaceId,
      projectId: projectId || undefined,
      provider: 'vercel',
      externalId,
      environment,
      status,
      url: cleanUrl,
      name,
      commitSha,
      commitMessage,
      branch,
      creator,
      meta: payload,
    });

    return {
      processed: true,
      deploymentId: deployment.id,
    };
  } catch (err: any) {
    return {
      processed: false,
      error: err.message,
    };
  }
}
