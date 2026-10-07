import mongoose from 'mongoose';
import { connectDB, SlackIntegration, Workspace, Project, User } from '@klyro/db';
import {
  SlackIntegrationConfig,
  SaveSlackConfigInput,
  SlackSlashCommandPayload,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';

function toId(v: any): string {
  return v?.toString?.() ?? String(v || '');
}

const DEFAULT_APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://klyro.app';

// ==========================================
// Config Management (§10)
// ==========================================

export async function getSlackIntegration(
  workspaceId: string,
  projectId?: string | null
): Promise<SlackIntegrationConfig | null> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (projectId) {
      query.projectId = new mongoose.Types.ObjectId(projectId);
    } else {
      query.$or = [{ projectId: { $exists: false } }, { projectId: null }];
    }
    const doc = await SlackIntegration.findOne(query).lean();
    if (!doc) return null;
    return {
      id: toId(doc._id),
      workspaceId: toId(doc.workspaceId),
      projectId: doc.projectId ? toId(doc.projectId) : null,
      webhookUrl: doc.webhookUrl,
      channel: doc.channel || '#general',
      enabled: doc.enabled ?? true,
      notifyOnTaskCreated: doc.notifyOnTaskCreated ?? true,
      notifyOnTaskCompleted: doc.notifyOnTaskCompleted ?? true,
      notifyOnMeetingStarted: doc.notifyOnMeetingStarted ?? true,
      notifyOnDeploymentFailed: doc.notifyOnDeploymentFailed ?? true,
      botToken: doc.botToken || null,
      signingSecret: doc.signingSecret || null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  // devStore fallback
  for (const item of devStore.slackIntegrations.values()) {
    if (item.workspaceId === workspaceId) {
      if (projectId && item.projectId === projectId) return toJSON(item);
      if (!projectId && !item.projectId) return toJSON(item);
    }
  }
  return null;
}

export async function saveSlackIntegration(
  workspaceId: string,
  input: SaveSlackConfigInput,
  userId?: string
): Promise<SlackIntegrationConfig> {
  const mongoOk = await isMongoAvailable();
  const now = new Date();

  if (mongoOk) {
    await connectDB();
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (input.projectId) {
      query.projectId = new mongoose.Types.ObjectId(input.projectId);
    } else {
      query.$or = [{ projectId: { $exists: false } }, { projectId: null }];
    }

    const update: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : undefined,
      webhookUrl: input.webhookUrl.trim(),
      channel: input.channel?.trim() || '#general',
      enabled: input.enabled ?? true,
      notifyOnTaskCreated: input.notifyOnTaskCreated ?? true,
      notifyOnTaskCompleted: input.notifyOnTaskCompleted ?? true,
      notifyOnMeetingStarted: input.notifyOnMeetingStarted ?? true,
      notifyOnDeploymentFailed: input.notifyOnDeploymentFailed ?? true,
      botToken: input.botToken?.trim() || undefined,
      signingSecret: input.signingSecret?.trim() || undefined,
    };

    const doc = await SlackIntegration.findOneAndUpdate(
      query,
      { $set: update },
      { upsert: true, returnDocument: 'after' }
    ).lean();

    return {
      id: toId(doc._id),
      workspaceId: toId(doc.workspaceId),
      projectId: doc.projectId ? toId(doc.projectId) : null,
      webhookUrl: doc.webhookUrl,
      channel: doc.channel,
      enabled: doc.enabled,
      notifyOnTaskCreated: doc.notifyOnTaskCreated,
      notifyOnTaskCompleted: doc.notifyOnTaskCompleted,
      notifyOnMeetingStarted: doc.notifyOnMeetingStarted,
      notifyOnDeploymentFailed: doc.notifyOnDeploymentFailed,
      botToken: doc.botToken || null,
      signingSecret: doc.signingSecret || null,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  // devStore fallback
  const existingKey = Array.from(devStore.slackIntegrations.entries()).find(
    ([_, v]) => v.workspaceId === workspaceId && (input.projectId ? v.projectId === input.projectId : !v.projectId)
  )?.[0];

  const integrationId = existingKey || `slack-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const record: any = {
    id: integrationId,
    _id: integrationId,
    workspaceId,
    projectId: input.projectId || null,
    webhookUrl: input.webhookUrl.trim(),
    channel: input.channel?.trim() || '#general',
    enabled: input.enabled ?? true,
    notifyOnTaskCreated: input.notifyOnTaskCreated ?? true,
    notifyOnTaskCompleted: input.notifyOnTaskCompleted ?? true,
    notifyOnMeetingStarted: input.notifyOnMeetingStarted ?? true,
    notifyOnDeploymentFailed: input.notifyOnDeploymentFailed ?? true,
    botToken: input.botToken?.trim() || null,
    signingSecret: input.signingSecret?.trim() || null,
    createdAt: now,
    updatedAt: now,
  };

  devStore.slackIntegrations.set(integrationId, record);
  return toJSON(record);
}

export async function deleteSlackIntegration(
  workspaceId: string,
  projectId?: string | null
): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    const query: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (projectId) {
      query.projectId = new mongoose.Types.ObjectId(projectId);
    } else {
      query.$or = [{ projectId: { $exists: false } }, { projectId: null }];
    }
    const res = await SlackIntegration.deleteOne(query);
    return res.deletedCount > 0;
  }

  for (const [key, item] of devStore.slackIntegrations.entries()) {
    if (item.workspaceId === workspaceId) {
      if (projectId && item.projectId === projectId) {
        devStore.slackIntegrations.delete(key);
        return true;
      }
      if (!projectId && !item.projectId) {
        devStore.slackIntegrations.delete(key);
        return true;
      }
    }
  }
  return false;
}

// ==========================================
// Webhook Dispatcher (§10)
// ==========================================

export async function sendSlackWebhook(webhookUrl: string, payload: any): Promise<{ ok: boolean; status: number; text: string }> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000); // 6s timeout

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timeout);

    const text = await res.text().catch(() => '');
    return { ok: res.ok, status: res.status, text };
  } catch (err: any) {
    return { ok: false, status: 500, text: err.message || 'Network error' };
  }
}

// ==========================================
// Block Kit Builders (§10)
// ==========================================

export function formatTaskCreatedBlocks(task: any, workspaceName?: string, projectName?: string, appUrl = DEFAULT_APP_URL) {
  const taskKey = task.key || (task.number ? `KT-${task.number}` : 'TASK');
  const taskUrl = `${appUrl}/tasks/${task.id || task._id}`;
  const priorityEmoji =
    task.priority === 'urgent' ? '🔴' : task.priority === 'high' ? '🟠' : task.priority === 'medium' ? '🟡' : '⚪';

  return {
    text: `🎯 New Task: [${taskKey}] ${task.title}`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🎯 New Klyro Task Created',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*<${taskUrl}|${taskKey}: ${task.title}>*\n${task.description ? task.description.slice(0, 150) + (task.description.length > 150 ? '…' : '') : '_No description provided._'}`,
        },
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Status:*\n\`${task.status || 'todo'}\``,
          },
          {
            type: 'mrkdwn',
            text: `*Priority:*\n${priorityEmoji} ${task.priority || 'medium'}`,
          },
          ...(projectName
            ? [
                {
                  type: 'mrkdwn',
                  text: `*Project:*\n${projectName}`,
                },
              ]
            : []),
          ...(workspaceName
            ? [
                {
                  type: 'mrkdwn',
                  text: `*Workspace:*\n${workspaceName}`,
                },
              ]
            : []),
        ],
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: 'Open in Klyro',
              emoji: true,
            },
            url: taskUrl,
            style: 'primary',
          },
        ],
      },
    ],
  };
}

export function formatTaskCompletedBlocks(task: any, workspaceName?: string, projectName?: string, appUrl = DEFAULT_APP_URL) {
  const taskKey = task.key || (task.number ? `KT-${task.number}` : 'TASK');
  const taskUrl = `${appUrl}/tasks/${task.id || task._id}`;

  return {
    text: `✅ Task Completed: [${taskKey}] ${task.title}`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '✅ Task Completed in Klyro',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*<${taskUrl}|${taskKey}: ${task.title}>*\nAll criteria satisfied and marked as done.`,
        },
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Project:*\n${projectName || 'General'}`,
          },
          {
            type: 'mrkdwn',
            text: `*Completed At:*\n${new Date().toLocaleTimeString()}`,
          },
        ],
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: 'View Completed Task',
              emoji: true,
            },
            url: taskUrl,
          },
        ],
      },
    ],
  };
}

export function formatMeetingStartedBlocks(meeting: any, workspaceName?: string, appUrl = DEFAULT_APP_URL) {
  const meetingUrl = `${appUrl}/meetings/${meeting.id || meeting._id}`;

  return {
    text: `📹 Klyro Meeting Live: ${meeting.title || 'Video Meeting'}`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '📹 Klyro Meeting Live Now',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `*<${meetingUrl}|${meeting.title || 'Live Team Meeting'}>*\nA native Klyro video meeting room has just started. Join using the link below:`,
        },
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Room Name:*\n\`${meeting.roomName || 'klyro-room'}\``,
          },
          {
            type: 'mrkdwn',
            text: `*Workspace:*\n${workspaceName || 'Klyro Team'}`,
          },
        ],
      },
      {
        type: 'actions',
        elements: [
          {
            type: 'button',
            text: {
              type: 'plain_text',
              text: 'Join Meeting Room',
              emoji: true,
            },
            url: meetingUrl,
            style: 'primary',
          },
        ],
      },
    ],
  };
}

export function formatDeploymentFailedBlocks(deployment: any, projectName?: string, appUrl = DEFAULT_APP_URL) {
  return {
    text: `🚨 Deployment Failed for ${projectName || 'Project'}`,
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '🚨 Deployment Failed',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `Deployment for *${projectName || 'Klyro Project'}* encountered an error during build/deploy.`,
        },
      },
      {
        type: 'section',
        fields: [
          {
            type: 'mrkdwn',
            text: `*Environment:*\n\`${deployment.environment || 'production'}\``,
          },
          {
            type: 'mrkdwn',
            text: `*Branch:*\n\`${deployment.branch || 'main'}\``,
          },
          ...(deployment.commitSha
            ? [
                {
                  type: 'mrkdwn',
                  text: `*Commit SHA:*\n\`${String(deployment.commitSha).slice(0, 7)}\``,
                },
              ]
            : []),
          ...(deployment.error
            ? [
                {
                  type: 'mrkdwn',
                  text: `*Error Message:*\n\`${String(deployment.error).slice(0, 80)}\``,
                },
              ]
            : []),
        ],
      },
    ],
  };
}

export function formatTestBlocks(workspaceName?: string) {
  return {
    text: '⚡ Klyro Slack Integration Connected Successfully!',
    blocks: [
      {
        type: 'header',
        text: {
          type: 'plain_text',
          text: '⚡ Klyro Slack Integration Connected!',
          emoji: true,
        },
      },
      {
        type: 'section',
        text: {
          type: 'mrkdwn',
          text: `This test notification confirms that your Slack incoming webhook is active and connected to *${workspaceName || 'Klyro'}*.\n\nYou will receive real-time updates for new tasks, meeting starts, and CI/CD deployment alerts.`,
        },
      },
      {
        type: 'context',
        elements: [
          {
            type: 'mrkdwn',
            text: `Delivered by *Klyro Enterprise Automation Engine* • ${new Date().toLocaleTimeString()}`,
          },
        ],
      },
    ],
  };
}

// ==========================================
// Automatic Event Notifier (§10)
// ==========================================

export async function notifySlackIfEnabled(
  event: 'task.created' | 'task.completed' | 'meeting.started' | 'deployment.failed',
  data: any
): Promise<boolean> {
  try {
    const workspaceId = data.workspaceId || data.task?.workspaceId;
    if (!workspaceId) return false;

    const projectId = data.projectId || data.task?.projectId;

    // Check project-specific config first, then fallback to workspace-level
    let config = projectId ? await getSlackIntegration(workspaceId, projectId) : null;
    if (!config) {
      config = await getSlackIntegration(workspaceId, null);
    }

    if (!config || !config.enabled || !config.webhookUrl) {
      return false;
    }

    let payload: any = null;

    if (event === 'task.created' && config.notifyOnTaskCreated) {
      payload = formatTaskCreatedBlocks(data.task || data, data.workspaceName, data.projectName);
    } else if (event === 'task.completed' && config.notifyOnTaskCompleted) {
      payload = formatTaskCompletedBlocks(data.task || data, data.workspaceName, data.projectName);
    } else if (event === 'meeting.started' && config.notifyOnMeetingStarted) {
      payload = formatMeetingStartedBlocks(data.meeting || data, data.workspaceName);
    } else if (event === 'deployment.failed' && config.notifyOnDeploymentFailed) {
      payload = formatDeploymentFailedBlocks(data.deployment || data, data.projectName);
    }

    if (!payload) return false;

    // Fire and forget
    const result = await sendSlackWebhook(config.webhookUrl, payload);
    return result.ok;
  } catch (err) {
    console.warn('[SlackIntegration] Error notifying Slack:', err);
    return false;
  }
}

export async function sendTestSlackNotification(
  workspaceId: string,
  projectId?: string | null
): Promise<{ success: boolean; message: string }> {
  const config = await getSlackIntegration(workspaceId, projectId);
  if (!config || !config.webhookUrl) {
    throw new Error('Slack integration is not configured or missing Webhook URL');
  }

  const payload = formatTestBlocks(config.channel);
  const result = await sendSlackWebhook(config.webhookUrl, payload);

  if (!result.ok) {
    throw new Error(`Slack responded with status ${result.status}: ${result.text || 'Webhook delivery failed'}`);
  }

  return { success: true, message: 'Test notification delivered successfully to Slack!' };
}

// ==========================================
// Slash Commands Handler (§10)
// ==========================================

export async function handleSlackSlashCommand(
  payload: SlackSlashCommandPayload,
  workspaceId: string,
  fallbackUserId?: string
): Promise<any> {
  const text = (payload.text || '').trim();

  // /klyro help
  if (!text || text === 'help') {
    return {
      response_type: 'ephemeral',
      text: '🤖 *Klyro Slack Commands:*\n• `/klyro create <Task Title>` - Create a new task in Klyro\n• `/klyro create <Task Title> !high` - Create with high priority\n• `/klyro status` - View workspace overview',
    };
  }

  // /klyro create <Title>
  if (text.startsWith('create ')) {
    const rawTitle = text.slice(7).trim();
    if (!rawTitle) {
      return {
        response_type: 'ephemeral',
        text: '❌ Please specify a title: `/klyro create My Task Title`',
      };
    }

    let priority: 'low' | 'medium' | 'high' | 'urgent' = 'medium';
    let cleanTitle = rawTitle;

    if (rawTitle.includes('!urgent') || rawTitle.includes('p:urgent')) {
      priority = 'urgent';
      cleanTitle = rawTitle.replace(/!urgent|p:urgent/g, '').trim();
    } else if (rawTitle.includes('!high') || rawTitle.includes('p:high')) {
      priority = 'high';
      cleanTitle = rawTitle.replace(/!high|p:high/g, '').trim();
    } else if (rawTitle.includes('!low') || rawTitle.includes('p:low')) {
      priority = 'low';
      cleanTitle = rawTitle.replace(/!low|p:low/g, '').trim();
    }

    const { createTask } = await import('./taskService');
    const createdTask = await createTask(
      null,
      workspaceId,
      fallbackUserId || 'system-slack-user',
      {
        title: cleanTitle,
        description: `Created from Slack by @${payload.user_name || 'user'} in #${payload.channel_name || 'general'}`,
        priority,
        status: 'todo',
      }
    );

    const taskKey = createdTask.key || `KT-${createdTask.number || 1}`;
    const taskUrl = `${DEFAULT_APP_URL}/tasks/${createdTask.id || createdTask._id}`;

    return {
      response_type: 'in_channel',
      text: `✅ Task created: *<${taskUrl}|[${taskKey}] ${cleanTitle}>*`,
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `🎯 *Task created from Slack by <@${payload.user_id}>:*\n*<${taskUrl}|[${taskKey}] ${cleanTitle}>*\nPriority: \`${priority}\` • Status: \`todo\``,
          },
          accessory: {
            type: 'button',
            text: {
              type: 'plain_text',
              text: 'Open in Klyro',
              emoji: true,
            },
            url: taskUrl,
            style: 'primary',
          },
        },
      ],
    };
  }

  return {
    response_type: 'ephemeral',
    text: `Unknown command \`${text}\`. Type \`/klyro help\` to see available commands.`,
  };
}
