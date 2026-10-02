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
} from 'lucide-react';
import type { AiChatResponse, AiConversationSummary, AiMessageRecord } from '@klyro/types';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  intent?: string;
  citations?: AiChatResponse['citations'];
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
  task_breakdown:  { label: 'Task Breakdown',    icon: ListTodo,    color: 'text-emerald-500' },
  writing_assist:  { label: 'Writing',           icon: FileText,    color: 'text-amber-500' },
  release_notes:   { label: 'Release Notes',     icon: Sparkles,    color: 'text-indigo-500' },
  task_search:     { label: 'Search',            icon: Search,      color: 'text-cyan-500' },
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
    title: 'Find blockers',
    description: "Detect issues, risks and what's slowing down your team.",
    prompt: 'What is currently blocked or at risk?',
    icon: AlertCircle,
    iconBg: 'bg-red-50 dark:bg-red-950/40',
    iconColor: 'text-red-500 dark:text-red-400',
  },
  {
    title: 'Prepare standup',
    description: 'Get a ready-to-share summary of yesterday, today and upcoming work.',
    prompt: 'Generate my daily standup for today',
    icon: Calendar,
    iconBg: 'bg-emerald-50 dark:bg-emerald-950/40',
    iconColor: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    title: 'Draft release notes',
    description: 'Turn changes and commits into clear, clean release notes.',
    prompt: 'Generate release notes for completed work',
    icon: Sparkles,
    iconBg: 'bg-purple-50 dark:bg-purple-950/40',
    iconColor: 'text-purple-600 dark:text-purple-400',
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
              <code className="text-[11px] font-mono text-slate-800 dark:text-slate-200 whitespace-pre">{block.body}</code>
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

  // Load conversation history on mount
  useEffect(() => {
    if (workspaceId) loadConversations();
  }, [workspaceId]);

  const loadConversations = useCallback(async () => {
    try {
      const url = `/api/v1/ai/conversations?workspaceId=${workspaceId}${projectId ? `&projectId=${projectId}` : ''}`;
      const res = await fetch(url);
      if (res.ok) {
        const json = await res.json();
        setConversations(json.data || []);
      }
    } catch { /* non-critical */ }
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
    setMessages([]);
    setConversationId(null);
    setInput('');
    setShowHistory(false);
    inputRef.current?.focus();
  };

  const sendMessage = async (messageText?: string) => {
    const text = (messageText ?? input).trim();
    if (!text || isLoading) return;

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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          workspaceId: workspaceId || undefined,
          projectId: projectId || undefined,
          projectAware: projectAware !== false,
          conversationId: conversationId || undefined,
        }),
      });


      const json = await res.json();
      if (!res.ok) throw new Error(json.error?.message || json.error || 'Failed to get response');

      const data = json.data as AiChatResponse;
      if (!conversationId) {
        setConversationId(data.conversationId);
        loadConversations();
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.isLoading
            ? {
                id: data.messageId,
                role: 'assistant' as const,
                content: data.answer,
                intent: data.intent,
                citations: data.citations,
                createdAt: new Date().toISOString(),
                isLoading: false,
              }
            : m
        )
      );
    } catch (err: any) {
      setMessages((prev) =>
        prev.map((m) =>
          m.isLoading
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
      <div className="flex-1 flex flex-col min-h-0">

        {/* Messages / Empty state */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {isEmptyChat ? (

            /* ── Hero empty state ── */
            <div className="flex flex-col items-center px-5 pt-8 pb-6">

              {/* Sparkle icon + headline */}
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shadow-lg mb-5 shrink-0">
                <Sparkles className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-ink-primary mb-2 text-center">
                What can I help you ship today?
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 text-center mb-7 max-w-xs leading-relaxed">
                {projectAware
                  ? "I'm Klyro AI — your project-aware teammate. Ask me anything about your project, and I'll use your workspace context to give you the best answers."
                  : "I'm Klyro AI — your technical pair-programming copilot. Workspace context is paused; answers are generated directly without injecting workspace tasks or schedule."}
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
                        <p className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight mb-0.5">
                          {card.title}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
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
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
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
                          <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                            {conv.title}
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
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
                    <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white shrink-0 mt-0.5 shadow-sm">
                      <Sparkles className="w-3 h-3" />
                    </div>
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
                          : 'bg-white dark:bg-surface border border-slate-200 dark:border-line-soft text-slate-800 dark:text-slate-300 rounded-tl-sm shadow-sm'
                      }`}
                    >
                      {msg.isLoading ? (
                        <div className="flex items-center gap-2 text-slate-400 py-0.5">
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span className="text-xs">Thinking…</span>
                        </div>
                      ) : msg.role === 'user' ? (
                        <p className="text-xs leading-relaxed">{msg.content}</p>
                      ) : (
                        <RenderMessage content={msg.content} />
                      )}
                    </div>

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

        {/* ── Input area ── */}
        <div className="border-t border-slate-100 dark:border-line-soft/80 px-4 py-3 shrink-0">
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
              placeholder={projectAware ? "Ask anything about your project…" : "Ask anything (project context paused)…"}

              disabled={isLoading}
              className="flex-1 resize-none text-xs text-slate-900 dark:text-ink-primary placeholder-slate-400 bg-transparent focus:outline-none min-h-[20px] max-h-[120px] leading-relaxed"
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
