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

// ─── LLM Provider Client ──────────────────────────────────────────────────────

async function callLlm(prompt: string, systemPrompt?: string): Promise<string | null> {
  const openaiKey = process.env.OPENAI_API_KEY;
  const geminiKey = process.env.GEMINI_API_KEY;
  const anthropicKey = process.env.ANTHROPIC_API_KEY;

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
            { role: 'system', content: systemPrompt || 'You are Klyro AI, a developer platform assistant.' },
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
      // Fall through to other providers or heuristic
    }
  }

  if (geminiKey) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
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
      }
    } catch {
      // Fall through
    }
  }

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
          system: systemPrompt || 'You are Klyro AI, a developer platform assistant.',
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
