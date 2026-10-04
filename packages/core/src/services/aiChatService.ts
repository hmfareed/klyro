import mongoose from 'mongoose';
import { connectDB } from '@klyro/db';
import { isMongoAvailable } from '../devStore';
import {
  generateProjectSummary,
  identifyProjectBlockers,
  generateDailyStandup,
  breakdownTaskWithAi,
  assistWritingWithAi,
  generateReleaseNotesWithAi,
  callLlmPublic,
  callLlmWithHistory,
  type LlmMessage,
} from './aiService';
import type { AiChatMessageInput, AiChatResponse, AiEventDraft } from '@klyro/types';


function toOid(id?: string | null): mongoose.Types.ObjectId | null {
  if (!id || !mongoose.Types.ObjectId.isValid(id)) return null;
  return new mongoose.Types.ObjectId(id);
}


/**
 * Detected intent from a natural language user message.
 * Routes to the appropriate existing AI service function.
 */
export type AiIntent =
  | 'project_summary'
  | 'blockers'
  | 'standup'
  | 'task_breakdown'
  | 'writing_assist'
  | 'release_notes'
  | 'task_search'
  | 'meeting_summary'
  | 'schedule_event'
  | 'freeform';

/**
 * Classify the user's message into one of the known intents.
 * Uses keyword matching as a fast, zero-cost first pass before LLM.
 */
export function detectIntent(message: string): AiIntent {
  const m = message.toLowerCase();

  // Calendar / Meeting scheduling intent
  if (
    /\b(schedule|book|set up|create|plan|organize)\b.*\b(meeting|event|sync|standup|call|calendar|retro|retrospective|review|session)\b/i.test(m) ||
    /\b(add to|put on)\b.*\bcalendar\b/i.test(m) ||
    /\bcalendar event\b/i.test(m)
  ) {
    return 'schedule_event';
  }

  if (/\b(summar(ize|y)|overview|status|progress|how (are|is) (we|it) doing|project (status|update))\b/.test(m)) {
    return 'project_summary';
  }
  if (/\b(block(er|ed|ing)|stuck|at risk|overdue|risk|delay|behind)\b/.test(m)) {
    return 'blockers';
  }
  if (/\b(standup|stand(\s|-)up|daily|yesterday|today|what did (i|we)|scrum)\b/.test(m)) {
    return 'standup';
  }
  if (/\b(break(down| down)|subtask|split|decompose|story point|estimate|acceptance criteria)\b/.test(m)) {
    return 'task_breakdown';
  }
  if (/\b(rewrite|improve|shorten|summarize|make (it )?actionable|write|draft|criteria|description)\b/.test(m)) {
    return 'writing_assist';
  }
  if (/\b(release (notes?|log)|changelog|what('s|\s+is) (done|completed|shipped|released)|version)\b/.test(m)) {
    return 'release_notes';
  }
  if (/\b(find|search|look (for|up)|where|what task|which task|show me)\b/.test(m)) {
    return 'task_search';
  }
  if (/\b(meeting|transcript|summary of (the )?meeting|action items? from)\b/.test(m)) {
    return 'meeting_summary';
  }

  return 'freeform';
}


/**
 * Fast-path response engine for basic conversational courtesies, greetings, and small talk.
 * Returns an immediate string response if matched, bypassing heavy DB retrieval and remote LLM round-trips.
 */
export function getFastPathResponse(message: string): string | null {
  const clean = message
    .trim()
    .toLowerCase()
    .replace(/[!?.…~,]+$/, '')
    .trim();

  // 1. Greetings
  if (/^(hi|hello|hey|hey mako|hi mako|hello mako|hi there|hello there|hey there|good morning|good afternoon|good evening|yo|sup|greetings)$/i.test(clean)) {
    const greetings = [
      "Hey! How can I help with your project or tasks today?",
      "Hello! Ready when you are. What would you like to work on?",
      "Hey there! I'm here. What's on your mind?",
      "Hi! How can I assist you and your team today?",
    ];
    return greetings[Math.floor(Math.random() * greetings.length)];
  }

  // 2. Small talk / Wellbeing
  if (/^(how are you|how are you doing|how's it going|how are things|how are you today|how's your day)$/i.test(clean)) {
    const responses = [
      "Doing great, thanks for asking! Ready to help with code, tasks, or calendar. How can I assist you?",
      "All systems operational and ready to ship! How are your projects coming along?",
      "I'm doing well! What can I help you tackle next?",
    ];
    return responses[Math.floor(Math.random() * responses.length)];
  }

  // 3. Identity / Persona
  if (/^(who are you|what is your name|what's your name|tell me about yourself|are you an ai|what are you)$/i.test(clean)) {
    return "I'm Mako, your agile pair-programming copilot and technical assistant in Klyro. I help you track tasks, analyze sprint blockers, schedule team meetings, and answer engineering questions.";
  }

  // 4. Capabilities / Help
  if (/^(what can you do|how can you help|help me|what are your features|commands|what can i ask you)$/i.test(clean)) {
    return "Here's what I can do for you:\n• **Project summaries & sprint health**\n• **Identifying blockers and overdue risks**\n• **Drafting daily standups & release notes**\n• **Scheduling meetings directly onto your workspace calendar**\n• **Breaking down tasks into actionable subtasks**\n• **Answering technical and coding questions**\n\nWhat would you like to look at?";
  }

  // 5. Gratitude / Acknowledgments
  if (/^(thanks( a lot| a million| so much)?|thank you( so much| very much)?|thx|thanks mako|thank you mako|appreciate it|much appreciated)$/i.test(clean)) {
    const thanks = [
      "You're very welcome! Let me know if you need anything else.",
      "Anytime! Glad I could help.",
      "Happy to help! Let me know what's next.",
    ];
    return thanks[Math.floor(Math.random() * thanks.length)];
  }

  // 6. Agreement / Affirmation / Closure
  if (/^(ok|okay|got it|sounds good|perfect|awesome|cool|great|nice|understood|all right|alright)$/i.test(clean)) {
    const confirms = [
      "Sounds good! Let me know whenever you're ready.",
      "Got it! What would you like to tackle next?",
      "Great! I'm right here if you need anything.",
    ];
    return confirms[Math.floor(Math.random() * confirms.length)];
  }

  // 7. Readiness
  if (/^(are you ready|ready|you ready)$/i.test(clean)) {
    return "Ready whenever you are! What's on your agenda?";
  }

  // 8. Goodbyes
  if (/^(bye|goodbye|see you|see ya|talk later|have a good day|have a good one|bye bye)$/i.test(clean)) {
    return "Take care! Have a productive session, and catch you later.";
  }

  return null;
}

/**
 * Main entry point: process a user chat message.
 * 1. Checks fast-path cache for basic dialogue (<50ms)
 * 2. Detects intent
 * 3. Routes to the right AI service function
 * 4. Persists conversation + messages to DB
 * 5. Returns a structured AiChatResponse
 */
export async function processAiChatMessage(
  userId: string,
  input: AiChatMessageInput
): Promise<AiChatResponse> {
  const hasAttachments = !!input.attachments && input.attachments.some((a) => a.text);
  const intent: AiIntent = hasAttachments ? 'freeform' : detectIntent(input.message);
  const isProjectAware = input.projectAware !== false;

  let answer = '';
  let citations: AiChatResponse['citations'] = [];
  let eventDraft: AiEventDraft | null = null;

  try {
    const fastAnswer = !hasAttachments ? getFastPathResponse(input.message) : null;
    if (fastAnswer) {
      answer = fastAnswer;
    } else if (!isProjectAware && intent !== 'writing_assist') {
      // If project awareness is explicitly disabled, route all non-writing requests to general freeform chat
      answer = await freeformWorkspaceChat(userId, input);
    } else {
      switch (intent) {
        case 'schedule_event': {
          const { draftMeetingSchedule } = await import('./aiMeetingService');
          const result = await draftMeetingSchedule(
            userId,
            input.workspaceId || '',
            input.message,
            input.projectId || undefined
          );
          answer = result.answer;
          eventDraft = result.eventDraft;
          citations = [
            {
              kind: 'meeting' as const,
              id: 'draft-meeting',
              label: result.eventDraft.title,
            },
          ];
          break;
        }

        case 'project_summary': {
          if (!input.projectId) {
            answer = 'Please open or select a project first so I can summarize it for you.';
            break;
          }
          const result = await generateProjectSummary(userId, input.projectId);
          answer = result.summary + '\n\n' + result.highlights.map((h) => `• ${h}`).join('\n');
          citations = result.citations.map((c) => ({
            kind: 'task' as const,
            id: c.id,
            label: c.title,
            key: c.key,
          }));
          break;
        }

        case 'blockers': {
          if (!input.projectId) {
            answer = 'Please open or select a project first so I can analyze blockers.';
            break;
          }
          const result = await identifyProjectBlockers(userId, input.projectId);
          if (result.blockers.length === 0) {
            answer = `No blockers detected. Overall risk level is **${result.riskLevel}**. The sprint looks healthy!`;
          } else {
            answer =
              `Found **${result.blockers.length} blocker(s)** — Risk level: **${result.riskLevel}**\n\n` +
              result.blockers
                .map((b) => `• **${b.taskKey || b.title}**: ${b.reason} → _${b.suggestedAction}_`)
                .join('\n');
          }
          citations = result.blockers.map((b) => ({
            kind: 'task' as const,
            id: b.taskId,
            label: b.title,
            key: b.taskKey,
          }));
          break;
        }

        case 'standup': {
          const result = await generateDailyStandup(
            userId,
            input.workspaceId || '',
            input.projectId || undefined
          );
          answer = result.summaryText;
          break;
        }

        case 'release_notes': {
          if (!input.projectId) {
            answer = 'Please open or select a project first so I can generate release notes.';
            break;
          }
          const result = await generateReleaseNotesWithAi(userId, { projectId: input.projectId });
          answer = result.markdown;
          break;
        }

        case 'writing_assist': {
          // Route to the dedicated writing assistant service
          const result = await assistWritingWithAi(userId, {
            text: input.message,
            action: 'improve',
          });
          answer = result.result;
          break;
        }

        case 'freeform':
        case 'task_search':
        case 'meeting_summary':
        default: {
          // Use free-form LLM call with workspace context + conversation history
          answer = await freeformWorkspaceChat(userId, input);
          break;
        }
      }
    }
  } catch (err: any) {

    answer = err.message?.includes('not configured')
      ? 'Mako is not configured yet. Please add an NVIDIA_API_KEY (or OpenAI/Gemini/Anthropic) to the environment.'
      : `I encountered an error: ${err.message}`;
  }

  // Persist to DB
  const { conversationId, messageId } = await persistConversation(
    userId,
    input,
    intent,
    answer,
    citations,
    eventDraft
  );

  return {
    conversationId,
    messageId,
    answer,
    intent,
    citations,
    eventDraft,
  };
}


/**
 * Appends attached file contents to a user message for the LLM.
 * `perFileCap` limits how much of each file is included (used for older turns).
 */
function withAttachments(
  message: string,
  attachments?: { name: string; text?: string }[] | null,
  perFileCap = 60_000
): string {
  const atts = (attachments || []).filter((a) => a && a.text);
  if (atts.length === 0) return message;
  const blocks = atts.map((a) => {
    const t = a.text as string;
    const body = t.length > perFileCap ? t.slice(0, perFileCap) + '\n…[truncated]' : t;
    return `--- ATTACHED FILE: ${a.name} ---\n${body}\n--- END OF ${a.name} ---`;
  });
  return `${message}\n\nThe user attached the following file(s). Use their contents to answer.\n\n${blocks.join('\n\n')}`;
}

/**
 * Long-term memory: builds a compact digest of the user's most recent OTHER
 * conversations (title + last exchange) so Mako can recall earlier chats.
 * Returns an empty string when there is nothing to recall.
 */
async function loadConversationMemory(
  userId: string,
  input: AiChatMessageInput
): Promise<string> {
  try {
    if (!(await isMongoAvailable())) return '';
    const userOid = toOid(userId);
    if (!userOid) return '';
    await connectDB();
    const { AiConversation, AiMessage } = await import('@klyro/db');

    const query: any = { userId: userOid };
    const wsOid = toOid(input.workspaceId);
    if (wsOid) query.workspaceId = wsOid;
    const currentOid = toOid(input.conversationId);
    if (currentOid) query._id = { $ne: currentOid };

    const convs = (await AiConversation.find(query).sort({ updatedAt: -1 }).limit(5).lean()) as any[];
    if (convs.length === 0) return '';

    const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + '…' : s).replace(/\s+/g, ' ');
    const lines: string[] = [];
    for (const c of convs) {
      const msgs = (await AiMessage.find({ conversationId: c._id })
        .sort({ createdAt: -1 })
        .limit(2)
        .lean()) as any[];
      const lastUser = msgs.find((m) => m.role === 'user');
      const lastAssistant = msgs.find((m) => m.role === 'assistant');
      const when = new Date(c.updatedAt).toISOString().slice(0, 10);
      let line = `- [${when}] "${c.title}"`;
      if (lastUser) line += ` — user asked: ${clip(lastUser.content, 160)}`;
      if (lastAssistant) line += ` | you answered: ${clip(lastAssistant.content, 200)}`;
      lines.push(line);
    }

    return `\n\nMEMORY — the user's recent previous conversations with you (most recent first). Use them only when relevant to recall context, preferences, or earlier decisions; do not mention this list unless asked:\n${lines.join('\n')}`;
  } catch (err: any) {
    console.error('[aiChatService] Error loading conversation memory:', err);
    return '';
  }
}

/**
 * Handles general freeform questions about the workspace.
 * Builds a light permission-scoped context, loads conversation history from DB,
 * then calls the LLM with the full multi-turn message array.
 */
async function freeformWorkspaceChat(
  userId: string,
  input: AiChatMessageInput
): Promise<string> {
  const isProjectAware = input.projectAware !== false;
  // 1. Gather live workspace context for the system prompt if projectAware is enabled
  const contextSections: string[] = [];

  if (isProjectAware) {
    try {
      // A. Gather meetings / calendar
      if (input.workspaceId) {
        const { getWorkspaceMeetings } = await import('./meetingService');
        const meetings = await getWorkspaceMeetings(input.workspaceId, {
          projectId: input.projectId || undefined,
        }).catch(() => []);

        if (meetings && meetings.length > 0) {
          const meetingLines = meetings.slice(0, 8).map((m: any) => {
            const start = m.scheduledStart ? new Date(m.scheduledStart).toLocaleString() : 'TBD';
            return `- "${m.title}" scheduled for ${start} (Status: ${m.status || 'scheduled'}${m.roomName ? `, Room: ${m.roomName}` : ''})`;
          });
          contextSections.push(`### UPCOMING MEETINGS & CALENDAR:\n${meetingLines.join('\n')}`);
        } else {
          contextSections.push(`### UPCOMING MEETINGS & CALENDAR:\nNo upcoming meetings scheduled in this workspace.`);
        }
      }

      // B. Gather active tasks if project or workspace is available
      if (input.projectId) {
        const { getProjectTasks } = await import('./taskService');
        const res = await getProjectTasks(input.projectId, { limit: 10 }).catch(() => null);
        const tasks: any[] = Array.isArray(res) ? res : (res as any)?.data || [];
        if (tasks.length > 0) {
          const taskLines = tasks.slice(0, 10).map((t: any) => {
            return `- [${t.key || 'TASK'}] ${t.title} (Status: ${t.status}, Priority: ${t.priority})`;
          });
          contextSections.push(`### ACTIVE PROJECT TASKS:\n${taskLines.join('\n')}`);
        }
      } else if (input.workspaceId) {
        const { getWorkspaceTasks } = await import('./taskService');
        const res = await getWorkspaceTasks(input.workspaceId, userId, { limit: 10 }).catch(() => null);
        const tasks: any[] = Array.isArray(res) ? res : (res as any)?.data || [];
        if (tasks.length > 0) {
          const taskLines = tasks.slice(0, 10).map((t: any) => {
            return `- [${t.key || 'TASK'}] ${t.title} (Status: ${t.status}, Priority: ${t.priority})`;
          });
          contextSections.push(`### RECENT WORKSPACE TASKS:\n${taskLines.join('\n')}`);
        }
      }
    } catch (err: any) {
      console.error('[aiChatService] Error gathering workspace context:', err);
    }
  }

  const workspaceContextPrompt = contextSections.length > 0
    ? `\n\nREAL-TIME WORKSPACE DATA:\n${contextSections.join('\n\n')}`
    : '';

  const memoryBlock = await loadConversationMemory(userId, input);

  const systemPrompt = (isProjectAware
    ? `You are Mako, the intelligent pair-programming, technical agile copilot, and scrum assistant built into the Klyro developer platform.
You have direct real-time access to the user's workspace, calendar, tasks, meetings, and projects.

Guidelines:
1. Your name is Mako. Always introduce yourself as Mako when asked your name or who you are.
2. Always understand and respond directly to the user's natural language question.
3. If the user asks about their calendar, schedule, or meetings (e.g. "Can you check my calendar", "Do I have any meetings today?"), inspect the REAL-TIME WORKSPACE DATA below and give a direct, helpful, and natural answer.
4. If the user asks about tasks, blockers, or what to work on, use the real tasks provided in the context.
5. If the user is just saying hello, asking "how are you", or asking a general question, reply warmly, conversationally, and naturally as an intelligent technical teammate.
6. NEVER respond with a rigid canned list of template bullets unless the user explicitly asks "what can you do?". Always converse naturally in clear Markdown.
7. Keep your responses concise, helpful, and technically accurate.${workspaceContextPrompt}`
    : `You are Mako, an intelligent coding and technical pair-programming assistant.
Your name is Mako. Workspace and project context injection is currently turned off by the user. Answer questions directly, clearly, and concisely in Markdown as an expert software engineer and technical copilot.`) + memoryBlock;


  // 2. Load prior messages from this conversation for multi-turn memory
  const historyMessages: LlmMessage[] = [];
  if (input.conversationId) {
    try {
      const mongoOk = await isMongoAvailable();
      if (mongoOk) {
        await connectDB();
        const { AiMessage } = await import('@klyro/db');
        const convOid = toOid(input.conversationId);
        if (convOid) {
          // Load last 12 messages (6 turns) for context — keeps token usage reasonable
          const priorDesc = await AiMessage.find({ conversationId: convOid })
            .sort({ createdAt: -1 })
            .limit(12)
            .lean();
          const prior = (priorDesc as any[]).reverse();
          for (const m of prior as any[]) {
            historyMessages.push({
              role: m.role as 'user' | 'assistant',
              content: m.role === 'user' ? withAttachments(m.content, m.attachments, 20_000) : m.content,
            });
          }
        }
      }
    } catch (err: any) {
      console.error('[aiChatService] Error loading conversation history:', err);
    }
  }

  // 3. Append the current user message to form the complete history
  const allMessages: LlmMessage[] = [
    ...historyMessages,
    { role: 'user', content: withAttachments(input.message, input.attachments) },
  ];

  // 4. Call the LLM with the full history
  const answer = await callLlmWithHistory(allMessages, systemPrompt);
  return answer || "I'm Mako, here to help with your projects, tasks, and meetings. Could you clarify what you'd like to check?";
}


/**
 * Persists the conversation and messages to MongoDB (or no-ops gracefully in dev).
 */
async function persistConversation(
  userId: string,
  input: AiChatMessageInput,
  intent: AiIntent,
  answer: string,
  citations: AiChatResponse['citations'],
  eventDraft?: AiEventDraft | null
): Promise<{ conversationId: string; messageId: string }> {
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) {
    return {
      conversationId: input.conversationId || `dev-conv-${Date.now()}`,
      messageId: `dev-msg-${Date.now()}`,
    };
  }

  try {
    await connectDB();
    const { AiConversation, AiMessage } = await import('@klyro/db');

    let conversationId = input.conversationId;
    const existingConvOid = toOid(conversationId);

    if (!conversationId || !existingConvOid) {
      const title = input.message.slice(0, 80) + (input.message.length > 80 ? '...' : '');
      const userOid = toOid(userId) || new mongoose.Types.ObjectId();
      const wsOid = toOid(input.workspaceId) || new mongoose.Types.ObjectId();
      const projOid = toOid(input.projectId);

      const conv = await AiConversation.create({
        workspaceId: wsOid,
        userId: userOid,
        projectId: projOid,
        title,
      });
      conversationId = conv._id.toString();
    } else {
      await AiConversation.findByIdAndUpdate(existingConvOid, { updatedAt: new Date() });
    }

    const convOid = toOid(conversationId) || new mongoose.Types.ObjectId();

    await AiMessage.create({
      conversationId: convOid,
      role: 'user',
      content: input.message,
      attachments: (input.attachments || []).map((a) => ({
        name: a.name,
        mimeType: a.mimeType,
        size: a.size,
        text: a.text,
      })),
      intent,
    });

    const assistantMsg = await AiMessage.create({
      conversationId: convOid,
      role: 'assistant',
      content: answer,
      intent,
      citations: (citations || []).map((c) => ({
        kind: c.kind,
        id: c.id,
        label: c.label,
        key: c.key,
      })),
      eventDraft: eventDraft || null,
    });

    return {
      conversationId,
      messageId: assistantMsg._id.toString(),
    };
  } catch (err: any) {

    console.error('[aiChatService] Error persisting conversation:', err);
    return {
      conversationId: input.conversationId || `fallback-conv-${Date.now()}`,
      messageId: `fallback-msg-${Date.now()}`,
    };
  }
}

/**
 * List recent AI conversations for a user in a workspace.
 */
export async function listAiConversations(
  userId: string,
  workspaceId?: string | null,
  projectId?: string | null,
  limit = 20
) {
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) return [];

  const userOid = toOid(userId);
  if (!userOid) return [];

  try {
    await connectDB();
    const { AiConversation } = await import('@klyro/db');

    const query: any = { userId: userOid };
    const wsOid = toOid(workspaceId);
    if (wsOid) query.workspaceId = wsOid;
    const projOid = toOid(projectId);
    if (projOid) query.projectId = projOid;

    const convs = await AiConversation.find(query)
      .sort({ updatedAt: -1 })
      .limit(limit)
      .lean();

    return convs.map((c: any) => ({
      id: c._id.toString(),
      title: c.title,
      projectId: c.projectId?.toString() || null,
      createdAt: c.createdAt.toISOString(),
      updatedAt: c.updatedAt.toISOString(),
    }));
  } catch (err: any) {
    console.error('[aiChatService] Error listing conversations:', err);
    return [];
  }
}

/**
 * Get a single conversation with its messages.
 */
export async function getAiConversation(conversationId: string, userId: string) {
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) return null;

  const convOid = toOid(conversationId);
  const userOid = toOid(userId);
  if (!convOid || !userOid) return null;

  try {
    await connectDB();
    const { AiConversation, AiMessage } = await import('@klyro/db');

    const conv = await AiConversation.findOne({
      _id: convOid,
      userId: userOid,
    }).lean();

    if (!conv) return null;

    const msgs = await AiMessage.find({
      conversationId: convOid,
    })
      .sort({ createdAt: 1 })
      .lean();

    const c = conv as any;
    return {
      conversation: {
        id: c._id.toString(),
        title: c.title,
        projectId: c.projectId?.toString() || null,
        createdAt: c.createdAt.toISOString(),
        updatedAt: c.updatedAt.toISOString(),
      },
      messages: msgs.map((m: any) => ({
        id: m._id.toString(),
        role: m.role as 'user' | 'assistant',
        content: m.content,
        intent: m.intent,
        citations: m.citations || [],
        eventDraft: m.eventDraft || null,
        scheduledMeeting: m.scheduledMeeting || null,
        attachments: (m.attachments || []).map((a: any) => ({ name: a.name, mimeType: a.mimeType, size: a.size })),
        createdAt: m.createdAt.toISOString(),
      })),

    };
  } catch (err: any) {
    console.error('[aiChatService] Error fetching conversation:', err);
    return null;
  }
}

/**
 * Attach a confirmed calendar meeting to an assistant message so a reload
 * restores the "Added to Calendar" state instead of reverting to a pending
 * draft (which would allow double-booking).
 */
export async function attachScheduledMeetingToMessage(
  messageId: string,
  userId: string,
  meeting: any
): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) return false;

  const msgOid = toOid(messageId);
  const userOid = toOid(userId);
  if (!msgOid || !userOid) return false;

  try {
    await connectDB();
    const { AiConversation, AiMessage } = await import('@klyro/db');

    const msg = await AiMessage.findById(msgOid).lean();
    if (!msg || (msg as any).role !== 'assistant') return false;

    const conv = await AiConversation.findOne({
      _id: (msg as any).conversationId,
      userId: userOid,
    }).lean();
    if (!conv) return false;

    await AiMessage.findByIdAndUpdate(msgOid, { scheduledMeeting: meeting || null });
    await AiConversation.findByIdAndUpdate((conv as any)._id, { updatedAt: new Date() });
    return true;
  } catch (err: any) {
    console.error('[aiChatService] Error attaching scheduled meeting:', err);
    return false;
  }
}

/**
 * Delete a conversation and all its messages.
 */
export async function deleteAiConversation(conversationId: string, userId: string): Promise<boolean> {
  const mongoOk = await isMongoAvailable();
  if (!mongoOk) return false;

  const convOid = toOid(conversationId);
  const userOid = toOid(userId);
  if (!convOid || !userOid) return false;

  try {
    await connectDB();
    const { AiConversation, AiMessage } = await import('@klyro/db');

    const conv = await AiConversation.findOne({
      _id: convOid,
      userId: userOid,
    });

    if (!conv) return false;

    await AiMessage.deleteMany({ conversationId: convOid });
    await conv.deleteOne();
    return true;
  } catch (err: any) {
    console.error('[aiChatService] Error deleting conversation:', err);
    return false;
  }
}

