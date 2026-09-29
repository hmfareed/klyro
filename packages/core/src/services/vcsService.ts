import mongoose from 'mongoose';
import { connectDB, Task, Project } from '@klyro/db';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { emitActivity } from './activityService';
import {
  TaskVcsResponse,
  TaskBranchInfo,
  TaskPullRequestInfo,
  TaskCommitInfo,
} from '@klyro/types';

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

  return {
    taskId: toId(task._id || task.id),
    taskKey,
    taskTitle,
    suggestedBranch,
    gitCommand,
    branches,
    pullRequests,
    commits,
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
