'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Sparkles,
  Send,
  Loader2,
  Trash2,
  Plus,
  MessageSquare,
  TrendingUp,
  AlertCircle,
  Calendar,
  ListTodo,
  FileText,
  Search,
  ChevronRight,
  Bot,
  User,
  Paperclip,
  Clock,
  ArrowRight,
  CheckCircle2,
  Folder,
  Users,
  Zap,
} from 'lucide-react';

import type {
  AiChatResponse,
  AiConversationSummary,
  AiMessageRecord,
  AiEventDraft,
  AiTaskDraft,
} from '@klyro/types';
import { SharkAvatar } from './SharkAvatar';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  citations?: AiChatResponse['citations'];
  eventDraft?: AiEventDraft | null;
  scheduledMeeting?: any | null;
  isScheduling?: boolean;
  scheduleError?: string | null;
  taskDraft?: AiTaskDraft | null;
  createdTask?: any | null;
  isCreatingTask?: boolean;
  createTaskError?: string | null;
  createdAt: string;
  isLoading?: boolean;
}


interface AiChatPanelProps {
  workspaceId: string;
  projectId?: string;
  /** Whether project/workspace context injection is enabled */
  projectAware?: boolean;
  /** Controlled from parent (e.g. "Recent chats" button in tab bar) */
  externalShowHistory?: boolean;
  /** Fired after a draft is confirmed so parents (e.g. calendar) can refresh */
  onMeetingScheduled?: (meeting: any) => void;
  /** Fired after a task draft is confirmed so parent task boards can refresh */
  onTaskCreated?: (task: any) => void;
}


// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const diff = Date.now() - date.getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (days === 1) return 'Yesterday';
  return `${days} days ago`;
}

// ─── Intent meta ──────────────────────────────────────────────────────────────

const INTENT_META: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  project_summary: { label: 'Project Summary', icon: TrendingUp,  color: 'text-purple-500' },
  blockers:        { label: 'Blockers',         icon: AlertCircle, color: 'text-red-500' },
  standup:         { label: 'Standup',           icon: Calendar,    color: 'text-blue-500' },
  sprint_digest:   { label: 'Sprint Digest',     icon: Zap,         color: 'text-amber-500' },
  task_breakdown:  { label: 'Task Breakdown',    icon: ListTodo,    color: 'text-emerald-500' },
  writing_assist:  { label: 'Writing',           icon: FileText,    color: 'text-amber-500' },
  release_notes:   { label: 'Release Notes',     icon: Sparkles,    color: 'text-indigo-500' },
  task_search:     { label: 'Search',            icon: Search,      color: 'text-cyan-500' },
  schedule_event:  { label: 'Calendar Schedule', icon: Calendar,    color: 'text-purple-600' },
  create_task:     { label: 'Task Proposal',     icon: ListTodo,    color: 'text-emerald-500' },
  freeform:        { label: 'AI',                icon: Bot,         color: 'text-slate-500' },
};

// ─── Action cards ─────────────────────────────────────────────────────────────

const ACTION_CARDS = [
  {
    title: 'Summarize project',
    description: 'Get a quick overview of progress, recent updates and key changes.',
    prompt: 'Summarize the current project progress',
    icon: FileText,
    iconBg: 'bg-blue-50 dark:bg-blue-950/40',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    title: 'Sprint digest & health',
    description: 'Analyze sprint burndown, velocity and rollover risks.',
    prompt: 'Give me a sprint digest and burndown health report',
    icon: Zap,
    iconBg: 'bg-amber-50 dark:bg-amber-950/40',
    iconColor: 'text-amber-500 dark:text-amber-400',
  },
  {
    title: 'Schedule team sync',
    description: 'Book a meeting, retro or standup directly on your calendar.',
    prompt: 'Schedule a 30-minute team sync for tomorrow at 2 PM',
    icon: Calendar,
    iconBg: 'bg-purple-50 dark:bg-purple-950/40',
    iconColor: 'text-purple-600 dark:text-purple-400',
  },
  {
    title: 'Find blockers',
    description: "Detect issues, risks and what's slowing down your team.",
    prompt: 'What is currently blocked or at risk?',
    icon: AlertCircle,
    iconBg: 'bg-red-50 dark:bg-red-950/40',
    iconColor: 'text-red-500 dark:text-red-400',
  },
  {
    title: 'Draft release notes',
    description: 'Turn changes and commits into clear, clean release notes.',
    prompt: 'Generate release notes for completed work',
    icon: Sparkles,
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
];


// ─── Markdown renderer ────────────────────────────────────────────────────────
// Supports: fenced code blocks, headings (h1-h3), ordered & unordered lists,
// bold (**), italic (_), inline code, and blank-line spacing.

type MdBlock =
  | { type: 'code'; lang: string; body: string }
  | { type: 'lines'; lines: string[] };

function parseBlocks(content: string): MdBlock[] {
  const blocks: MdBlock[] = [];
  const raw = content.split('\n');
  let i = 0;
  let lineBuffer: string[] = [];
  while (i < raw.length) {
    const fenceMatch = raw[i].match(/^```(\w*)$/);
    if (fenceMatch) {
      if (lineBuffer.length) { blocks.push({ type: 'lines', lines: lineBuffer }); lineBuffer = []; }
      const lang = fenceMatch[1] || 'text';
      const body: string[] = [];
      i++;
      while (i < raw.length && !raw[i].match(/^```$/)) { body.push(raw[i]); i++; }
      blocks.push({ type: 'code', lang, body: body.join('\n') });
    } else {
      lineBuffer.push(raw[i]);
    }
    i++;
  }
  if (lineBuffer.length) blocks.push({ type: 'lines', lines: lineBuffer });
  return blocks;
}

function renderInline(text: string): string {
  return text
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/_(.+?)_/g, '<em>$1</em>')
    .replace(/`(.+?)`/g, '<code class="px-1 py-0.5 bg-slate-100 dark:bg-slate-800 rounded text-[10px] font-mono">$1</code>');
}

function RenderLines({ lines: rawLines }: { lines: string[] }) {
  const elements: React.ReactNode[] = [];
  let i = 0;
  while (i < rawLines.length) {
    const line = rawLines[i];
    if (!line.trim()) { elements.push(<div key={i} className="h-1.5" />); i++; continue; }
    const h3 = line.match(/^###\s+(.*)/);
    const h2 = line.match(/^##\s+(.*)/);
    const h1 = line.match(/^#\s+(.*)/);
    if (h3) { elements.push(<p key={i} className="font-bold text-slate-900 dark:text-ink-primary mt-2 text-xs" dangerouslySetInnerHTML={{ __html: renderInline(h3[1]) }} />); i++; continue; }
    if (h2) { elements.push(<p key={i} className="font-bold text-slate-900 dark:text-ink-primary mt-3 text-[13px]" dangerouslySetInnerHTML={{ __html: renderInline(h2[1]) }} />); i++; continue; }
    if (h1) { elements.push(<p key={i} className="font-bold text-slate-900 dark:text-ink-primary mt-3 text-sm" dangerouslySetInnerHTML={{ __html: renderInline(h1[1]) }} />); i++; continue; }
    if (line.match(/^\d+\.\s+(.*)/)) {
      const items: string[] = [];
      while (i < rawLines.length && rawLines[i].match(/^\d+\.\s+(.*)/)) { items.push(rawLines[i].match(/^\d+\.\s+(.*)/)?.[1] ?? ''); i++; }
      elements.push(<ol key={'ol-'+i} className="list-decimal list-inside space-y-0.5 pl-1">{items.map((item, j) => <li key={j} className="text-xs leading-relaxed" dangerouslySetInnerHTML={{ __html: renderInline(item) }} />)}</ol>);
      continue;
    }
    if (line.match(/^[•\-\*]\s+(.*)/)) {
      const items: string[] = [];
      while (i < rawLines.length && rawLines[i].match(/^[•\-\*]\s+(.*)/)) { items.push(rawLines[i].match(/^[•\-\*]\s+(.*)/)?.[1] ?? ''); i++; }
      elements.push(
        <ul key={'ul-'+i} className="space-y-0.5 pl-1">
          {items.map((item, j) => (
            <li key={j} className="flex gap-1.5 items-start text-xs leading-relaxed">
              <span className="text-purple-400 mt-0.5 shrink-0">•</span>
              <span dangerouslySetInnerHTML={{ __html: renderInline(item) }} />
            </li>
          ))}
        </ul>
      );
      continue;
    }
    elements.push(<p key={i} className="text-xs leading-relaxed" dangerouslySetInnerHTML={{ __html: renderInline(line) }} />);
    i++;
  }
  return <>{elements}</>;
}

function RenderMessage({ content }: { content: string }) {
  const blocks = parseBlocks(content);
  return (
    <div className="space-y-1.5">
      {blocks.map((block, i) =>
        block.type === 'code' ? (
          <div key={i} className="rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700">
            {block.lang && block.lang !== 'text' && (
              <div className="px-3 py-1 bg-slate-100 dark:bg-slate-800 text-[10px] font-mono font-bold text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-700">
                {block.lang}
              </div>
            )}
            <pre className="p-3 bg-slate-50 dark:bg-slate-900 overflow-x-auto">
              <code className="text-[11px] font-mono text-slate-800 dark:text-zinc-200 whitespace-pre">{block.body}</code>
            </pre>
          </div>
        ) : (
          <RenderLines key={i} lines={block.lines} />
        )
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function AiChatPanel({
  workspaceId,
  projectId,
  projectAware = true,
  externalShowHistory,
  onMeetingScheduled,
  onTaskCreated,
}: AiChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<AiConversationSummary[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Sync with external "Recent chats" toggle from parent tab bar
  useEffect(() => {
    if (externalShowHistory !== undefined) {
      setShowHistory(externalShowHistory);
    }
  }, [externalShowHistory]);

  // Auto-scroll to latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Load conversation history on mount (+ auto-resume latest).
  // On later workspace/project switches only the list refreshes — the open
  // chat is never yanked away.
  const resumedRef = useRef(false);
  const interactedRef = useRef(false);
  useEffect(() => {
    if (!workspaceId) return;
    if (!resumedRef.current) {
      resumedRef.current = true;
      (async () => {
        const list = await loadConversations();
        if (list.length > 0 && !interactedRef.current) {
          await loadConversation(list[0].id);
        }
      })();
    } else {
      loadConversations();
    }
  }, [workspaceId, projectId]);

  const loadConversations = useCallback(async () => {
    try {
      const url = `/api/v1/ai/conversations?workspaceId=${workspaceId}${projectId ? `&projectId=${projectId}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        const list = json.data || [];
        setConversations(list);
        return list as AiConversationSummary[];
      }
    } catch { /* non-critical */ }
    return [] as AiConversationSummary[];
  }, [workspaceId, projectId]);

  const loadConversation = async (id: string) => {
    try {
      const res = await fetch(`/api/v1/ai/conversations/${id}`);
      if (!res.ok) return;
      const json = await res.json();
      const data = json.data as { conversation: AiConversationSummary; messages: AiMessageRecord[] };
      setConversationId(id);
      setMessages(
        data.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          intent: m.intent,
          citations: m.citations as AiChatResponse['citations'],
          eventDraft: m.eventDraft,
          scheduledMeeting: m.scheduledMeeting || null,
          taskDraft: m.taskDraft || null,
          createdTask: m.createdTask || null,
          createdAt: m.createdAt,
        }))
      );
      setShowHistory(false);
    } catch { /* ignore */ }
  };

  const deleteConversation = async (id: string) => {
    try {
      await fetch(`/api/v1/ai/conversations/${id}`, { method: 'DELETE' });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (conversationId === id) startNewChat();
    } catch { /* ignore */ }
  };

  const startNewChat = () => {
    interactedRef.current = true;
    setMessages([]);
    setConversationId(null);
    setInput('');
    setShowHistory(false);
    inputRef.current?.focus();
  };

  const confirmScheduleMeeting = async (messageId: string, draft: AiEventDraft) => {
    if (!workspaceId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? { ...m, isScheduling: false, scheduleError: 'Missing workspace context — please reopen Mako from your workspace and try again.' }
            : m
        )
      );
      return;
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, isScheduling: true, scheduleError: null } : m
      )
    );

    try {
      const agendaPayload = (draft.agenda || []).map((text, i) => ({
        id: `agenda-${Date.now()}-${i}`,
        text,
        done: false,
        order: i,
      }));

      const res = await fetch(`/api/v1/workspaces/${workspaceId}/meetings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          projectId: draft.projectId || projectId || undefined,
          scheduledStart: draft.scheduledStart,
          scheduledEnd: draft.scheduledEnd,
          timezone: draft.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
          notes: draft.notes || '',
          agenda: agendaPayload,
          participantIds: draft.participantIds || [],
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || json.error || 'Failed to schedule meeting');
      }

      const scheduledData = json.data;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isScheduling: false,
                scheduledMeeting: scheduledData,
              }
            : m
        )
      );
      // Notify the parent so lists showing meetings (e.g. the calendar)
      // refresh immediately instead of staying stale.
      try {
        onMeetingScheduled?.(scheduledData);
      } catch {
        // parent notification is best-effort
      }
      // Persist the confirmed state so a reload keeps "Added to Calendar"
      // instead of reverting to a re-confirmable pending draft.
      try {
        fetch(`/api/v1/ai/messages/${messageId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ scheduledMeeting: scheduledData }),
        }).catch(() => {});
      } catch {
        // best-effort; local state is already correct
      }
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isScheduling: false,
                scheduleError: err.message || 'Failed to schedule meeting',
              }
            : m
        )
      );
    }
  };

  const confirmCreateTask = async (messageId: string, draft: AiTaskDraft) => {
    if (!workspaceId) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isCreatingTask: false,
                createTaskError: 'Missing workspace context — please reopen Mako from your workspace and try again.',
              }
            : m
        )
      );
      return;
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, isCreatingTask: true, createTaskError: null } : m
      )
    );

    try {
      const targetProjId = draft.projectId || projectId;
      const endpoint = targetProjId
        ? `/api/v1/projects/${targetProjId}/tasks`
        : `/api/v1/workspaces/${workspaceId}/tasks`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: draft.title,
          description: draft.description || '',
          priority: draft.priority || 'medium',
          dueDate: draft.dueDate || undefined,
          projectId: targetProjId || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error?.message || json.error || 'Failed to create task');
      }

      const taskData = json.data;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isCreatingTask: false,
                createdTask: taskData,
              }
            : m
        )
      );

      try {
        onTaskCreated?.(taskData);
      } catch {
        // best-effort
      }

      try {
        fetch(`/api/v1/ai/messages/${messageId}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ createdTask: taskData }),
        }).catch(() => {});
      } catch {
        // best-effort
      }
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId
            ? {
                ...m,
                isCreatingTask: false,
                createTaskError: err.message || 'Failed to create task',
              }
            : m
        )
      );
    }
  };

  const sendMessage = async (messageText?: string) => {
    const text = (messageText ?? input).trim();
    if (!text || isLoading) return;
    interactedRef.current = true;

    setInput('');
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    const loadingMsg: ChatMessage = {
      id: `loading-${Date.now()}`,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      isLoading: true,
    };

    setMessages((prev) => [...prev, userMsg, loadingMsg]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/v1/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
        body: JSON.stringify({
          message: text,
          workspaceId: workspaceId || undefined,
          projectId: projectId || undefined,
          projectAware: projectAware !== false,
          conversationId: conversationId || undefined,
          stream: true,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error?.message || errJson.error || `HTTP ${res.status}`);
      }

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulatedText = '';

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
              const event = JSON.parse(dataStr);
              if (event.type === 'start') {
                if (event.intent) {
                  setMessages((prev) =>
                    prev.map((m) =>
                      m.id === loadingMsg.id ? { ...m, intent: event.intent } : m
                    )
                  );
                }
              } else if (event.type === 'chunk') {
                accumulatedText += event.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === loadingMsg.id
                      ? {
                          ...m,
                          content: accumulatedText,
                        }
                      : m
                  )
                );
              } else if (event.type === 'done') {
                if (event.conversationId) {
                  setConversationId(event.conversationId);
                }
                loadConversations();
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === loadingMsg.id
                      ? {
                          id: event.messageId || m.id,
                          role: 'assistant' as const,
                          content: event.answer || accumulatedText,
                          intent: event.intent,
                          citations: event.citations,
                          eventDraft: event.eventDraft,
                          taskDraft: event.taskDraft || null,
                          createdAt: event.createdAt || new Date().toISOString(),
                          isLoading: false,
                        }
                      : m
                  )
                );
              } else if (event.type === 'error') {
                throw new Error(event.error);
              }
            } catch (pErr: any) {
              if (pErr.message && !pErr.message.includes('JSON')) {
                throw pErr;
              }
            }
          }
        }
      } else {
        const json = await res.json();
        const data = json.data as AiChatResponse;
        if (!conversationId) {
          setConversationId(data.conversationId);
        }
        loadConversations();

        setMessages((prev) =>
          prev.map((m) =>
            m.id === loadingMsg.id
              ? {
                  id: data.messageId,
                  role: 'assistant' as const,
                  content: data.answer,
                  intent: data.intent,
                  citations: data.citations,
                  eventDraft: data.eventDraft,
                  taskDraft: data.taskDraft || null,
                  createdAt: new Date().toISOString(),
                  isLoading: false,
                }
              : m
          )
        );
      }
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === loadingMsg.id
            ? {
                id: `err-${Date.now()}`,
                role: 'assistant' as const,
                content: `Sorry, I encountered an error: ${err.message}`,
                createdAt: new Date().toISOString(),
                isLoading: false,
              }
            : m
        )
      );
    } finally {
      setIsLoading(false);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const isEmptyChat = messages.length === 0;

  return (
    <div className="flex h-full min-h-0">

      {/* ── History sidebar ── */}
      {showHistory && (
        <div className="w-60 shrink-0 border-r border-slate-200 dark:border-line-soft flex flex-col bg-slate-50 dark:bg-surface-sunken">
          <div className="px-3 pt-3 pb-2 border-b border-slate-200 dark:border-line-soft flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">History</span>
            <button
              onClick={startNewChat}
              className="flex items-center gap-1 text-[10px] font-semibold text-purple-600 hover:text-purple-700"
            >
              <Plus className="w-3 h-3" /> New
            </button>
          </div>
          <div className="flex-1 overflow-y-auto py-1">
            {conversations.length === 0 ? (
              <p className="text-[11px] text-slate-400 text-center py-6 px-3">No previous conversations</p>
            ) : (
              conversations.map((conv) => (
                <div
                  key={conv.id}
                  className={`group flex items-start gap-2 px-3 py-2 cursor-pointer hover:bg-slate-100 dark:hover:bg-surface-hover transition ${
                    conversationId === conv.id ? 'bg-purple-50 dark:bg-purple-950/30' : ''
                  }`}
                  onClick={() => loadConversation(conv.id)}
                >
                  <MessageSquare className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                  <span className="flex-1 min-w-0 text-[11px] text-slate-700 dark:text-slate-400 truncate leading-snug">
                    {conv.title}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id); }}
                    className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-slate-400 hover:text-red-500 transition"
                    title="Delete"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── Main chat area ── */}
      <div className="flex-1 flex flex-col min-h-0 relative">

        {/* Messages / Empty state (scrolls under the fixed input) */}
        <div className="flex-1 overflow-y-auto min-h-0 pb-36">
          {isEmptyChat ? (

            /* ── Hero empty state (headline only — no logo) ── */
            <div className="flex flex-col items-center px-5 pt-8 pb-6">

              <h2 className="text-xl font-bold text-slate-900 dark:text-ink-primary mb-2 text-center">
                What can I help you ship today?
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-300 text-center mb-7 max-w-xs leading-relaxed">
                {projectAware
                  ? "I'm Mako — your project-aware agile teammate. Ask me anything about your project, and I'll use your workspace context to give you the best answers."
                  : "I'm Mako — your technical pair-programming copilot. Workspace context is paused; answers are generated directly without injecting workspace tasks or schedule."}
              </p>


              {/* 2 × 2 action cards */}
              <div className="grid grid-cols-2 gap-2.5 w-full mb-6">
                {ACTION_CARDS.map((card) => {
                  const Icon = card.icon;
                  return (
                    <button
                      key={card.prompt}
                      onClick={() => sendMessage(card.prompt)}
                      className="flex items-start gap-3 p-3.5 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-xl hover:border-slate-300 dark:hover:border-slate-600 hover:shadow-sm transition text-left group"
                    >
                      <div className={`w-8 h-8 rounded-lg ${card.iconBg} flex items-center justify-center shrink-0`}>
                        <Icon className={`w-4 h-4 ${card.iconColor}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-800 dark:text-zinc-100 leading-tight mb-0.5">
                          {card.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-zinc-400 leading-snug">
                          {card.description}
                        </p>
                      </div>
                      <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400 shrink-0 mt-0.5 transition" />
                    </button>
                  );
                })}
              </div>

              {/* Recent activity */}
              {conversations.length > 0 && (
                <div className="w-full border border-slate-200 dark:border-line-soft rounded-xl overflow-hidden">
                  <div className="flex items-center justify-between px-4 py-2.5 bg-slate-50 dark:bg-surface/60 border-b border-slate-200 dark:border-line-soft">
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-zinc-400">
                      <Clock className="w-3.5 h-3.5" />
                      Recent activity
                    </div>
                    <button
                      onClick={() => setShowHistory(true)}
                      className="flex items-center gap-0.5 text-[11px] font-semibold text-purple-600 dark:text-purple-400 hover:text-purple-700 dark:hover:text-purple-300 transition"
                    >
                      View all
                      <ArrowRight className="w-3 h-3 ml-0.5" />
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-line-soft/60 bg-white dark:bg-surface">
                    {conversations.slice(0, 3).map((conv) => (
                      <button
                        key={conv.id}
                        onClick={() => loadConversation(conv.id)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 dark:hover:bg-surface-hover text-left transition group"
                      >
                        <div className="w-7 h-7 rounded-lg bg-purple-100 dark:bg-purple-950/60 flex items-center justify-center shrink-0">
                          <MessageSquare className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-slate-800 dark:text-zinc-100 truncate">
                            {conv.title}
                          </p>
                          <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                            You asked for an AI summary
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-slate-400">{formatRelativeTime(conv.updatedAt)}</span>
                          <ArrowRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-slate-400 transition" />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

          ) : (

            /* ── Active message thread ── */
            <div className="space-y-4 px-4 py-4 max-w-full">
              {conversationId && (
                <div className="flex justify-end mb-1">
                  <button
                    onClick={startNewChat}
                    className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 hover:text-purple-600 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    New chat
                  </button>
                </div>
              )}
              {messages.map((msg) => (
                <div key={msg.id} className={`flex gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'assistant' && (
                    <span className="shrink-0 mt-0.5">
                      <SharkAvatar thinking={msg.isLoading} size={28} />
                    </span>
                  )}

                  <div className={`flex flex-col gap-1 max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {/* Intent badge */}
                    {msg.role === 'assistant' && msg.intent && INTENT_META[msg.intent] && (
                      <div className="flex items-center gap-1">
                        {React.createElement(INTENT_META[msg.intent].icon, {
                          className: `w-3 h-3 ${INTENT_META[msg.intent].color}`,
                        })}
                        <span className="text-[10px] text-slate-400 font-medium">
                          {INTENT_META[msg.intent].label}
                        </span>
                      </div>
                    )}

                    {/* Bubble */}
                    <div
                      className={`rounded-2xl px-3.5 py-2.5 ${
                        msg.role === 'user'
                          ? 'bg-purple-600 text-white rounded-tr-sm'
                          : 'bg-white dark:bg-surface border border-slate-200 dark:border-line-soft text-slate-800 dark:text-zinc-200 rounded-tl-sm shadow-sm'
                      }`}
                    >
                      {msg.isLoading && !msg.content ? (
                        <div className="flex items-center gap-2 text-slate-400 py-0.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span className="text-xs">Thinking…</span>
                        </div>
                      ) : msg.role === 'user' ? (
                        <p className="text-xs leading-relaxed">{msg.content}</p>
                      ) : (
                        <div>
                          <RenderMessage content={msg.content} />
                          {msg.isLoading && (
                            <span className="inline-block w-1.5 h-3.5 bg-purple-500 animate-pulse ml-0.5 align-middle rounded-xs" />
                          )}
                        </div>
                      )}
                    </div>

                    {/* ── Calendar Event Draft / Confirmed Card ── */}
                    {(msg.eventDraft || msg.scheduledMeeting) && (
                      <div className="w-full mt-2 rounded-xl border border-purple-200 dark:border-purple-900/50 bg-gradient-to-b from-purple-50/70 to-white dark:from-purple-950/20 dark:to-surface p-3.5 shadow-sm space-y-3">
                        {/* Card Header */}
                        <div className="flex items-center justify-between border-b border-purple-100 dark:border-purple-900/40 pb-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900 dark:text-purple-300">
                            <Calendar className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                            <span>{msg.scheduledMeeting ? 'Calendar Event Confirmed' : 'Proposed Calendar Event'}</span>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                              msg.scheduledMeeting
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                            }`}
                          >
                            {msg.scheduledMeeting
                              ? `✓ Added to Calendar · ${msg.scheduledMeeting.participants?.length || 1} participant${(msg.scheduledMeeting.participants?.length || 1) === 1 ? '' : 's'}`
                              : 'Pending Confirmation'}
                          </span>
                        </div>

                        {/* Event Details */}
                        <div className="space-y-1.5 text-xs">
                          <p className="font-bold text-slate-900 dark:text-ink-primary text-sm">
                            {msg.scheduledMeeting?.title || msg.eventDraft?.title}
                          </p>

                          {/* Date & Time */}
                          <div className="flex items-center gap-2 text-slate-600 dark:text-zinc-300">
                            <Clock className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                            <span>
                              {new Date(
                                msg.scheduledMeeting?.scheduledStart || msg.eventDraft?.scheduledStart || ''
                              ).toLocaleDateString('en-US', {
                                weekday: 'short',
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}
                              {' · '}
                              {new Date(
                                msg.scheduledMeeting?.scheduledStart || msg.eventDraft?.scheduledStart || ''
                              ).toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                              })}
                              {' – '}
                              {new Date(
                                msg.scheduledMeeting?.scheduledEnd || msg.eventDraft?.scheduledEnd || ''
                              ).toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          {/* Attendees */}
                          {(msg.scheduledMeeting?.participants?.length > 0 || (msg.eventDraft?.participantNames && msg.eventDraft.participantNames.length > 0)) && (
                            <div className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-zinc-300">
                              <Users className="w-3.5 h-3.5 text-purple-500 shrink-0 mt-0.5" />
                              <div>
                                <span className="font-semibold text-slate-700 dark:text-zinc-200">Attendees: </span>
                                <span>
                                  {msg.scheduledMeeting?.participants
                                    ? `You (Host) + ${msg.scheduledMeeting.participants.length - 1} invited member${msg.scheduledMeeting.participants.length - 1 === 1 ? '' : 's'}`
                                    : `You (Host), ${msg.eventDraft?.participantNames?.join(', ')}`}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Project context */}
                          {(msg.eventDraft?.projectName || msg.eventDraft?.projectId) && (
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <Folder className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>Project: {msg.eventDraft.projectName || 'Active Project'}</span>
                            </div>
                          )}

                          {/* Notes */}
                          {(msg.scheduledMeeting?.notes || msg.eventDraft?.notes) && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 bg-white/60 dark:bg-surface/60 rounded-lg p-2 border border-slate-100 dark:border-line-soft/60">
                              {msg.scheduledMeeting?.notes || msg.eventDraft?.notes}
                            </p>
                          )}

                          {/* Agenda topics */}
                          {((msg.eventDraft?.agenda && msg.eventDraft.agenda.length > 0) ||
                            (msg.scheduledMeeting?.agenda && msg.scheduledMeeting.agenda.length > 0)) && (
                            <div className="pt-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Agenda Topics
                              </span>
                              <ul className="mt-1 space-y-1 pl-1">
                                {(msg.scheduledMeeting?.agenda || msg.eventDraft?.agenda || []).map(
                                  (ag: any, idx: number) => (
                                    <li
                                      key={idx}
                                      className="flex items-start gap-1.5 text-[11px] text-slate-600 dark:text-slate-400"
                                    >
                                      <CheckCircle2 className="w-3 h-3 text-purple-400 shrink-0 mt-0.5" />
                                      <span>{typeof ag === 'string' ? ag : ag.text}</span>
                                    </li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}

                          {/* Conflict Warning */}
                          {msg.eventDraft?.conflictWarning && !msg.scheduledMeeting && (
                            <div className="p-2 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-lg text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.eventDraft.conflictWarning}</span>
                            </div>
                          )}

                          {/* Schedule Error */}
                          {msg.scheduleError && (
                            <div className="p-2 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-[11px] text-red-700 dark:text-red-300 flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.scheduleError}</span>
                            </div>
                          )}
                        </div>

                        {/* Card Actions */}
                        {!msg.scheduledMeeting ? (
                          <div className="pt-1 flex items-center gap-2">
                            <button
                              onClick={() => confirmScheduleMeeting(msg.id, msg.eventDraft!)}
                              disabled={msg.isScheduling}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                            >
                              {msg.isScheduling ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Scheduling event...</span>
                                </>
                              ) : (
                                <>
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>Confirm & Add to Calendar</span>
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <div className="pt-1 flex items-center gap-2">
                            <a
                              href="/workspace?tab=Calendar"
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                            >
                              <Calendar className="w-3.5 h-3.5" />
                              <span>View in Calendar</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Interactive Task Proposal Card */}
                    {(msg.taskDraft || msg.createdTask) && (
                      <div className="w-full mt-2 rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-gradient-to-b from-emerald-50/70 via-white to-white dark:from-emerald-950/20 dark:via-surface dark:to-surface p-3.5 shadow-sm space-y-2.5">
                        <div className="flex items-center justify-between border-b border-emerald-100 dark:border-emerald-900/40 pb-2">
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900 dark:text-emerald-300">
                            <ListTodo className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span>{msg.createdTask ? 'Task Created' : 'Proposed Task'}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full border ${
                                (msg.createdTask?.priority || msg.taskDraft?.priority) === 'urgent'
                                  ? 'bg-red-50 text-red-600 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800'
                                  : (msg.createdTask?.priority || msg.taskDraft?.priority) === 'high'
                                  ? 'bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800'
                                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                              }`}
                            >
                              {(msg.createdTask?.priority || msg.taskDraft?.priority || 'medium')}
                            </span>
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                msg.createdTask
                                  ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                  : 'bg-slate-100 dark:bg-surface-elevated text-slate-600 dark:text-slate-300 border-slate-200 dark:border-line-soft'
                              }`}
                            >
                              {msg.createdTask ? 'Added' : 'Pending'}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <p className="text-xs font-semibold text-slate-800 dark:text-zinc-100">
                            {msg.createdTask?.title || msg.taskDraft?.title}
                          </p>

                          {/* Project & Due date badges */}
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-400 pt-0.5">
                            {(msg.createdTask?.projectName || msg.taskDraft?.projectName) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-surface border border-slate-200 dark:border-line-soft">
                                <Folder className="w-3 h-3 text-slate-400" />
                                <span>{msg.createdTask?.projectName || msg.taskDraft?.projectName}</span>
                              </span>
                            )}
                            {(msg.createdTask?.dueDate || msg.taskDraft?.dueDate) && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-surface border border-slate-200 dark:border-line-soft">
                                <Clock className="w-3 h-3 text-slate-400" />
                                <span>
                                  Due{' '}
                                  {new Date(
                                    msg.createdTask?.dueDate || msg.taskDraft?.dueDate!
                                  ).toLocaleDateString('en-US', {
                                    month: 'short',
                                    day: 'numeric',
                                  })}
                                </span>
                              </span>
                            )}
                          </div>

                          {/* Create Task Error */}
                          {msg.createTaskError && (
                            <div className="p-2 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg text-[11px] text-red-700 dark:text-red-300 flex items-center gap-1.5">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              <span>{msg.createTaskError}</span>
                            </div>
                          )}
                        </div>

                        {/* Card Actions */}
                        {!msg.createdTask ? (
                          <div className="pt-1 flex items-center gap-2">
                            <button
                              onClick={() => confirmCreateTask(msg.id, msg.taskDraft!)}
                              disabled={msg.isCreatingTask}
                              className="flex-1 flex items-center justify-center gap-1.5 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm transition"
                            >
                              {msg.isCreatingTask ? (
                                <>
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  <span>Creating task...</span>
                                </>
                              ) : (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Confirm & Create Task</span>
                                </>
                              )}
                            </button>
                          </div>
                        ) : (
                          <div className="pt-1 flex items-center gap-2">
                            <div className="flex-1 flex items-center justify-between py-1.5 px-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/50 rounded-lg text-xs text-emerald-800 dark:text-emerald-300">
                              <span className="flex items-center gap-1.5 font-medium">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                                Task successfully created in Klyro
                              </span>
                              {msg.createdTask.key && (
                                <span className="font-mono font-bold text-[11px] bg-emerald-200/60 dark:bg-emerald-900/60 px-1.5 py-0.5 rounded">
                                  {msg.createdTask.key}
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}


                    {/* Citations */}
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1 px-1">
                        {msg.citations.slice(0, 6).map((c, i) => (
                          <span
                            key={`${c.id}-${i}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-surface border border-slate-200 dark:border-line-soft text-[10px] font-medium text-slate-500"
                            title={c.label}
                          >
                            <ChevronRight className="w-2.5 h-2.5 text-purple-400" />
                            {c.key || c.label.slice(0, 20)}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {msg.role === 'user' && (
                    <div className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-3 h-3 text-slate-500" />
                    </div>
                  )}
                </div>
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* ── Input area (fixed — chats scroll underneath) ── */}
        <div className="absolute bottom-0 inset-x-0 z-10 bg-white/95 dark:bg-surface-sunken/95 backdrop-blur-sm border-t border-slate-100 dark:border-line-soft/80 px-4 py-3">
          <div className="flex items-end gap-2 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl px-3 py-2.5 focus-within:border-purple-400 dark:focus-within:border-purple-600 transition shadow-sm">
            {/* Attachment button */}
            <button
              type="button"
              disabled
              title="Attach file (coming soon)"
              className="text-slate-300 dark:text-slate-600 shrink-0 mb-0.5 cursor-default"
            >
              <Paperclip className="w-4 h-4" />
            </button>

            {/* Text input */}
            <textarea
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                e.target.style.height = 'auto';
                e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
              }}
              onKeyDown={handleKeyDown}
              placeholder={projectAware ? "Ask Mako anything about your project, calendar, or tasks…" : "Ask Mako anything (project context paused)…"}

              disabled={isLoading}
              className="flex-1 resize-none text-xs text-slate-900 dark:text-ink-primary placeholder-slate-400 dark:placeholder-zinc-500 bg-transparent focus:outline-none min-h-[20px] max-h-[120px] leading-relaxed"
              style={{ height: '20px' }}
            />

            {/* Keyboard hint + send button */}
            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-[10px] text-slate-300 dark:text-slate-600 font-medium hidden sm:block select-none">
                Ctrl + Enter
              </span>
              <button
                onClick={() => sendMessage()}
                disabled={!input.trim() || isLoading}
                className="w-8 h-8 rounded-full bg-purple-600 hover:bg-purple-700 disabled:opacity-40 disabled:cursor-not-allowed text-white flex items-center justify-center transition shrink-0 shadow-sm"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <p className="text-[10px] text-slate-400 text-center mt-2 select-none">
            AI can make mistakes. Review important changes.
          </p>
        </div>

      </div>
    </div>
  );
}
