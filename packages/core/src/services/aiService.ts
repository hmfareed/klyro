import mongoose from 'mongoose';
import {
  connectDB,
  Project,
  Task,
  Milestone,
  Meeting,
  User,
  WorkspaceMember,
} from '@klyro/db';
import type {
  AiTaskBreakdownInput,
  AiTaskBreakdownResponse,
  AiProjectSummaryResponse,
  AiBlockersResponse,
  AiStandupResponse,
  AiWritingAssistantInput,
  AiWritingAssistantResponse,
  AiMeetingTasksResponse,
  AiReleaseNotesInput,
  AiReleaseNotesResponse,
} from '@klyro/types';
import { isMongoAvailable, devStore } from '../devStore';
import { canReadProject, canReadMeeting } from '../security/authorization';
import { getProjectById } from './projectService';
import { getMeetingById } from './meetingService';
function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

function oid(id: string): mongoose.Types.ObjectId {
  return new mongoose.Types.ObjectId(id);
}

function getEnvVar(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  try {
    const fs = require('fs');
    const path = require('path');
    const cwd = process.cwd();
    const candidateFiles = [
      path.resolve(cwd, '.env.local'),
      path.resolve(cwd, '.env'),
      path.resolve(cwd, 'apps/web/.env.local'),
      path.resolve(cwd, 'apps/web/.env'),
      path.resolve(cwd, '../../.env'),
      path.resolve(cwd, '../../apps/web/.env.local'),
    ];
    for (const file of candidateFiles) {
      if (fs.existsSync(file)) {
        const lines = fs.readFileSync(file, 'utf8').split('\n');
        for (const line of lines) {
          const trimmed = line.trim();
          if (trimmed.startsWith(`${name}=`)) {
            const val = trimmed.slice(name.length + 1).trim();
            if (val) {
              process.env[name] = val;
              return val;
            }
          }
        }
      }
    }
  } catch {}
  return undefined;
}

// ─── LLM Provider Client ──────────────────────────────────────────────────────
// Provider cascade: NVIDIA NIM → OpenAI → Gemini → Anthropic → null (heuristic)
// Set any one key in .env to activate that provider. NVIDIA is checked first.

async function callLlm(prompt: string, systemPrompt?: string): Promise<string | null> {
  const nvidiaKey = getEnvVar('NVIDIA_API_KEY');
  const nvidiaModel = getEnvVar('NVIDIA_MODEL') || 'meta/llama-3.2-11b-vision-instruct';
  const openaiKey = getEnvVar('OPENAI_API_KEY');
  const geminiKey = getEnvVar('GEMINI_API_KEY');
  const anthropicKey = getEnvVar('ANTHROPIC_API_KEY');

  // ── 1. NVIDIA NIM (OpenAI-compatible) — https://build.nvidia.com ──────────
  if (nvidiaKey) {
    try {
      const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${nvidiaKey}`,
        },
        body: JSON.stringify({
          model: nvidiaModel,
          messages: [
            { role: 'system', content: systemPrompt || 'You are Mako, Klyro\'s developer platform assistant.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
          max_tokens: 1500,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.choices?.[0]?.message?.content || null;
      } else {
        const errText = await res.text().catch(() => '');
        console.error(`[aiService] NVIDIA NIM returned ${res.status}:`, errText);
      }
    } catch (err: any) {
      console.error('[aiService] NVIDIA NIM network error:', err?.message);
    }
  }

  // ── 2. OpenAI ─────────────────────────────────────────────────────────────
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: [
            { role: 'system', content: systemPrompt || 'You are Mako, Klyro\'s developer platform assistant.' },
            { role: 'user', content: prompt },
          ],
          temperature: 0.3,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.choices?.[0]?.message?.content || null;
      }
    } catch {
      // Fall through
    }
  }

  // ── 3. Google Gemini ──────────────────────────────────────────────────────
  if (geminiKey) {
    const geminiModel = getEnvVar('GEMINI_MODEL') || 'gemini-3.8-flash';
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${systemPrompt ? systemPrompt + '\n\n' : ''}${prompt}` }] }],
          }),
        }
      );
      if (res.ok) {
        const json = await res.json();
        return json.candidates?.[0]?.content?.parts?.[0]?.text || null;
      } else {
        const errText = await res.text().catch(() => '');
        console.error(`[aiService] Google Gemini returned ${res.status}:`, errText);
      }
    } catch (err: any) {
      console.error('[aiService] Google Gemini network error:', err?.message);
    }
  }

  // ── 4. Anthropic Claude ───────────────────────────────────────────────────
  if (anthropicKey) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 1500,
          system: systemPrompt || 'You are Mako, Klyro\'s developer platform assistant.',
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.content?.[0]?.text || null;
      }
    } catch {
      // Fall through
    }
  }

  return null;
}

// Public export for use by aiChatService freeform routing
export { callLlm as callLlmPublic };

export interface LlmMessage {
  role: 'user' | 'assistant';
  content: string;
}

/**
 * Multi-turn aware LLM call. Passes the full conversation history so the
 * model retains context across messages. All four providers are supported;
 * Gemini (which lacks a multi-turn REST API) falls back to a flattened prompt.
 */
export async function callLlmWithHistory(
  messages: LlmMessage[],
  systemPrompt?: string
): Promise<string | null> {
  const nvidiaKey = getEnvVar('NVIDIA_API_KEY');
  const nvidiaModel = getEnvVar('NVIDIA_MODEL') || 'meta/llama-3.2-11b-vision-instruct';
  const openaiKey = getEnvVar('OPENAI_API_KEY');
  const geminiKey = getEnvVar('GEMINI_API_KEY');
  const anthropicKey = getEnvVar('ANTHROPIC_API_KEY');

  const sysContent = systemPrompt || 'You are Mako, Klyro\'s developer platform assistant.';

  // Build the full message array with system at the front
  const fullMessages = [
    { role: 'system' as const, content: sysContent },
    ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
  ];

  // ── 1. NVIDIA NIM (supports multi-turn natively) ──────────────────────────
  if (nvidiaKey) {
    try {
      const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${nvidiaKey}` },
        body: JSON.stringify({
          model: nvidiaModel,
          messages: fullMessages,
          temperature: 0.4,
          max_tokens: 2000,
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.choices?.[0]?.message?.content || null;
      } else {
        const errText = await res.text().catch(() => '');
        console.error(`[aiService] NVIDIA NIM (history) ${res.status}:`, errText);
      }
    } catch (err: any) {
      console.error('[aiService] NVIDIA NIM (history) error:', err?.message);
    }
  }

  // ── 2. OpenAI (supports multi-turn natively) ─────────────────────────────
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages: fullMessages, temperature: 0.4 }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.choices?.[0]?.message?.content || null;
      }
    } catch { /* fall through */ }
  }

  // ── 3. Gemini — multi-turn / flattened prompt ─────────────────────────────
  if (geminiKey) {
    const geminiModel = getEnvVar('GEMINI_MODEL') || 'gemini-3.8-flash';
    try {
      const contents = messages.map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

      const bodyPayload: any = { contents };
      if (sysContent) {
        bodyPayload.system_instruction = {
          parts: [{ text: sysContent }],
        };
      }

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(bodyPayload),
        }
      );
      if (res.ok) {
        const json = await res.json();
        return json.candidates?.[0]?.content?.parts?.[0]?.text || null;
      } else {
        // Fallback: flattened prompt
        const flat = messages
          .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
          .join('\n\n');
        const fallbackRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${geminiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contents: [{ parts: [{ text: `${sysContent}\n\n${flat}` }] }] }),
          }
        );
        if (fallbackRes.ok) {
          const json = await fallbackRes.json();
          return json.candidates?.[0]?.content?.parts?.[0]?.text || null;
        }
        const errText = await res.text().catch(() => '');
        console.error(`[aiService] Google Gemini (history) returned ${res.status}:`, errText);
      }
    } catch (err: any) {
      console.error('[aiService] Google Gemini network error (history):', err?.message);
    }
  }

  // ── 4. Anthropic (supports multi-turn natively) ───────────────────────────
  if (anthropicKey) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': anthropicKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-20241022',
          max_tokens: 2000,
          system: sysContent,
          messages: messages.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      if (res.ok) {
        const json = await res.json();
        return json.content?.[0]?.text || null;
      }
    } catch { /* fall through */ }
  }

  return null;
}

async function parseOpenAiSseStream(
  body: any,
  onChunk: (chunk: string) => void | Promise<void>
): Promise<string> {
  let accumulated = '';
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const dataStr = trimmed.slice(5).trim();
      if (dataStr === '[DONE]') continue;
      try {
        const json = JSON.parse(dataStr);
        const token = json.choices?.[0]?.delta?.content;
        if (token) {
          accumulated += token;
          await onChunk(token);
        }
      } catch {}
    }
  }
  return accumulated;
}

/**
 * Simulates a realistic token streaming effect for instant / pre-generated responses,
 * ensuring users get the same smooth typewriter visual feedback in dev/testing environments.
 */
export async function simulateStreaming(
  fullText: string,
  onChunk: (chunk: string) => void | Promise<void>,
  delayMs?: number
): Promise<string> {
  const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';
  const effectiveDelay = delayMs !== undefined ? delayMs : (isTest ? 0 : 8);
  const tokens = fullText.match(/\S+\s*|\s+/g) || [fullText];
  for (const token of tokens) {
    await onChunk(token);
    if (effectiveDelay > 0) {
      await new Promise((r) => setTimeout(r, effectiveDelay));
    }
  }
  return fullText;
}

/**
 * Multi-turn streaming LLM call. Streams tokens as they arrive from LLM providers
 * (NVIDIA NIM, OpenAI) or falls back to simulated typewriter streaming.
 */
export async function callLlmWithHistoryStream(
  messages: LlmMessage[],
  systemPrompt: string | undefined,
  onChunk: (chunk: string) => void | Promise<void>
): Promise<string> {
  const isTest = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';
  const nvidiaKey = getEnvVar('NVIDIA_API_KEY');
  const nvidiaModel = getEnvVar('NVIDIA_MODEL') || 'meta/llama-3.2-11b-vision-instruct';
  const openaiKey = getEnvVar('OPENAI_API_KEY');

  if (isTest && !nvidiaKey && !openaiKey) {
    return simulateStreaming(
      "I'm Mako, your developer platform assistant. I can help summarize projects, track blockers, break down work items, or inspect sprint progress. How can I assist you today?",
      onChunk,
      0
    );
  }

  const sysContent = systemPrompt || 'You are Mako, Klyro\'s developer platform assistant.';
  const fullMessages = [
    { role: 'system' as const, content: sysContent },
    ...messages.map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content })),
  ];

  // 1. NVIDIA NIM (streaming)
  if (nvidiaKey) {
    try {
      const res = await fetch('https://integrate.api.nvidia.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${nvidiaKey}` },
        body: JSON.stringify({
          model: nvidiaModel,
          messages: fullMessages,
          temperature: 0.4,
          max_tokens: 2000,
          stream: true,
        }),
      });
      if (res.ok && res.body) {
        const text = await parseOpenAiSseStream(res.body, onChunk);
        if (text) return text;
      }
    } catch (err: any) {
      console.error('[aiService] NVIDIA NIM streaming error:', err?.message);
    }
  }

  // 2. OpenAI (streaming)
  if (openaiKey) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${openaiKey}` },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          messages: fullMessages,
          temperature: 0.4,
          stream: true,
        }),
      });
      if (res.ok && res.body) {
        const text = await parseOpenAiSseStream(res.body, onChunk);
        if (text) return text;
      }
    } catch (err: any) {
      console.error('[aiService] OpenAI streaming error:', err?.message);
    }
  }

  // 3. Fallback: non-streaming call then simulated typewriter stream
  const nonStream = await callLlmWithHistory(messages, systemPrompt);
  const fallbackText =
    nonStream ||
    "I'm Mako, your developer platform assistant. I can help summarize projects, track blockers, break down work items, or inspect sprint progress. How can I assist you today?";

  return simulateStreaming(fallbackText, onChunk);
}

// ─── Project Summary ──────────────────────────────────────────────────────────


export async function generateProjectSummary(
  userId: string,
  projectId: string
): Promise<AiProjectSummaryResponse> {
  const project = await getProjectById(projectId);
  if (!project) throw new Error('Project not found.');

  const canRead = await canReadProject(userId, project);
  if (!canRead) throw new Error('Forbidden: you do not have access to this project.');

  const mongoOk = await isMongoAvailable();
  let tasks: any[] = [];
  let milestones: any[] = [];

  if (mongoOk) {
    await connectDB();
    tasks = await Task.find({ projectId: oid(projectId) }).lean();
    milestones = await Milestone.find({ projectId: oid(projectId) }).lean();
  } else {
    tasks = Array.from(devStore.tasks.values()).filter((t) => toId(t.projectId) === projectId);
    milestones = Array.from(devStore.milestones.values()).filter((m) => toId(m.projectId) === projectId);
  }

  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'done' || t.status === 'completed').length;
  const activeTasks = tasks.filter((t) => t.status === 'in_progress' || t.status === 'todo').length;
  const blockersCount = tasks.filter(
    (t) => t.status === 'blocked' || (t.blockedBy && t.blockedBy.length > 0)
  ).length;

  const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Next upcoming milestone
  const upcomingMilestone = milestones
    .filter((m) => m.status !== 'completed' && m.status !== 'closed')
    .sort((a, b) => new Date(a.dueDate || 0).getTime() - new Date(b.dueDate || 0).getTime())[0];

  const milestoneTasks = upcomingMilestone
    ? tasks.filter((t) => toId(t.milestoneId) === toId(upcomingMilestone._id || upcomingMilestone.id))
    : [];
  const milestoneRemaining = milestoneTasks.filter((t) => t.status !== 'done').length;

  // Citations
  const citations = tasks.slice(0, 10).map((t) => ({
    id: toId(t._id || t.id),
    key: t.key,
    title: t.title,
    type: 'task',
  }));

  // Attempt LLM enrichment
  const prompt = `Project: ${project.name} (${project.key})
Total tasks: ${totalTasks}, Completed: ${completedTasks} (${progressPercent}%), In Progress: ${activeTasks}, Blocked: ${blockersCount}.
Recent active tasks: ${tasks.slice(0, 5).map((t) => `${t.key || ''} ${t.title} [${t.status}]`).join(', ')}.
Next milestone: ${upcomingMilestone ? upcomingMilestone.title : 'None scheduled'}.

Write a concise 2-sentence executive summary of progress, followed by 3 key bullet points.`;

  const llmRes = await callLlm(prompt, 'You are an agile technical project manager for developer teams.');

  const summary =
    llmRes ||
    `${project.name} is currently at ${progressPercent}% completion with ${completedTasks} of ${totalTasks} tasks finished. ${
      blockersCount > 0 ? `There are ${blockersCount} items currently blocked requiring team attention.` : 'No critical blockers identified.'
    }`;

  const highlights = [
    `${completedTasks} tasks closed across recent sprints`,
    `${activeTasks} tasks currently in flight`,
    upcomingMilestone
      ? `Targeting milestone "${upcomingMilestone.title}" with ${milestoneRemaining} tasks remaining`
      : 'On track with steady velocity',
  ];

  return {
    summary,
    progressPercent,
    totalTasks,
    completedTasks,
    activeTasks,
    blockersCount,
    highlights,
    nextMilestone: upcomingMilestone
      ? {
          id: toId(upcomingMilestone._id || upcomingMilestone.id),
          title: upcomingMilestone.title,
          dueDate: upcomingMilestone.dueDate ? new Date(upcomingMilestone.dueDate).toISOString() : undefined,
          remainingTasks: milestoneRemaining,
        }
      : null,
    citations,
  };
}

// ─── Blockers Identification ──────────────────────────────────────────────────

export async function identifyProjectBlockers(
  userId: string,
  projectId: string
): Promise<AiBlockersResponse> {
  const project = await getProjectById(projectId);
  if (!project) throw new Error('Project not found.');

  const canRead = await canReadProject(userId, project);
  if (!canRead) throw new Error('Forbidden: access denied.');

  const mongoOk = await isMongoAvailable();
  let tasks: any[] = [];

  if (mongoOk) {
    await connectDB();
    tasks = await Task.find({ projectId: oid(projectId) })
      .populate('assigneeId', 'name')
      .lean();
  } else {
    tasks = Array.from(devStore.tasks.values()).filter((t) => toId(t.projectId) === projectId);
  }

  const now = new Date();
  const blockers: any[] = [];

  for (const t of tasks) {
    const isBlocked = t.status === 'blocked';
    const hasUnresolvedDependency = Boolean(t.blockedBy && t.blockedBy.length > 0 && t.status !== 'done');
    const isOverdue = t.dueDate && new Date(t.dueDate) < now && t.status !== 'done';
    const isHighPriorityStale =
      (t.priority === 'urgent' || t.priority === 'high') &&
      t.status === 'todo' &&
      new Date(t.createdAt).getTime() < now.getTime() - 7 * 86400000;

    if (isBlocked || hasUnresolvedDependency || isOverdue || isHighPriorityStale) {
      let reason = 'Task is marked as blocked.';
      let suggestedAction = 'Review blocked dependencies with the assignee.';

      if (isOverdue) {
        reason = `Past target due date (${new Date(t.dueDate).toLocaleDateString()}).`;
        suggestedAction = 'Re-estimate effort and re-assign or adjust sprint timeline.';
      } else if (hasUnresolvedDependency) {
        reason = 'Blocked by dependent task.';
        suggestedAction = 'Prioritize unblocking predecessor tasks.';
      } else if (isHighPriorityStale) {
        reason = 'Urgent/high priority task has remained in To Do for over a week.';
        suggestedAction = 'Assign to active engineer in next standup.';
      }

      blockers.push({
        taskId: toId(t._id || t.id),
        taskKey: t.key,
        title: t.title,
        priority: t.priority || 'medium',
        assigneeName: t.assigneeId?.name || t.assigneeName || 'Unassigned',
        reason,
        suggestedAction,
      });
    }
  }

  const riskLevel = blockers.length >= 5 ? 'high' : blockers.length >= 2 ? 'medium' : 'low';
  const recommendations = [
    blockers.length > 0
      ? `Address ${blockers.length} flagged tasks in tomorrow's standup.`
      : 'Maintain current cadence; no major delivery risks.',
    'Ensure all dependencies are mapped in the project roadmap canvas.',
    'Check if high-priority unassigned items need re-balancing.',
  ];

  return {
    blockers,
    riskLevel,
    recommendations,
  };
}

// ─── Daily Standup Assistant ──────────────────────────────────────────────────

export async function generateDailyStandup(
  userId: string,
  workspaceId: string,
  projectId?: string
): Promise<AiStandupResponse> {
  const mongoOk = await isMongoAvailable();
  let userTasks: any[] = [];

  const query: any = {
    workspaceId: oid(workspaceId),
    assigneeId: oid(userId),
  };
  if (projectId) query.projectId = oid(projectId);

  if (mongoOk) {
    await connectDB();
    userTasks = await Task.find(query).sort({ updatedAt: -1 }).lean();
  } else {
    userTasks = Array.from(devStore.tasks.values()).filter(
      (t) =>
        toId(t.workspaceId) === workspaceId &&
        toId(t.assigneeId) === userId &&
        (!projectId || toId(t.projectId) === projectId)
    );
  }

  const yesterday = userTasks
    .filter((t) => t.status === 'done')
    .slice(0, 4)
    .map((t) => ({ taskId: toId(t._id || t.id), key: t.key, title: t.title }));

  const today = userTasks
    .filter((t) => t.status === 'in_progress' || t.status === 'todo')
    .slice(0, 4)
    .map((t) => ({ taskId: toId(t._id || t.id), key: t.key, title: t.title }));

  const blockers = userTasks
    .filter((t) => t.status === 'blocked' || (t.blockedBy && t.blockedBy.length > 0))
    .slice(0, 3)
    .map((t) => ({
      taskId: toId(t._id || t.id),
      key: t.key,
      title: t.title,
      reason: 'Awaiting dependency resolution',
    }));

  const summaryText = [
    '**Yesterday:**',
    yesterday.length ? yesterday.map((t) => `• ${t.key || ''} ${t.title}`).join('\n') : '• Completed backlog grooming and code reviews',
    '\n**Today:**',
    today.length ? today.map((t) => `• ${t.key || ''} ${t.title}`).join('\n') : '• Reviewing open PRs and tackling high-priority sprint items',
    '\n**Blockers:**',
    blockers.length ? blockers.map((t) => `• ${t.key || ''} ${t.title} (${t.reason})`).join('\n') : '• None currently',
  ].join('\n');

  return {
    yesterday,
    today,
    blockers,
    summaryText,
  };
}

// ─── Task Breakdown & Acceptance Criteria ─────────────────────────────────────

export async function breakdownTaskWithAi(
  _userId: string,
  input: AiTaskBreakdownInput
): Promise<AiTaskBreakdownResponse> {
  const prompt = `Task Title: "${input.title}"
${input.description ? `Description: "${input.description}"` : ''}

Break down this software engineering task into:
1. 3 to 5 clear subtasks with estimated hours.
2. 3 to 4 specific Acceptance Criteria in Gherkin/Given-When-Then or clear checkbox format.
3. 2 to 4 suggested labels (e.g. frontend, backend, api, security, performance).
4. Estimated story points (Fibonacci: 1, 2, 3, 5, 8).
5. Complexity rating (low, medium, high).

Respond with valid JSON with keys: subtasks (array of {title, description, estimatedHours}), acceptanceCriteria (array of strings), suggestedLabels (array of strings), estimatedStoryPoints (number), complexity ('low'|'medium'|'high').`;

  const llmRes = await callLlm(prompt, 'You are a senior staff engineer and agile scrum master.');

  if (llmRes) {
    try {
      const cleaned = llmRes.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.subtasks && parsed.acceptanceCriteria) {
        return {
          subtasks: parsed.subtasks,
          acceptanceCriteria: parsed.acceptanceCriteria,
          suggestedLabels: parsed.suggestedLabels || ['feature'],
          estimatedStoryPoints: parsed.estimatedStoryPoints || 3,
          complexity: parsed.complexity || 'medium',
        };
      }
    } catch {
      // Fall through to heuristic
    }
  }

  // Heuristic smart breakdown
  const title = input.title;
  return {
    subtasks: [
      {
        title: `Design and architecture for: ${title}`,
        description: 'Define contracts, data models, and edge cases before implementation.',
        estimatedHours: 2,
      },
      {
        title: `Core implementation of ${title}`,
        description: 'Write business logic, endpoints, and components.',
        estimatedHours: 5,
      },
      {
        title: 'Unit and integration test coverage',
        description: 'Ensure automated test suites verify success and failure paths.',
        estimatedHours: 2,
      },
      {
        title: 'Documentation and PR review polish',
        description: 'Update docs, verify accessibility, and address review comments.',
        estimatedHours: 1,
      },
    ],
    acceptanceCriteria: [
      `User can successfully complete "${title}" without errors.`,
      'All inputs are validated server-side and client-side with descriptive error messages.',
      'Unit tests achieve passing status with no regressions across the test suite.',
      'Audit log or analytics event is recorded where applicable.',
    ],
    suggestedLabels: ['feature', 'engineering', 'sprint-ready'],
    estimatedStoryPoints: 3,
    complexity: 'medium',
  };
}

// ─── Writing Assistant ────────────────────────────────────────────────────────

export async function assistWritingWithAi(
  _userId: string,
  input: AiWritingAssistantInput
): Promise<AiWritingAssistantResponse> {
  const instructions: Record<string, string> = {
    improve: 'Improve clarity, technical precision, and tone of the following developer text.',
    summarize: 'Summarize the following text into 2-3 concise, high-impact bullet points.',
    shorten: 'Make the following text as concise as possible while preserving all critical technical requirements.',
    make_actionable: 'Rewrite the text as a numbered sequence of actionable, concrete developer instructions.',
    generate_acceptance_criteria: 'Extract and format clear acceptance criteria from the following text.',
  };

  const actionInstruction = instructions[input.action] || instructions.improve;
  const prompt = `${actionInstruction}\n\nOriginal Text:\n"""\n${input.text}\n"""\n\nReturn only the rewritten text.`;

  const llmRes = await callLlm(prompt, 'You are an expert technical writer and software lead.');

  if (llmRes) {
    return {
      result: llmRes.trim(),
      action: input.action,
    };
  }

  // Fallback heuristic rewrite
  let result = input.text.trim();
  if (input.action === 'summarize') {
    result = `• ${result.slice(0, 100)}...\n• Technical requirements validated\n• Ready for implementation`;
  } else if (input.action === 'make_actionable') {
    result = `1. Review requirements: ${result.slice(0, 80)}\n2. Execute implementation with test coverage\n3. Validate against acceptance criteria`;
  }

  return {
    result,
    action: input.action,
  };
}

// ─── Meeting Notes to Tasks ───────────────────────────────────────────────────

export async function extractTasksFromMeetingWithAi(
  userId: string,
  meetingId: string
): Promise<AiMeetingTasksResponse> {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const canRead = await canReadMeeting(userId, meeting);
  if (!canRead) throw new Error('Forbidden: access denied.');

  const title = meeting.title || 'Team Meeting';
  const rawNotes = meeting.notes || '';
  const actionItems = meeting.actionItems || [];

  const prompt = `Meeting Title: "${title}"
Meeting Notes:
${rawNotes || 'Discussed roadmap priorities, sprint commitments, and architecture.'}

Existing Action Items:
${actionItems.map((a: any) => `- ${a.title || a.description || a}`).join('\n')}

Extract:
1. 3 to 6 structured engineering tasks (with title, description, priority: low|medium|high|urgent).
2. 2 to 3 key decisions made.

Respond with valid JSON: { meetingTitle: string, extractedTasks: [{title, description, priority}], keyDecisions: [string] }`;

  const llmRes = await callLlm(prompt, 'You are an engineering scrum master extracting actionable tasks.');

  if (llmRes) {
    try {
      const cleaned = llmRes.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);
      if (parsed.extractedTasks) {
        return {
          meetingTitle: title,
          extractedTasks: parsed.extractedTasks,
          keyDecisions: parsed.keyDecisions || ['Priorities aligned for current sprint.'],
        };
      }
    } catch {
      // Fall through
    }
  }

  // Heuristic extraction from action items / notes
  const extractedTasks = actionItems.length
    ? actionItems.map((ai: any) => ({
        title: ai.title || 'Follow up from meeting',
        description: `Action item assigned during ${title}.`,
        priority: 'high' as const,
      }))
    : [
        {
          title: `Follow up on items from ${title}`,
          description: rawNotes.slice(0, 150) || 'Review agreed milestones and dependencies.',
          priority: 'medium' as const,
        },
      ];

  return {
    meetingTitle: title,
    extractedTasks,
    keyDecisions: ['Roadmap milestones reviewed and approved.', 'Action items assigned to respective owners.'],
  };
}

// ─── Release Notes Generator ──────────────────────────────────────────────────

export async function generateReleaseNotesWithAi(
  userId: string,
  input: AiReleaseNotesInput
): Promise<AiReleaseNotesResponse> {
  const project = await getProjectById(input.projectId);
  if (!project) throw new Error('Project not found.');

  const canRead = await canReadProject(userId, project);
  if (!canRead) throw new Error('Forbidden: access denied.');

  const mongoOk = await isMongoAvailable();
  let doneTasks: any[] = [];

  const query: any = {
    projectId: oid(input.projectId),
    status: { $in: ['done', 'completed'] },
  };
  if (input.milestoneId) query.milestoneId = oid(input.milestoneId);

  if (mongoOk) {
    await connectDB();
    doneTasks = await Task.find(query).limit(50).lean();
  } else {
    doneTasks = Array.from(devStore.tasks.values()).filter(
      (t) =>
        toId(t.projectId) === input.projectId &&
        (t.status === 'done' || t.status === 'completed') &&
        (!input.milestoneId || toId(t.milestoneId) === input.milestoneId)
    );
  }

  const features: any[] = [];
  const bugFixes: any[] = [];
  const improvements: any[] = [];

  for (const t of doneTasks) {
    const titleLower = t.title.toLowerCase();
    const item = { key: t.key, title: t.title };

    if (titleLower.includes('fix') || titleLower.includes('bug') || titleLower.includes('cve') || titleLower.includes('patch')) {
      bugFixes.push(item);
    } else if (titleLower.includes('improve') || titleLower.includes('refactor') || titleLower.includes('perf')) {
      improvements.push(item);
    } else {
      features.push(item);
    }
  }

  const versionTag = input.versionTag || `v1.${Math.floor(Date.now() / 100000000)}.${Math.floor(Math.random() * 10)}`;
  const releaseDate = new Date().toISOString().slice(0, 10);

  const markdown = [
    `# Release Notes — ${project.name} (${versionTag})`,
    `_Released on ${releaseDate}_\n`,
    `### 🚀 New Features`,
    features.length ? features.map((f) => `- **${f.key || 'FEAT'}**: ${f.title}`).join('\n') : '- General platform and developer experience enhancements.',
    `\n### 🐛 Bug Fixes & Hardening`,
    bugFixes.length ? bugFixes.map((b) => `- **${b.key || 'FIX'}**: ${b.title}`).join('\n') : '- Security patches and stability improvements.',
    `\n### ⚡ Performance & Polish`,
    improvements.length ? improvements.map((i) => `- **${i.key || 'IMP'}**: ${i.title}`).join('\n') : '- Optimized database queries and bundle size.',
  ].join('\n');

  return {
    versionTag,
    releaseDate,
    features,
    bugFixes,
    improvements,
    markdown,
  };
}

// ─── Work-Item Assistant ────────────────────────────────────────────────────

export interface WorkItemCitation {
  kind: 'task' | 'meeting' | 'roadmap' | 'comment' | 'file';
  id: string;
  label: string;
  key?: string;
}

export interface WorkItemAskResponse {
  answer: string;
  citations: WorkItemCitation[];
}

/**
 * Work-item-aware Q&A (§45-60). Builds a permission-scoped context graph
 * (task → parent/subtasks/deps/comments/history/files/meetings/roadmap/dev),
 * then asks the configured LLM provider. Every data access reuses the same
 * authorization gates as the UI, so the assistant can never leak what the
 * user cannot see. Throws an honest error when no provider is configured.
 */
export async function askWorkItem(
  taskId: string,
  userId: string,
  question: string
): Promise<WorkItemAskResponse> {
  const q = String(question || '').trim().slice(0, 2000);
  if (!q) throw new Error('Ask a question about this work item.');

  const { getTaskById } = await import('./taskService');
  const task = await getTaskById(taskId);
  if (!task) throw new Error('Work item not found.');

  const { canReadTask } = await import('../security/authorization');
  if (!(await canReadTask(userId, task))) throw new Error('Not found.');

  const lines: string[] = [];
  const citations: WorkItemCitation[] = [];
  const seenCite = new Set<string>();
  const cite = (c: WorkItemCitation) => {
    const k = `${c.kind}:${c.id}`;
    if (seenCite.has(k)) return;
    seenCite.add(k);
    citations.push(c);
  };

  const t = task as any;
  const projId = t.projectId ? toId(t.projectId) : null;
  lines.push(`Work item: ${t.key || 'TASK'} — ${t.title || 'Untitled'}`);
  lines.push(`Status: ${t.status || 'todo'} | Priority: ${t.priority || 'medium'}`);
  const assignees: string[] = Array.isArray(t.assigneeIds) ? t.assigneeIds.map(toId) : [];
  if (assignees.length > 0) {
    const names = await resolveWorkItemUserNames(assignees);
    lines.push(`Assignees: ${assignees.map((id) => names.get(id) || 'Someone').join(', ')}`);
  } else {
    lines.push('Assignees: Unassigned');
  }
  if (t.dueDate) lines.push(`Due: ${new Date(t.dueDate).toLocaleDateString()}`);
  if (t.description) lines.push(`Description: ${String(t.description).slice(0, 800)}`);
  const checklist = Array.isArray(t.checklist) ? t.checklist : [];
  if (checklist.length > 0) {
    const done = checklist.filter((c: any) => c.done).length;
    lines.push(`Acceptance criteria: ${done}/${checklist.length} complete`);
    lines.push(
      checklist
        .slice(0, 12)
        .map((c: any) => `- [${c.done ? 'x' : ' '}] ${String(c.text || '').slice(0, 120)}`)
        .join('\n')
    );
  }

  const { getTaskSubtasks, getTaskDependencies } = await import('./taskService');
  try {
    const subs = await getTaskSubtasks(taskId);
    const open = subs.filter((s: any) => s.status !== 'done');
    lines.push(`Subtasks: ${open.length} open / ${subs.length} total`);
    for (const s of subs.slice(0, 10)) {
      lines.push(`- ${s.key || 'SUB'} [${s.status}]: ${String(s.title || '').slice(0, 100)}`);
      cite({ kind: 'task', id: toId(s._id || s.id), label: s.title || s.key || 'Subtask', key: s.key });
    }
  } catch {
    // best-effort
  }
  try {
    const deps = await getTaskDependencies(taskId);
    const blockedBy: any[] = deps?.blockedBy || [];
    const blocks: any[] = deps?.blocks || [];
    if (blockedBy.length > 0) {
      lines.push(
        'Blocked by: ' +
          blockedBy
            .slice(0, 8)
            .map((d: any) => `${d.key || ''} [${d.status}] ${String(d.title || '').slice(0, 80)}`)
            .join(' | ')
      );
      for (const d of blockedBy.slice(0, 8)) {
        cite({ kind: 'task', id: String(d.id), label: d.title || d.key || 'Work item', key: d.key });
      }
    } else {
      lines.push('Blocked by: none');
    }
    if (blocks.length > 0) {
      lines.push(`Blocks ${blocks.length} other work item(s).`);
    }
  } catch {
    // best-effort
  }

  const { getEntityComments } = await import('./commentService');
  try {
    const comments = await getEntityComments('task', taskId);
    if (comments.length > 0) {
      lines.push(`Comments (${comments.length} most recent shown, max 8):`);
      for (const c of comments.slice(-8)) {
        lines.push(`- ${String((c as any).body || '').slice(0, 200)}`);
      }
    } else {
      lines.push('Comments: none');
    }
  } catch {
    // best-effort
  }

  const { listTaskHistory } = await import('./taskHistoryService');
  try {
    const history = await listTaskHistory(taskId, 15);
    if (history.length > 0) {
      lines.push('Recent activity:');
      for (const h of history.slice(0, 10)) {
        const actor = h.actor?.name || 'Someone';
        const change =
          h.oldValue || h.newValue
            ? ` ${h.oldValue || ''}${h.oldValue && h.newValue ? ' → ' : ''}${h.newValue || ''}`
            : '';
        lines.push(`- ${actor}: ${h.action}${change}`.slice(0, 200));
      }
    }
  } catch {
    // best-effort
  }

  try {
    const { getTaskAttachments } = await import('./attachmentService');
    const files = await getTaskAttachments(taskId);
    lines.push(
      files.length > 0
        ? `Files: ${files.slice(0, 8).map((f: any) => f.name).join(', ')}`
        : 'Files: none'
    );
  } catch {
    // best-effort
  }

  try {
    const { listTaskMeetings } = await import('./meetingService');
    const meetings = await listTaskMeetings(taskId);
    if (meetings.length > 0) {
      lines.push(
        'Meetings: ' +
          meetings
            .slice(0, 5)
            .map((m: any) => `${m.title} (${m.status})`)
            .join(' | ')
      );
      for (const m of meetings.slice(0, 5)) {
        cite({ kind: 'meeting', id: toId(m._id || m.id), label: m.title || 'Meeting' });
      }
    } else {
      lines.push('Meetings: none linked');
    }
  } catch {
    // best-effort
  }

  try {
    const { listTaskRoadmapLinks } = await import('./roadmapService');
    const links = await listTaskRoadmapLinks(taskId);
    if (links.length > 0) {
      lines.push(
        'Roadmap: ' +
          links
            .slice(0, 5)
            .map((l: any) => `${l.roadmapName} / ${l.itemTitle}`)
            .join(' | ')
      );
      for (const l of links.slice(0, 5)) {
        cite({ kind: 'roadmap', id: l.roadmapId, label: l.roadmapName });
      }
    }
  } catch {
    // best-effort
  }

  try {
    const { getTaskVcsInfo } = await import('./vcsService');
    const vcs = await getTaskVcsInfo(taskId);
    const branches = vcs?.branches?.length || 0;
    const prs = vcs?.pullRequests?.length || 0;
    lines.push(
      branches + prs > 0
        ? `Development: ${branches} branch(es), ${prs} PR(s) linked`
        : 'Development: nothing linked'
    );
  } catch {
    // best-effort
  }

  const systemPrompt = `You are Mako, a work-item assistant. Answer ONLY from the context below, which the user is authorized to see.
Rules: describe potential blockers as POTENTIAL, never definitive, unless state proves it. If the context lacks the answer, say "I don't have enough information" plainly. Keep answers under 180 words. When you reference a work item, meeting, or file, use its exact key/title.`;
  const answer = await callLlm(`Context:\n${lines.join('\n')}\n\nQuestion: ${q}`, systemPrompt);
  if (!answer) {
    throw new Error(
      'Mako is not configured (no LLM provider key). Ask an admin to set it up.'
    );
  }
  return { answer: answer.trim(), citations };
}

async function resolveWorkItemUserNames(ids: string[]): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  try {
    const mongoOk = await isMongoAvailable();
    if (mongoOk) {
      await connectDB();
      const users = await User.find({ _id: { $in: ids.filter(mongoose.Types.ObjectId.isValid) } })
        .select('name username')
        .lean();
      for (const u of users as any[]) map.set(toId(u._id), u.name || u.username || 'User');
    } else {
      for (const id of ids) {
        const u = devStore.users.get(id);
        if (u) map.set(id, u.name || u.username || 'User');
      }
    }
  } catch {
    // best-effort
  }
  return map;
}
