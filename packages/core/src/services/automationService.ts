import mongoose from 'mongoose';
import {
  connectDB,
  AutomationRule,
  AutomationExecution,
  IAutomationRuleDocument,
  IAutomationExecutionDocument,
  Task,
} from '@klyro/db';
import type {
  AutomationRule as IAutomationRule,
  AutomationExecution as IAutomationExecution,
  CreateAutomationRuleInput,
  UpdateAutomationRuleInput,
  AutomationTrigger,
  AutomationCondition,
  AutomationAction,
} from '@klyro/types';
import { isMongoAvailable, devStore, toJSON } from '../devStore';
import { createComment } from './commentService';
import { notify } from './notificationService';

function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

// ==========================================
// Automation Rules CRUD
// ==========================================

export async function createRule(
  workspaceId: string,
  input: CreateAutomationRuleInput,
  userId?: string
): Promise<IAutomationRule> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const doc = await AutomationRule.create({
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
      projectId: input.projectId ? new mongoose.Types.ObjectId(input.projectId) : undefined,
      name: input.name.trim(),
      description: input.description || '',
      trigger: input.trigger,
      conditions: input.conditions || [],
      actions: input.actions || [],
      enabled: input.enabled !== undefined ? input.enabled : true,
      runCount: 0,
      createdBy: userId ? new mongoose.Types.ObjectId(userId) : undefined,
    });
    return toJSON(doc);
  }

  const id = `rule-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const rule = {
    _id: id,
    id,
    workspaceId,
    projectId: input.projectId || null,
    name: input.name.trim(),
    description: input.description || '',
    trigger: input.trigger,
    conditions: input.conditions || [],
    actions: input.actions || [],
    enabled: input.enabled !== undefined ? input.enabled : true,
    runCount: 0,
    createdBy: userId || null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  devStore.automationRules.set(id, rule);
  return toJSON(rule);
}

export async function getRules(
  workspaceId: string,
  opts?: { projectId?: string; trigger?: string; enabled?: boolean }
): Promise<IAutomationRule[]> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const filter: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (opts?.projectId) {
      filter.$or = [
        { projectId: new mongoose.Types.ObjectId(opts.projectId) },
        { projectId: { $exists: false } },
        { projectId: null },
      ];
    }
    if (opts?.trigger) {
      filter.trigger = opts.trigger;
    }
    if (opts?.enabled !== undefined) {
      filter.enabled = opts.enabled;
    }
    const docs = await AutomationRule.find(filter).sort({ createdAt: -1 }).lean();
    return docs.map(toJSON);
  }

  const list: any[] = [];
  for (const r of devStore.automationRules.values()) {
    if (r.workspaceId !== workspaceId) continue;
    if (opts?.projectId && r.projectId && r.projectId !== opts.projectId) continue;
    if (opts?.trigger && r.trigger !== opts.trigger) continue;
    if (opts?.enabled !== undefined && r.enabled !== opts.enabled) continue;
    list.push(r);
  }
  return list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).map(toJSON);
}

export async function getRuleById(ruleId: string): Promise<IAutomationRule | null> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(ruleId)) return null;
    const doc = await AutomationRule.findById(ruleId).lean();
    return doc ? toJSON(doc) : null;
  }

  const r = devStore.automationRules.get(ruleId);
  return r ? toJSON(r) : null;
}

export async function updateRule(
  ruleId: string,
  updates: UpdateAutomationRuleInput
): Promise<IAutomationRule | null> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(ruleId)) return null;
    const setDoc: any = {};
    if (updates.name !== undefined) setDoc.name = updates.name.trim();
    if (updates.description !== undefined) setDoc.description = updates.description;
    if (updates.projectId !== undefined) {
      setDoc.projectId = updates.projectId ? new mongoose.Types.ObjectId(updates.projectId) : null;
    }
    if (updates.trigger !== undefined) setDoc.trigger = updates.trigger;
    if (updates.conditions !== undefined) setDoc.conditions = updates.conditions;
    if (updates.actions !== undefined) setDoc.actions = updates.actions;
    if (updates.enabled !== undefined) setDoc.enabled = updates.enabled;

    const doc = await AutomationRule.findByIdAndUpdate(ruleId, { $set: setDoc }, { new: true }).lean();
    return doc ? toJSON(doc) : null;
  }

  const r = devStore.automationRules.get(ruleId);
  if (!r) return null;
  const updated = {
    ...r,
    ...updates,
    updatedAt: new Date(),
  };
  devStore.automationRules.set(ruleId, updated);
  return toJSON(updated);
}

export async function toggleRule(ruleId: string, enabled: boolean): Promise<IAutomationRule | null> {
  return updateRule(ruleId, { enabled });
}

export async function deleteRule(ruleId: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    if (!mongoose.Types.ObjectId.isValid(ruleId)) return false;
    const res = await AutomationRule.deleteOne({ _id: new mongoose.Types.ObjectId(ruleId) });
    return res.deletedCount > 0;
  }

  return devStore.automationRules.delete(ruleId);
}

// ==========================================
// Execution Logs
// ==========================================

export async function getExecutions(
  workspaceId: string,
  opts?: { limit?: number; ruleId?: string }
): Promise<IAutomationExecution[]> {
  const limit = opts?.limit || 50;
  const mongoOk = await isMongoAvailable();

  if (mongoOk) {
    await connectDB();
    const filter: any = {
      workspaceId: new mongoose.Types.ObjectId(workspaceId),
    };
    if (opts?.ruleId && mongoose.Types.ObjectId.isValid(opts.ruleId)) {
      filter.ruleId = new mongoose.Types.ObjectId(opts.ruleId);
    }
    const docs = await AutomationExecution.find(filter)
      .sort({ executedAt: -1 })
      .limit(limit)
      .lean();
    return docs.map(toJSON);
  }

  const list: any[] = [];
  for (const e of devStore.automationExecutions.values()) {
    if (e.workspaceId !== workspaceId) continue;
    if (opts?.ruleId && e.ruleId !== opts.ruleId) continue;
    list.push(e);
  }
  return list
    .sort((a, b) => new Date(b.executedAt).getTime() - new Date(a.executedAt).getTime())
    .slice(0, limit)
    .map(toJSON);
}

// ==========================================
// Recommended Presets (§2.7)
// ==========================================

export async function seedPresets(workspaceId: string, userId?: string): Promise<IAutomationRule[]> {
  const existing = await getRules(workspaceId);
  const existingNames = new Set(existing.map((r) => r.name));

  const presets: CreateAutomationRuleInput[] = [
    {
      name: 'Auto-complete task when PR merged',
      description: 'When a GitHub pull request is merged, automatically move linked tasks to Done and add a confirmation comment.',
      trigger: 'github.pr.merged',
      conditions: [],
      actions: [
        {
          type: 'update_task_status',
          params: { status: 'done' },
        },
        {
          type: 'add_comment',
          params: {
            body: '🎉 Task automatically completed by Automation Engine: Pull request was successfully merged.',
          },
        },
      ],
      enabled: true,
    },
    {
      name: 'Move to In Review when PR opened',
      description: 'When a new pull request is opened referencing a task, automatically update the task status to In Progress.',
      trigger: 'github.pr.opened',
      conditions: [],
      actions: [
        {
          type: 'update_task_status',
          params: { status: 'in_progress' },
        },
        {
          type: 'add_comment',
          params: {
            body: '🔍 Pull request opened and linked to this task. Status moved to In Progress for review.',
          },
        },
      ],
      enabled: true,
    },
    {
      name: 'Notify on Urgent priority task',
      description: 'Send high-priority in-app notification when a task is updated or created with Urgent priority.',
      trigger: 'task.priority_changed',
      conditions: [
        {
          field: 'task.priority',
          operator: 'equals',
          value: 'urgent',
        },
      ],
      actions: [
        {
          type: 'send_notification',
          params: {
            title: 'Urgent Task Alert',
            body: 'A task was marked as Urgent and requires immediate attention.',
          },
        },
      ],
      enabled: true,
    },
  ];

  const created: IAutomationRule[] = [];
  for (const preset of presets) {
    if (!existingNames.has(preset.name)) {
      const r = await createRule(workspaceId, preset, userId);
      created.push(r);
    }
  }
  return created;
}

// ==========================================
// Condition Evaluation (§2.5)
// ==========================================

function getNestedValue(obj: any, path: string): any {
  if (!obj || !path) return undefined;
  const parts = path.split('.');
  let curr = obj;
  for (const part of parts) {
    if (curr === null || curr === undefined) return undefined;
    curr = curr[part];
  }
  return curr;
}

export function evaluateCondition(cond: AutomationCondition, context: Record<string, any>): boolean {
  let actual = getNestedValue(context, cond.field);
  if (actual === undefined && !cond.field.includes('.')) {
    actual = getNestedValue(context, `task.${cond.field}`);
  }

  const expected = cond.value;

  switch (cond.operator) {
    case 'equals':
      return String(actual ?? '').toLowerCase() === String(expected ?? '').toLowerCase();
    case 'not_equals':
      return String(actual ?? '').toLowerCase() !== String(expected ?? '').toLowerCase();
    case 'contains':
      return String(actual ?? '').toLowerCase().includes(String(expected ?? '').toLowerCase());
    case 'in':
      if (Array.isArray(expected)) {
        return expected.map((v) => String(v).toLowerCase()).includes(String(actual ?? '').toLowerCase());
      }
      return false;
    default:
      return true;
  }
}

// ==========================================
// Action Execution (§2.6)
// ==========================================

async function executeAction(
  action: AutomationAction,
  context: Record<string, any>
): Promise<{ success: boolean; details: any }> {
  const taskId = context.taskId || context.task?.id || context.task?._id;
  const { updateTask } = await import('./taskService');

  switch (action.type) {
    case 'update_task_status': {
      if (!taskId || !action.params.status) {
        return { success: false, details: 'Missing taskId or target status' };
      }
      await updateTask(toId(taskId), { status: action.params.status }, { actorId: context.actorId });
      return { success: true, details: `Updated task status to ${action.params.status}` };
    }

    case 'assign_task': {
      if (!taskId || !action.params.assigneeId) {
        return { success: false, details: 'Missing taskId or assigneeId' };
      }
      await updateTask(
        toId(taskId),
        { assigneeIds: [toId(action.params.assigneeId)] },
        { actorId: context.actorId }
      );
      return { success: true, details: `Assigned task to ${action.params.assigneeId}` };
    }

    case 'add_label': {
      if (!taskId || !action.params.labelId) {
        return { success: false, details: 'Missing taskId or labelId' };
      }
      const existingLabels = context.task?.labelIds || [];
      const updatedLabels = Array.from(new Set([...existingLabels.map(toId), toId(action.params.labelId)]));
      await updateTask(toId(taskId), { labelIds: updatedLabels }, { actorId: context.actorId });
      return { success: true, details: `Added label ${action.params.labelId}` };
    }

    case 'add_comment': {
      if (!taskId || !action.params.body) {
        return { success: false, details: 'Missing taskId or comment body' };
      }
      await createComment(
        'task',
        toId(taskId),
        context.actorId || 'system-automation',
        { body: action.params.body }
      );
      return { success: true, details: 'Added automated comment' };
    }

    case 'send_notification': {
      const recipientId =
        action.params.userId ||
        context.task?.ownerId ||
        context.task?.reporterId ||
        context.actorId;
      if (!recipientId) {
        return { success: false, details: 'No notification recipient found' };
      }
      await notify({
        userId: toId(recipientId),
        event: 'projectActivity',
        type: 'automation_alert',
        title: action.params.title || 'Automation Notification',
        body: action.params.body || '',
        workspaceId: context.workspaceId,
        projectId: context.projectId,
      });
      return { success: true, details: `Sent notification to user ${recipientId}` };
    }

    case 'trigger_webhook': {
      if (!action.params.url) {
        return { success: false, details: 'Missing webhook url' };
      }
      try {
        await fetch(action.params.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: context.event,
            params: action.params,
            timestamp: new Date().toISOString(),
          }),
        });
        return { success: true, details: `Dispatched webhook to ${action.params.url}` };
      } catch (err: any) {
        return { success: false, details: `Webhook dispatch failed: ${err.message}` };
      }
    }

    case 'ai_generate_summary': {
      const projId = context.projectId || action.params.projectId;
      if (!projId) {
        return { success: false, details: 'Missing projectId for AI summary' };
      }
      try {
        const { generateProjectSummary } = await import('./aiService');
        const summary = await generateProjectSummary(context.actorId || 'system', toId(projId));
        if (taskId) {
          await createComment(
            'task',
            toId(taskId),
            context.actorId || 'system-automation',
            { body: `🤖 **AI Project Velocity Summary:**\n\n${summary.summary}\n\n• Progress: ${summary.progressPercent}% (${summary.completedTasks}/${summary.totalTasks} tasks completed)` }
          );
        }
        return { success: true, details: `Generated AI project summary (${summary.progressPercent}%)` };
      } catch (err: any) {
        return { success: false, details: `AI summary failed: ${err.message}` };
      }
    }

    case 'ai_breakdown_task': {
      if (!taskId) {
        return { success: false, details: 'Missing taskId for AI breakdown' };
      }
      try {
        const { getTaskById } = await import('./taskService');
        const { breakdownTaskWithAi } = await import('./aiService');
        const currentTask = await getTaskById(toId(taskId));
        if (!currentTask) return { success: false, details: 'Task not found' };

        const breakdown = await breakdownTaskWithAi(context.actorId || 'system', {
          title: currentTask.title,
          description: currentTask.description,
        });

        // Add acceptance criteria as automated comment
        const acText = breakdown.acceptanceCriteria.map((c: string) => `- [ ] ${c}`).join('\n');
        await createComment(
          'task',
          toId(taskId),
          context.actorId || 'system-automation',
          { body: `🤖 **AI-Generated Acceptance Criteria:**\n\n${acText}\n\n*Estimated: ${breakdown.estimatedStoryPoints} story points (Complexity: ${breakdown.complexity})*` }
        );
        return { success: true, details: `Added ${breakdown.acceptanceCriteria.length} acceptance criteria` };
      } catch (err: any) {
        return { success: false, details: `AI breakdown failed: ${err.message}` };
      }
    }

    case 'ai_summarize_meeting': {
      const meetingId = context.meetingId || action.params.meetingId;
      if (!meetingId) {
        return { success: false, details: 'Missing meetingId for AI summary' };
      }
      try {
        const { generateMeetingSummary } = await import('./aiMeetingService');
        const result = await generateMeetingSummary(context.actorId || 'system', toId(meetingId), true);
        return { success: true, details: `Synthesized meeting summary with ${result.extractedTasks.length} tasks` };
      } catch (err: any) {
        return { success: false, details: `AI meeting summary failed: ${err.message}` };
      }
    }

    case 'notify_slack': {
      try {
        const { notifySlackIfEnabled, sendSlackWebhook } = await import('./slackService');
        if (action.params?.webhookUrl) {
          await sendSlackWebhook(action.params.webhookUrl, {
            text: action.params.message || `[Automation] Event triggered: ${context.event}`,
          });
        } else if (context.workspaceId) {
          await notifySlackIfEnabled(context.event as any, context);
        }
        return { success: true, details: 'Slack notification dispatched' };
      } catch (err: any) {
        return { success: false, details: `Slack dispatch failed: ${err.message}` };
      }
    }

    default:
      return { success: false, details: `Unknown action type: ${action.type}` };
  }
}

// ==========================================
// Automation Engine Core Dispatcher (§2.2, §2.8)
// ==========================================

export interface TriggerAutomationEvent {
  type: AutomationTrigger | string;
  workspaceId?: string;
  projectId?: string;
  actorId?: string;
  data: any;
  depth?: number;
}

export async function triggerAutomations(event: TriggerAutomationEvent): Promise<void> {
  const depth = event.depth || 0;
  // §2.8 Loop detection: limit execution cascade depth to prevent infinite loops
  if (depth > 3) {
    console.warn(`[AutomationEngine] Execution loop detected (depth > 3) for event ${event.type}. Terminating.`);
    return;
  }

  // Optional external Slack integration dispatch (§10)
  if (
    event.type === 'task.created' ||
    event.type === 'task.completed' ||
    event.type === 'meeting.started' ||
    event.type === 'deployment.failed'
  ) {
    import('./slackService')
      .then(({ notifySlackIfEnabled }) => {
        notifySlackIfEnabled(event.type as any, {
          workspaceId: event.workspaceId,
          projectId: event.projectId,
          ...event.data,
        }).catch(() => {});
      })
      .catch(() => {});
  }

  try {
    const mongoOk = await isMongoAvailable();
    let rules: any[] = [];

    if (mongoOk) {
      await connectDB();
      const filter: any = {
        trigger: event.type,
        enabled: true,
      };
      if (event.workspaceId && mongoose.Types.ObjectId.isValid(event.workspaceId)) {
        filter.workspaceId = new mongoose.Types.ObjectId(event.workspaceId);
      }
      rules = await AutomationRule.find(filter).lean();
    } else {
      for (const r of devStore.automationRules.values()) {
        if (!r.enabled) continue;
        if (r.trigger !== event.type) continue;
        if (event.workspaceId && r.workspaceId !== event.workspaceId) continue;
        rules.push(r);
      }
    }

    if (rules.length === 0) return;

    const context: Record<string, any> = {
      event: event.type,
      workspaceId: event.workspaceId,
      projectId: event.projectId || event.data?.projectId || event.data?.task?.projectId,
      actorId: event.actorId,
      task: event.data?.task || (event.data?.taskId ? { id: event.data.taskId } : event.data),
      taskId: event.data?.taskId || event.data?.task?.id || event.data?.task?._id || event.data?._id || event.data?.id,
      pr: event.data?.pr || event.data?.pullRequest,
      ...event.data,
    };

    for (const rule of rules) {
      const startTime = Date.now();
      const ruleId = toId(rule._id || rule.id);
      const ruleWorkspaceId = toId(rule.workspaceId || event.workspaceId);

      // Check conditions
      let matched = true;
      for (const cond of rule.conditions || []) {
        if (!evaluateCondition(cond, context)) {
          matched = false;
          break;
        }
      }

      if (!matched) {
        continue;
      }

      // Execute actions
      const actionsExecuted: any[] = [];
      let overallStatus: 'success' | 'failed' = 'success';
      let executionError = '';

      for (const action of rule.actions || []) {
        try {
          const res = await executeAction(action, context);
          actionsExecuted.push({ action: action.type, ...res });
          if (!res.success) {
            overallStatus = 'failed';
            executionError = res.details;
          }
        } catch (err: any) {
          overallStatus = 'failed';
          executionError = err.message || 'Execution error';
          actionsExecuted.push({ action: action.type, success: false, error: executionError });
        }
      }

      const durationMs = Date.now() - startTime;

      // Record Execution
      if (mongoOk) {
        await AutomationExecution.create({
          ruleId: new mongoose.Types.ObjectId(ruleId),
          workspaceId: new mongoose.Types.ObjectId(ruleWorkspaceId),
          projectId: rule.projectId || (context.projectId ? new mongoose.Types.ObjectId(context.projectId) : undefined),
          ruleName: rule.name,
          trigger: rule.trigger,
          status: overallStatus,
          eventData: { trigger: event.type, taskId: context.taskId },
          actionsExecuted,
          error: executionError || undefined,
          executedAt: new Date(),
          durationMs,
        });

        await AutomationRule.findByIdAndUpdate(ruleId, {
          $inc: { runCount: 1 },
          $set: { lastRunAt: new Date() },
        });
      } else {
        const execId = `exec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        devStore.automationExecutions.set(execId, {
          _id: execId,
          id: execId,
          ruleId,
          workspaceId: ruleWorkspaceId,
          projectId: rule.projectId || context.projectId || null,
          ruleName: rule.name,
          trigger: rule.trigger,
          status: overallStatus,
          eventData: { trigger: event.type, taskId: context.taskId },
          actionsExecuted,
          error: executionError || null,
          executedAt: new Date(),
          durationMs,
        });

        const storedRule = devStore.automationRules.get(ruleId);
        if (storedRule) {
          storedRule.runCount = (storedRule.runCount || 0) + 1;
          storedRule.lastRunAt = new Date();
        }
      }
    }
  } catch (error) {
    console.error('[AutomationEngine] Error executing automations:', error);
  }
}
