import mongoose from 'mongoose';
import { connectDB, Task, Project, Repository } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import { triggerAutomations } from './automationService';
import {
  TaskVcsResponse,
  TaskBranchInfo,
  TaskPullRequestInfo,
  TaskCommitInfo,
  TaskDeploymentInfo,
} from '@klyro/types';
import { getTaskDeployments } from './deploymentService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 40);
}

export function generateSuggestedBranchName(taskKey: string, taskTitle: string): string {
  const cleanTitle = slugify(taskTitle);
  return `feature/${taskKey.toLowerCase()}-${cleanTitle}`;
}

export async function getTaskVcsInfo(taskId: string): Promise<TaskVcsResponse> {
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

  if (!task) throw new Error('Task not found');

  const taskKey = task.key || 'TASK-1';
  const taskTitle = task.title || 'Task';
  const suggestedBranch = generateSuggestedBranchName(taskKey, taskTitle);
  const gitCommand = `git checkout -b ${suggestedBranch}`;

  const branches: TaskBranchInfo[] = (task.vcsBranches || []).map((b: any) => ({
    name: b.name,
    url: b.url,
    createdAt: new Date(b.createdAt || Date.now()).toISOString(),
  }));

  const pullRequests: TaskPullRequestInfo[] = (task.vcsPullRequests || []).map((pr: any) => ({
    id: pr.id,
    number: pr.number,
    title: pr.title,
    url: pr.url,
    state: pr.state || 'open',
    checksStatus: pr.checksStatus || 'pending',
    branch: pr.branch,
    createdAt: new Date(pr.createdAt || Date.now()).toISOString(),
    mergedAt: pr.mergedAt ? new Date(pr.mergedAt).toISOString() : undefined,
  }));

  const commits: TaskCommitInfo[] = (task.vcsCommits || []).map((c: any) => ({
    sha: c.sha,
    message: c.message,
    author: c.author,
    url: c.url,
    timestamp: new Date(c.timestamp || Date.now()).toISOString(),
  }));

  const deployments = await getTaskDeployments(toId(task._id || task.id)).catch(() => []);

  return {
    taskId: toId(task._id || task.id),
    taskKey,
    taskTitle,
    suggestedBranch,
    gitCommand,
    branches,
    pullRequests,
    commits,
    deployments,
  };
}

export function extractTaskKeysFromText(text?: string | null): string[] {
  if (!text) return [];
  const regex = /\b([A-Z]{2,10}-\d+)\b/g;
  const matches = text.match(regex);
  return matches ? Array.from(new Set(matches.map((m) => m.toUpperCase()))) : [];
}

export function isCloseTaskIntent(text?: string | null, taskKey?: string): boolean {
  if (!text) return false;
  const lower = text.toLowerCase();
  const key = taskKey ? taskKey.toLowerCase() : '';
  const patterns = [
    `fixes ${key}`,
    `fixed ${key}`,
    `fix ${key}`,
    `closes ${key}`,
    `closed ${key}`,
    `close ${key}`,
    `resolves ${key}`,
    `resolved ${key}`,
    `resolve ${key}`,
  ];
  return patterns.some((p) => lower.includes(p));
}

export async function handleGitHubWebhook(
  event: string,
  payload: any
): Promise<{ processedTasks: string[] }> {
  const processedKeys = new Set<string>();
  const mongoOk = await isMongoAvailable();

  if (event === 'pull_request') {
    const pr = payload.pull_request;
    if (!pr) return { processedTasks: [] };

    const branchName = pr.head?.ref || '';
    const prTitle = pr.title || '';
    const prBody = pr.body || '';

    const textToSearch = `${branchName} ${prTitle} ${prBody}`;
    const taskKeys = extractTaskKeysFromText(textToSearch);

    for (const key of taskKeys) {
      processedKeys.add(key);

      const prItem = {
        id: String(pr.id),
        number: pr.number,
        title: pr.title,
        url: pr.html_url,
        state: pr.merged ? ('merged' as const) : pr.state === 'closed' ? ('closed' as const) : ('open' as const),
        checksStatus: 'pending' as const,
        branch: branchName,
        createdAt: new Date(pr.created_at || Date.now()),
        mergedAt: pr.merged_at ? new Date(pr.merged_at) : undefined,
      };

      if (mongoOk) {
        await connectDB();
        const task = await Task.findOne({ key });
        if (task) {
          // Update or append PR
          task.vcsPullRequests = task.vcsPullRequests || [];
          const existingIdx = task.vcsPullRequests.findIndex((p: any) => p.id === String(pr.id));
          if (existingIdx >= 0) {
            task.vcsPullRequests[existingIdx] = prItem;
          } else {
            task.vcsPullRequests.push(prItem);
          }

          // Auto-transition to in_progress if open and task is todo
          if (pr.state === 'open' && (task.status === 'todo' || task.status === 'backlog')) {
            task.status = 'in_progress';
          }

          // Auto-close if merged and fix intent was expressed
          if (pr.merged && isCloseTaskIntent(textToSearch, key)) {
            task.status = 'done';
            task.completedAt = new Date();
            await emitActivity({
              workspaceId: toId(task.workspaceId),
              projectId: task.projectId ? toId(task.projectId) : undefined,
              actorId: toId(task.ownerId),
              verb: 'task.completed',
              entityType: 'task',
              entityId: toId(task._id),
              entityTitle: task.title,
              meta: { reason: `Auto-closed via merged PR #${pr.number}` },
            });
          }

          await task.save();

          const prEventType = pr.merged
            ? 'github.pr.merged'
            : pr.state === 'closed'
            ? 'github.pr.closed'
            : 'github.pr.opened';

          triggerAutomations({
            type: prEventType,
            workspaceId: toId(task.workspaceId),
            projectId: task.projectId ? toId(task.projectId) : undefined,
            actorId: toId(task.ownerId),
            data: {
              taskId: toId(task._id),
              task,
              pr,
            },
          }).catch(() => {});
        }
      } else {
        // devStore
        for (const [, task] of devStore.tasks.entries()) {
          if (task.key === key) {
            task.vcsPullRequests = task.vcsPullRequests || [];
            const idx = task.vcsPullRequests.findIndex((p: any) => p.id === String(pr.id));
            if (idx >= 0) {
              task.vcsPullRequests[idx] = prItem;
            } else {
              task.vcsPullRequests.push(prItem);
            }

            if (pr.state === 'open' && (task.status === 'todo' || task.status === 'backlog')) {
              task.status = 'in_progress';
            }

            if (pr.merged && isCloseTaskIntent(textToSearch, key)) {
              task.status = 'done';
              task.completedAt = new Date();
            }
            task.updatedAt = new Date();

            const prEventType = pr.merged
              ? 'github.pr.merged'
              : pr.state === 'closed'
              ? 'github.pr.closed'
              : 'github.pr.opened';

            triggerAutomations({
              type: prEventType,
              workspaceId: toId(task.workspaceId),
              projectId: task.projectId ? toId(task.projectId) : undefined,
              actorId: toId(task.ownerId),
              data: {
                taskId: toId(task._id || task.id),
                task,
                pr,
              },
            }).catch(() => {});
          }
        }
      }
    }
  } else if (event === 'push') {
    const commits = payload.commits || [];
    for (const c of commits) {
      const taskKeys = extractTaskKeysFromText(c.message);
      for (const key of taskKeys) {
        processedKeys.add(key);

        const commitItem = {
          sha: c.id?.slice(0, 7) || 'unknown',
          message: c.message,
          author: c.author?.name || 'Developer',
          url: c.url,
          timestamp: new Date(c.timestamp || Date.now()),
        };

        if (mongoOk) {
          await connectDB();
          const task = await Task.findOne({ key });
          if (task) {
            task.vcsCommits = task.vcsCommits || [];
            if (!task.vcsCommits.some((item: any) => item.sha === commitItem.sha)) {
              task.vcsCommits.push(commitItem);
            }

            if (isCloseTaskIntent(c.message, key) && task.status !== 'done') {
              task.status = 'done';
              task.completedAt = new Date();
              await emitActivity({
                workspaceId: toId(task.workspaceId),
                projectId: task.projectId ? toId(task.projectId) : undefined,
                actorId: toId(task.ownerId),
                verb: 'task.completed',
                entityType: 'task',
                entityId: toId(task._id),
                entityTitle: task.title,
                meta: { reason: `Auto-closed via commit ${commitItem.sha}` },
              });
            }

            await task.save();
          }
        } else {
          for (const [, task] of devStore.tasks.entries()) {
            if (task.key === key) {
              task.vcsCommits = task.vcsCommits || [];
              if (!task.vcsCommits.some((item: any) => item.sha === commitItem.sha)) {
                task.vcsCommits.push(commitItem);
              }
              if (isCloseTaskIntent(c.message, key)) {
                task.status = 'done';
                task.completedAt = new Date();
              }
              task.updatedAt = new Date();
            }
          }
        }
      }
    }
  }

  return { processedTasks: Array.from(processedKeys) };
}

// ==========================================
// Repository Management & Project Activity (§1.4, §1.10)
// ==========================================

export interface LinkRepositoryInput {
  fullName: string;
  name?: string;
  description?: string;
  defaultBranch?: string;
  htmlUrl?: string;
  cloneUrl?: string;
  isPrivate?: boolean;
}

export async function linkProjectRepository(
  projectId: string,
  input: LinkRepositoryInput,
  userId?: string
) {
  const parts = input.fullName.split('/');
  const ownerName = parts[0] || 'owner';
  const name = parts[1] || input.fullName;
  const htmlUrl = input.htmlUrl || `https://github.com/${input.fullName}`;
  const externalId = `gh-${Date.now()}`;

  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const pOid = new mongoose.Types.ObjectId(projectId);
    const project = await Project.findById(pOid).select('workspaceId name').lean();

    const repo = await Repository.findOneAndUpdate(
      { projectId: pOid, fullName: input.fullName.toLowerCase() },
      {
        $set: {
          workspaceId: (project as any)?.workspaceId,
          organizationId: (project as any)?.organizationId,
          provider: 'github',
          externalId,
          name,
          fullName: input.fullName.toLowerCase(),
          description: input.description || '',
          defaultBranch: input.defaultBranch || 'main',
          htmlUrl,
          cloneUrl: input.cloneUrl || `${htmlUrl}.git`,
          isPrivate: !!input.isPrivate,
          ownerName,
          syncedAt: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();

    return toJSON(repo);
  }

  // devStore
  const repoId = `repo-${Date.now()}`;
  const repoObj = {
    _id: repoId,
    id: repoId,
    projectId,
    provider: 'github',
    externalId,
    name,
    fullName: input.fullName.toLowerCase(),
    description: input.description || '',
    defaultBranch: input.defaultBranch || 'main',
    htmlUrl,
    cloneUrl: input.cloneUrl || `${htmlUrl}.git`,
    isPrivate: !!input.isPrivate,
    ownerName,
    syncedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  devStore.repositories.set(repoId, repoObj);
  return toJSON(repoObj);
}

export async function getProjectRepositories(projectId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(projectId)) return [];
    const repos = await Repository.find({ projectId: new mongoose.Types.ObjectId(projectId) }).lean();
    return repos.map(toJSON);
  }

  const list: any[] = [];
  for (const r of devStore.repositories.values()) {
    if (r.projectId === projectId) list.push(r);
  }
  return list.map(toJSON);
}

export async function unlinkProjectRepository(projectId: string, repoId: string) {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Repository.deleteOne({
      _id: mongoose.Types.ObjectId.isValid(repoId) ? new mongoose.Types.ObjectId(repoId) : undefined,
      projectId: new mongoose.Types.ObjectId(projectId),
    });
    return { success: true };
  }

  devStore.repositories.delete(repoId);
  return { success: true };
}

export async function addBranchToTask(taskId: string, branch: { name: string; url?: string }) {
  const mongoOk = await isMongoAvailable();
  const branchItem = {
    name: branch.name,
    url: branch.url || '',
    createdAt: new Date(),
  };

  if (mongoOk) {
    await connectDB();
    await Task.updateOne({ _id: taskId }, { $push: { vcsBranches: branchItem } });
    return branchItem;
  }

  const task = devStore.tasks.get(taskId);
  if (task) {
    task.vcsBranches = task.vcsBranches || [];
    task.vcsBranches.push(branchItem);
    devStore.tasks.set(taskId, { ...task, updatedAt: new Date() });
  }
  return branchItem;
}

export async function addPullRequestToTask(
  taskId: string,
  pr: {
    number: number;
    title: string;
    url: string;
    state?: 'open' | 'closed' | 'merged';
    checksStatus?: 'pending' | 'success' | 'failure';
    branch: string;
  }
) {
  const mongoOk = await isMongoAvailable();
  const prItem = {
    id: `pr-${pr.number}`,
    number: pr.number,
    title: pr.title,
    url: pr.url,
    state: pr.state || 'open',
    checksStatus: pr.checksStatus || 'pending',
    branch: pr.branch,
    createdAt: new Date(),
  };

  if (mongoOk) {
    await connectDB();
    await Task.updateOne({ _id: taskId }, { $push: { vcsPullRequests: prItem } });
    return prItem;
  }

  const task = devStore.tasks.get(taskId);
  if (task) {
    task.vcsPullRequests = task.vcsPullRequests || [];
    task.vcsPullRequests.push(prItem);
    devStore.tasks.set(taskId, { ...task, updatedAt: new Date() });
  }
  return prItem;
}

export async function getProjectVcsActivity(projectId: string) {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const tasks = await Task.find({
      projectId: new mongoose.Types.ObjectId(projectId),
      trashedAt: null,
      $or: [
        { 'vcsPullRequests.0': { $exists: true } },
        { 'vcsBranches.0': { $exists: true } },
        { 'vcsCommits.0': { $exists: true } },
      ],
    })
      .select('id key title vcsPullRequests vcsBranches vcsCommits')
      .lean();

    const pullRequests: any[] = [];
    const branches: any[] = [];
    const commits: any[] = [];

    for (const t of tasks) {
      const taskSummary = { id: toId(t._id || (t as any).id), key: t.key, title: t.title };
      for (const pr of (t as any).vcsPullRequests || []) {
        pullRequests.push({ ...pr, task: taskSummary });
      }
      for (const b of t.vcsBranches || []) {
        branches.push({ ...b, task: taskSummary });
      }
      for (const c of t.vcsCommits || []) {
        commits.push({ ...c, task: taskSummary });
      }
    }

    return {
      pullRequests: pullRequests.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      branches: branches.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      ),
      commits: commits.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    };
  }

  const pullRequests: any[] = [];
  const branches: any[] = [];
  const commits: any[] = [];

  for (const t of devStore.tasks.values()) {
    if (t.projectId === projectId && !t.trashedAt) {
      const taskSummary = { id: toId(t._id || t.id), key: t.key, title: t.title };
      for (const pr of t.vcsPullRequests || []) {
        pullRequests.push({ ...pr, task: taskSummary });
      }
      for (const b of t.vcsBranches || []) {
        branches.push({ ...b, task: taskSummary });
      }
      for (const c of t.vcsCommits || []) {
        commits.push({ ...c, task: taskSummary });
      }
    }
  }

  return {
    pullRequests: pullRequests.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    branches: branches.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    commits: commits.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    ),
  };
}

