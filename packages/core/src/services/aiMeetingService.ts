import mongoose from 'mongoose';
import { connectDB, Meeting, User } from '@klyro/db';
import { isMongoAvailable, devStore } from '../devStore';
import { canReadMeeting } from '../security/authorization';
import { getMeetingById, updateMeeting, linkTaskToMeeting } from './meetingService';
import { createTask } from './taskService';
import { callLlmPublic } from './aiService';
import type { AiMeetingSummaryResponse, AiDraftTask } from '@klyro/types';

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
