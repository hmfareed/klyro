import mongoose from 'mongoose';
import { connectDB, Meeting, User } from '@klyro/db';
import { isMongoAvailable, devStore } from '../devStore';
import { canReadMeeting } from '../security/authorization';
import { getMeetingById, updateMeeting, linkTaskToMeeting, getWorkspaceMeetings } from './meetingService';
import { createTask } from './taskService';
import { callLlmPublic } from './aiService';
import type { AiMeetingSummaryResponse, AiDraftTask, AiEventDraft } from '@klyro/types';


function toId(v: any): string {
  return v?.toString?.() ?? String(v);
}

/**
 * Generate (or retrieve existing) AI-synthesized intelligence for a meeting:
 * 1. Executive Summary
 * 2. Key Decisions Made
 * 3. Structured Action Items
 * 4. Candidate Tasks (with priority & suggested assignees)
 *
 * Persists the resulting aiSummary and keyDecisions back onto the Meeting document.
 */
export async function generateMeetingSummary(
  userId: string,
  meetingId: string,
  forceRefresh = false
): Promise<AiMeetingSummaryResponse> {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const canRead = await canReadMeeting(userId, meeting);
  if (!canRead) throw new Error('Forbidden: you do not have access to this meeting.');

  // If already generated and not forcing refresh, return stored summary
  if (!forceRefresh && meeting.aiSummary && meeting.aiSummary.trim().length > 0) {
    const rawActionItems = meeting.actionItems || [];
    const extractedTasks: AiDraftTask[] = rawActionItems.map((ai: any) => ({
      title: ai.text || 'Action item',
      description: `Action item from meeting "${meeting.title}"`,
      priority: 'medium' as const,
      suggestedAssigneeId: ai.assigneeId ? toId(ai.assigneeId) : undefined,
    }));

    return {
      meetingId,
      meetingTitle: meeting.title,
      summary: meeting.aiSummary,
      keyDecisions: meeting.keyDecisions || [],
      actionItems: rawActionItems.map((ai: any) => ({
        id: ai.id,
        text: ai.text,
        suggestedAssigneeId: ai.assigneeId ? toId(ai.assigneeId) : undefined,
      })),
      extractedTasks,
    };
  }

  // Assemble meeting context
  const title = meeting.title || 'Team Meeting';
  const notes = meeting.notes || '';
  const agendaList = (meeting.agenda || []).map((a: any) => `- [${a.done ? 'x' : ' '}] ${a.text}`).join('\n');
  const existingActions = (meeting.actionItems || []).map((a: any) => `- ${a.text}`).join('\n');

  const prompt = `Meeting Title: "${title}"
${notes ? `\nMeeting Notes:\n"""\n${notes}\n"""` : ''}
${agendaList ? `\nAgenda:\n${agendaList}` : ''}
${existingActions ? `\nExisting Action Items:\n${existingActions}` : ''}

Analyze this engineering meeting and output JSON with:
1. "summary": A crisp 2-to-3 sentence executive summary of what was discussed, progress shared, and current direction.
2. "keyDecisions": An array of 2 to 4 concrete decisions agreed upon.
3. "actionItems": An array of objects with { "text": string } for commitments made.
4. "extractedTasks": An array of 2 to 5 actionable software development tasks, each with:
   - "title": Clear imperative task title (e.g. "Implement Redis pub/sub listener")
   - "description": 1-2 sentence context
   - "priority": "low" | "medium" | "high" | "urgent"

Respond with strictly valid JSON format.`;

  const systemPrompt = 'You are Klyro AI, an expert technical agile meeting analyst and scrum master.';
  const llmRes = await callLlmPublic(prompt, systemPrompt);

  let summary = '';
  let keyDecisions: string[] = [];
  let actionItems: Array<{ id?: string; text: string; suggestedAssigneeId?: string }> = [];
  let extractedTasks: AiDraftTask[] = [];

  if (llmRes) {
    try {
      const cleaned = llmRes.replace(/```json/g, '').replace(/```/g, '').trim();
      const parsed = JSON.parse(cleaned);

      if (parsed.summary) summary = parsed.summary;
      if (Array.isArray(parsed.keyDecisions)) keyDecisions = parsed.keyDecisions;
      if (Array.isArray(parsed.actionItems)) {
        actionItems = parsed.actionItems.map((ai: any) => ({
          id: new mongoose.Types.ObjectId().toString(),
          text: typeof ai === 'string' ? ai : ai.text,
        }));
      }
      if (Array.isArray(parsed.extractedTasks)) {
        extractedTasks = parsed.extractedTasks.map((t: any) => ({
          title: t.title || 'Task from meeting',
          description: t.description || `Follow up item from "${title}".`,
          priority: ['low', 'medium', 'high', 'urgent'].includes(t.priority) ? t.priority : 'medium',
        }));
      }
    } catch {
      // Fall through to heuristic fallback below
    }
  }

  // Fallback heuristic if LLM unavailable or JSON parse failed
  if (!summary) {
    summary = `The team met for "${title}". Key updates were shared, action items were reviewed, and priorities were established for ongoing sprint deliverables.`;
    keyDecisions = [
      'Agreed to proceed with current sprint milestone scope.',
      'Action items assigned to respective module owners.',
    ];
    extractedTasks = (meeting.actionItems || []).map((ai: any) => ({
      title: ai.text || `Follow up from ${title}`,
      description: `Action item assigned during meeting "${title}".`,
      priority: 'high' as const,
      suggestedAssigneeId: ai.assigneeId ? toId(ai.assigneeId) : undefined,
    }));
    if (extractedTasks.length === 0) {
      extractedTasks.push({
        title: `Follow up on items from ${title}`,
        description: notes.slice(0, 200) || 'Review agreed roadmap deliverables.',
        priority: 'medium',
      });
    }
    actionItems = extractedTasks.map((t) => ({
      id: new mongoose.Types.ObjectId().toString(),
      text: t.title,
    }));
  }

  // Persist back to the meeting record
  const mongoOk = await isMongoAvailable();
  if (mongoOk) {
    await connectDB();
    await Meeting.findByIdAndUpdate(meetingId, {
      aiSummary: summary,
      keyDecisions,
    });
  } else {
    const memMeeting = devStore.meetings.get(meetingId);
    if (memMeeting) {
      memMeeting.aiSummary = summary;
      memMeeting.keyDecisions = keyDecisions;
    }
  }

  return {
    meetingId,
    meetingTitle: title,
    summary,
    keyDecisions,
    actionItems,
    extractedTasks,
  };
}

/**
 * Confirm and batch-create AI-extracted tasks in a project, then link
 * each created task back to the meeting (§12, §15, §17).
 */
export async function createConfirmedMeetingTasks(
  userId: string,
  meetingId: string,
  projectId: string,
  tasks: Array<{ title: string; description?: string; priority?: 'low' | 'medium' | 'high' | 'urgent'; assigneeId?: string }>
): Promise<{ createdCount: number; taskIds: string[] }> {
  const meeting = await getMeetingById(meetingId);
  if (!meeting) throw new Error('Meeting not found.');

  const canRead = await canReadMeeting(userId, meeting);
  if (!canRead) throw new Error('Forbidden: access denied.');

  const workspaceId = toId(meeting.workspaceId);
  const createdIds: string[] = [];

  for (const item of tasks) {
    if (!item.title?.trim()) continue;

    const created = await createTask(projectId, workspaceId, userId, {
      title: item.title.trim(),
      description: item.description?.trim(),
      priority: item.priority || 'medium',
      assigneeIds: item.assigneeId ? [item.assigneeId] : undefined,
    });

    const taskId = toId((created as any)._id || (created as any).id);
    createdIds.push(taskId);

    // Link created task back to the meeting
    try {
      await linkTaskToMeeting(meetingId, taskId, item.title.trim());
    } catch {
      // best-effort linking
    }
  }

  return {
    createdCount: createdIds.length,
    taskIds: createdIds,
  };
}

/**
 * Intelligently parse a natural language scheduling request into a structured event draft,
 * check for calendar conflicts against workspace meetings, and return a propose-then-confirm
 * response.
 */
export async function draftMeetingSchedule(
  userId: string,
  workspaceId: string,
  userMessage: string,
  projectId?: string
): Promise<{
  answer: string;
  eventDraft: AiEventDraft;
}> {
  const now = new Date();
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const dayOfWeek = days[now.getDay()];

  let projectName = '';
  if (projectId) {
    try {
      const { getProjectById } = await import('./projectService');
      const p = await getProjectById(projectId);
      if (p) projectName = p.name;
    } catch { /* ignore */ }
  }

  // Load existing meetings to detect potential schedule conflicts
  const existingMeetings = workspaceId
    ? await getWorkspaceMeetings(workspaceId).catch(() => [])
    : [];

  const prompt = `Current Reference Time: ${now.toISOString()} (${now.toUTCString()}, Day: ${dayOfWeek})
${projectName ? `Project Context: "${projectName}"` : ''}
User request: "${userMessage}"

You are an AI calendar event parser for a software team.
Extract and compute the intended event schedule from the user's message.
Requirements:
1. "title": Clean, professional event title (e.g. "Sprint Retrospective", "Architecture Review", "Team Sync", "Bug Triage").
2. "scheduledStart": An exact ISO-8601 UTC date string (e.g. "2026-10-03T14:00:00.000Z") computed relative to the Current Reference Time.
   - If the user says "tomorrow at 2pm", add 1 day to current reference date and set time to 14:00:00.
   - If the user says "Friday at 10am", calculate the upcoming Friday.
   - If no time is specified, default to 10:00:00 AM on the target date.
   - If no date is specified, choose the next business day at 10:00:00 AM.
3. "scheduledEnd": An exact ISO-8601 UTC date string. If duration is not specified, default to 30 or 60 minutes after scheduledStart.
4. "notes": 1-2 sentence description summarizing the meeting purpose or context.
5. "agenda": An array of 2 to 4 agenda topics for the discussion.

Respond with strictly valid JSON matching this schema with NO markdown code fences and NO surrounding text:
{
  "title": string,
  "scheduledStart": string,
  "scheduledEnd": string,
  "notes": string,
  "agenda": string[]
}`;

  let parsed: any = null;
  if (callLlmPublic) {
    const raw = await callLlmPublic(prompt, 'You are Klyro AI Calendar Assistant. Output only valid JSON.');
    if (raw) {
      try {
        const cleaned = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim();
        parsed = JSON.parse(cleaned);
      } catch (err) {
        console.error('[aiMeetingService] Failed to parse calendar draft JSON:', err);
      }
    }
  }

  // Fallback defaults if LLM did not return parseable JSON
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  tomorrow.setHours(14, 0, 0, 0);
  const tomorrowEnd = new Date(tomorrow.getTime() + 45 * 60 * 1000);

  const title = (parsed?.title || userMessage.replace(/^(schedule|book|set up|create)\s*(a|an)?\s*/i, '').slice(0, 60)).trim() || 'Team Meeting';
  let start = parsed?.scheduledStart ? new Date(parsed.scheduledStart) : tomorrow;
  if (isNaN(start.getTime())) start = tomorrow;

  let end = parsed?.scheduledEnd ? new Date(parsed.scheduledEnd) : tomorrowEnd;
  if (isNaN(end.getTime()) || end.getTime() <= start.getTime()) {
    end = new Date(start.getTime() + 45 * 60 * 1000);
  }

  const notes = parsed?.notes || `Scheduled via Klyro AI Assistant`;
  const agenda: string[] = Array.isArray(parsed?.agenda) && parsed.agenda.length > 0
    ? parsed.agenda
    : ['Review project progress and updates', 'Address blockers and open questions', 'Next steps and action items'];

  // Check for conflicts
  let conflictWarning: string | undefined;
  const startTime = start.getTime();
  const endTime = end.getTime();
  const conflict = existingMeetings.find((m: any) => {
    if (!m.scheduledStart || !m.scheduledEnd) return false;
    const mStart = new Date(m.scheduledStart).getTime();
    const mEnd = new Date(m.scheduledEnd).getTime();
    return startTime < mEnd && endTime > mStart;
  });

  if (conflict) {
    conflictWarning = `Note: You have an existing meeting "${conflict.title}" during this time window.`;
  }

  // Resolve team members to invite as attendees
  let availableMembers: Array<{ id: string; name: string; username: string }> = [];
  if (projectId) {
    try {
      const { getProjectMembers } = await import('./projectService');
      const pm = await getProjectMembers(projectId);
      availableMembers = (pm || []).map((m: any) => ({
        id: (m.userId?._id || m.userId || m.id)?.toString?.() || String(m.userId),
        name: m.user?.name || m.user?.username || 'Team Member',
        username: m.user?.username || '',
      }));
    } catch { /* ignore */ }
  }

  if (availableMembers.length === 0 && workspaceId) {
    try {
      const { getWorkspaceMembers } = await import('./workspaceService');
      const wm = await getWorkspaceMembers(workspaceId);
      availableMembers = (wm || []).map((m: any) => ({
        id: (m.userId?._id || m.userId || m.id)?.toString?.() || String(m.userId),
        name: m.user?.name || m.user?.username || 'Team Member',
        username: m.user?.username || '',
      }));
    } catch { /* ignore */ }
  }

  // Filter out the current user (host) and duplicates
  const currentUserIdStr = userId.toString();
  const otherMembersMap = new Map<string, { id: string; name: string; username: string }>();
  for (const m of availableMembers) {
    if (m.id && m.id !== currentUserIdStr && !otherMembersMap.has(m.id)) {
      otherMembersMap.set(m.id, m);
    }
  }
  const otherMembers = Array.from(otherMembersMap.values());

  const lowerMsg = userMessage.toLowerCase();
  const isTeamScope = /\b(team|everyone|all members|all hands|all-hands|sprint retro|retrospective|standup|project sync|group)\b/i.test(lowerMsg);

  // Check if specific members are mentioned by first name or username
  const matchedMembers = otherMembers.filter((m) => {
    if (!m.name && !m.username) return false;
    const firstName = m.name ? m.name.toLowerCase().split(' ')[0] : '';
    const username = m.username ? m.username.toLowerCase() : '';
    return (firstName.length > 2 && lowerMsg.includes(firstName)) || (username.length > 2 && lowerMsg.includes(username));
  });

  let participantIds: string[] = [];
  let participantNames: string[] = [];

  if (matchedMembers.length > 0) {
    participantIds = matchedMembers.map((m) => m.id);
    participantNames = matchedMembers.map((m) => m.name);
  } else if (isTeamScope && otherMembers.length > 0) {
    participantIds = otherMembers.map((m) => m.id);
    participantNames = otherMembers.map((m) => m.name);
  }

  const formattedDate = start.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const formattedStartTime = start.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const formattedEndTime = end.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

  const eventDraft: AiEventDraft = {
    title,
    scheduledStart: start.toISOString(),
    scheduledEnd: end.toISOString(),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    notes,
    agenda,
    projectId: projectId || undefined,
    projectName: projectName || undefined,
    conflictWarning,
    participantIds,
    participantNames,
  };

  const attendeePhrase = participantNames.length > 0
    ? ` with **${participantNames.length} attendee${participantNames.length > 1 ? 's' : ''}** (${participantNames.slice(0, 3).join(', ')}${participantNames.length > 3 ? ` +${participantNames.length - 3} more` : ''})`
    : '';

  const answer = `I've prepared a calendar event for **${title}** on **${formattedDate}** from **${formattedStartTime}** to **${formattedEndTime}**${attendeePhrase}${
    conflictWarning ? `\n\n⚠️ **${conflictWarning}**` : ''
  }.\n\nPlease review the details in the draft card below and confirm to schedule it on your team's calendar.`;

  return {
    answer,
    eventDraft,
  };
}


