'use client';

import React, { useState } from 'react';
import { CornerDownLeft, X } from 'lucide-react';

const MAKO_LOGO = '/brand/kai-logo.png';

export interface AskAiResultItem {
  kind: string;
  id: string;
  key?: string;
  title: string;
  snippet?: string;
  relevance?: number;
}

export interface AskAiAnswer {
  query: string;
  answer: string;
  results: AskAiResultItem[];
}

export interface AiListFilter {
  status?: string;
  priority?: string;
  assignee?: { kind: 'me' | 'unassigned' | 'user'; id?: string; label?: string };
  due?: 'overdue' | 'today' | 'tomorrow' | 'week' | 'nodate';
  keyword?: string;
}

export interface AiFilterMatchCtx {
  userId?: string | null;
  assigneeIdOf?: (task: any) => string | null;
  assigneeNameOf?: (task: any) => string | null;
}

const STATUS_WORDS: Array<{ words: string[]; value: string; label: string }> = [
  { words: ['in progress', 'in-progress'], value: 'in_progress', label: 'In Progress' },
  { words: ['in review', 'in-review'], value: 'in_review', label: 'In Review' },
  { words: ['to do', 'to-do', 'todo'], value: 'todo', label: 'To Do' },
  { words: ['backlog'], value: 'backlog', label: 'Backlog' },
  { words: ['blocked'], value: 'blocked', label: 'Blocked' },
  { words: ['done', 'completed', 'complete', 'finished', 'closed'], value: 'done', label: 'Done' },
];

const PRIORITY_WORDS: Array<{ words: string[]; value: string; label: string }> = [
  { words: ['urgent'], value: 'urgent', label: 'Urgent' },
  { words: ['high priority', 'high'], value: 'high', label: 'High' },
  { words: ['medium'], value: 'medium', label: 'Medium' },
  { words: ['low priority', 'low'], value: 'low', label: 'Low' },
];

const FILLER = new Set([
  'show', 'me', 'us', 'the', 'a', 'an', 'ones', 'one', 'those', 'these', 'things', 'thing',
  'items', 'item', 'tasks', 'task', 'list', 'all', 'any', 'that', 'which', 'with', 'in', 'on',
  'of', 'are', 'is', 'be', 'there', 'here', 'my', 'for', 'to', 'find', 'get', 'give', 'tell',
  'about', 'status', 'state', 'kind', 'type',
]);

function eatWords(text: string, phrases: string[]): { hit: boolean; rest: string } {
  let rest = ` ${text} `;
  let hit = false;
  for (const p of phrases) {
    const needle = ` ${p} `;
    if (rest.includes(needle)) {
      hit = true;
      rest = rest.split(needle).join(' ');
    }
  }
  return { hit, rest: rest.replace(/\s+/g, ' ').trim() };
}

/**
 * Deterministic intent parser — the Rovo trick. Queries like "show me the
 * ones in backlog" or "my overdue high priority items" map to list facets
 * instead of keyword search (which can never match a status word).
 * Returns null when no facet is detected (caller falls back to AI search).
 */
export function interpretListQuery(query: string, userId?: string | null): AiListFilter | null {
  let rest = query.toLowerCase().replace(/[?!.,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!rest) return null;
  const filter: AiListFilter = {};

  for (const s of STATUS_WORDS) {
    const r = eatWords(rest, s.words);
    if (r.hit) {
      filter.status = s.value;
      rest = r.rest;
      break;
    }
  }
  for (const p of PRIORITY_WORDS) {
    const r = eatWords(rest, p.words);
    if (r.hit) {
      filter.priority = p.value;
      rest = r.rest;
      break;
    }
  }

  // Assignee intent
  let r = eatWords(rest, ['assigned to me', 'assigned me', 'my tasks', 'my items', 'mine']);
  if (r.hit) {
    filter.assignee = { kind: 'me', id: userId || undefined, label: 'me' };
    rest = r.rest;
  } else {
    r = eatWords(rest, ['unassigned', 'nobody', 'no one', 'no assignee']);
    if (r.hit) {
      filter.assignee = { kind: 'unassigned', label: 'unassigned' };
      rest = r.rest;
    } else {
      // Bare "my …" ("my overdue items") also means the viewer.
      r = eatWords(rest, ['my']);
      if (r.hit) {
        filter.assignee = { kind: 'me', id: userId || undefined, label: 'me' };
        rest = r.rest;
      }
    }
  }

  // Due intent
  const dueTests: Array<{ phrases: string[]; value: NonNullable<AiListFilter['due']> }> = [
    { phrases: ['overdue', 'past due', 'late'], value: 'overdue' },
    { phrases: ['due today', 'today'], value: 'today' },
    { phrases: ['due tomorrow', 'tomorrow'], value: 'tomorrow' },
    { phrases: ['due this week', 'this week'], value: 'week' },
    { phrases: ['no due date', 'no date', 'unscheduled', 'undated'], value: 'nodate' },
  ];
  for (const d of dueTests) {
    const dr = eatWords(rest, d.phrases);
    if (dr.hit) {
      filter.due = d.value;
      rest = dr.rest;
      break;
    }
  }

  const hasFacet =
    filter.status !== undefined || filter.priority !== undefined ||
    filter.assignee !== undefined || filter.due !== undefined;
  if (!hasFacet) return null;

  const keyword = rest
    .split(' ')
    .filter((w) => w && !FILLER.has(w))
    .join(' ');
  if (keyword) filter.keyword = keyword;
  return filter;
}

export function aiFilterFacetCount(f: AiListFilter): number {
  return [f.status, f.priority, f.assignee, f.due, f.keyword].filter(Boolean).length;
}

function statusLabel(v?: string): string {
  return STATUS_WORDS.find((s) => s.value === v)?.label || v || '';
}

export function describeAiFilter(f: AiListFilter): string {
  const parts: string[] = [];
  if (f.status) parts.push(`status: ${statusLabel(f.status)}`);
  if (f.priority) parts.push(`priority: ${f.priority}`);
  if (f.assignee) parts.push(f.assignee.kind === 'me' ? 'assigned to me' : f.assignee.kind === 'unassigned' ? 'unassigned' : `assigned to ${f.assignee.label || 'someone'}`);
  if (f.due) parts.push(f.due === 'nodate' ? 'no due date' : f.due === 'week' ? 'due this week' : f.due === 'today' ? 'due today' : f.due === 'tomorrow' ? 'due tomorrow' : 'overdue');
  if (f.keyword) parts.push(`matching “${f.keyword}”`);
  return parts.join(' · ');
}

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

/** Applies a parsed AI filter to one task (used by the list AND the answer counts). */
export function matchesAiFilter(t: any, f: AiListFilter, ctx: AiFilterMatchCtx = {}): boolean {
  if (f.status && String(t.status || 'todo') !== f.status) return false;
  if (f.priority) {
    const p = String(t.priority || 'medium').toLowerCase();
    const norm = p === 'no_priority' || p === 'none' ? 'medium' : p;
    if (norm !== f.priority) return false;
  }
  if (f.assignee) {
    const aid = ctx.assigneeIdOf ? ctx.assigneeIdOf(t) : null;
    if (f.assignee.kind === 'me') {
      if (!ctx.userId || !aid || aid !== ctx.userId) return false;
    } else if (f.assignee.kind === 'unassigned') {
      if (aid) return false;
    } else if (f.assignee.id && aid !== f.assignee.id) {
      return false;
    }
  }
  if (f.due) {
    const due = t.dueDate ? new Date(t.dueDate) : null;
    const valid = due && !Number.isNaN(due.getTime());
    const today = startOfDay(new Date());
    const done = String(t.status || '') === 'done';
    if (f.due === 'nodate') {
      if (valid) return false;
    } else if (!valid) {
      return false;
    } else if (f.due === 'overdue') {
      if (done || (due as Date) >= today) return false;
    } else if (f.due === 'today') {
      if (startOfDay(due as Date).getTime() !== today.getTime()) return false;
    } else if (f.due === 'tomorrow') {
      if (startOfDay(due as Date).getTime() !== today.getTime() + 86400000) return false;
    } else if (f.due === 'week') {
      const diff = startOfDay(due as Date).getTime() - today.getTime();
      if (diff < 0 || diff > 7 * 86400000) return false;
    }
  }
  if (f.keyword) {
    const hay = `${t.key || ''} ${t.title || ''} ${t.description || ''}`.toLowerCase();
    if (!hay.includes(f.keyword.toLowerCase())) return false;
  }
  return true;
}

/**
 * Compact "Ask Mako" entry for the List toolbar. Opens an inline query strip —
 * never the full chat page. The answer renders under the list via
 * AskAiAnswerPanel (owned by the caller).
 */
export function AskAiToolbarButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title="Ask Mako about this space"
      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-zinc-900 border border-[#EDF1F7] dark:border-zinc-800 rounded-xl text-xs font-semibold text-slate-700 dark:text-zinc-200 hover:border-[#0C66E4] hover:text-[#0C66E4] transition shrink-0"
    >
      <img src={MAKO_LOGO} alt="Mako" className="w-4 h-4 object-contain shrink-0" />
      <span>Ask Mako</span>
    </button>
  );
}

/**
 * Inline query strip (gradient border like the design): type, Go, dismiss.
 * Scoped to the open space — answers only draw from its work items.
 */
export function AskAiQueryBar({
  projectId,
  workspaceId,
  userId,
  onAnswer,
  onApplyFilter,
  onClose,
}: {
  projectId: string;
  workspaceId: string | null;
  userId?: string | null;
  onAnswer: (answer: AskAiAnswer) => void;
  onApplyFilter: (query: string, filter: AiListFilter) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const q = query.trim();
    if (!q || loading) return;
    // Rovo rule: filter intent ("ones in backlog", "my overdue items")
    // filters the list itself instead of keyword search (which can never
    // match a status word).
    const facets = interpretListQuery(q, userId);
    if (facets && aiFilterFacetCount(facets) > 0) {
      onApplyFilter(q, facets);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q.slice(0, 500), projectId, workspaceId: workspaceId || undefined }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error?.message || json.error || 'AI search failed');
      const data = json.data || {};
      onAnswer({ query: q, answer: data.answer || '', results: data.results || [] });
    } catch (err: any) {
      setError(err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mako-glow-border">
        <div className="flex items-center gap-2 rounded-[10px] bg-white dark:bg-zinc-950 px-3 py-2">
          <img src={MAKO_LOGO} alt="Mako" className="w-4 h-4 object-contain shrink-0" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
              if (e.key === 'Escape') onClose();
            }}
            placeholder="Ask about work items in this space…"
            maxLength={500}
            autoFocus
            aria-label="Ask Mako about this space"
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-800 dark:text-zinc-100 placeholder-slate-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={submit}
            disabled={loading || !query.trim()}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-300 text-[11px] font-bold hover:bg-slate-200 dark:hover:bg-zinc-700 disabled:opacity-50 transition shrink-0"
          >
            {loading ? 'Thinking…' : (
              <>Go <CornerDownLeft className="w-3 h-3" /></>
            )}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Dismiss Ask Mako"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      {error && <p className="mt-1.5 text-[11px] text-rose-600">{error}</p>}
    </div>
  );
}

/**
 * Answer panel rendered UNDER the list: synthesized answer plus the cited
 * work items (click jumps to the task). Scoped to the space that was asked.
 */
export function AskAiAnswerPanel({
  answer,
  tasks,
  onSelectTask,
  onAskAnother,
  onClose,
}: {
  answer: AskAiAnswer;
  tasks: any[];
  onSelectTask: (task: any) => void;
  onAskAnother: () => void;
  onClose: () => void;
}) {
  const byId = new Map((tasks || []).map((t: any) => [String(t.id || t._id), t]));
  const cited = (answer.results || []).filter((r) => r.kind === 'task' && byId.has(String(r.id)));
  return (
    <div className="bg-white dark:bg-black border border-[#EDF1F7] dark:border-zinc-800 rounded-2xl p-4 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          <img src={MAKO_LOGO} alt="Mako" className="w-3.5 h-3.5 object-contain shrink-0" /> Mako · this space
        </p>
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss answer"
          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-zinc-200 transition"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <p className="text-[11px] text-slate-400 italic">“{answer.query}”</p>
      {answer.answer ? (
        <p className="text-xs text-slate-700 dark:text-zinc-200 leading-relaxed whitespace-pre-line">{answer.answer}</p>
      ) : (
        <p className="text-xs text-slate-400">No answer came back — try rephrasing.</p>
      )}
      {cited.length > 0 && (
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
            Referenced work items · {cited.length}
          </p>
          <ul className="divide-y divide-[#F4F7FB] dark:divide-zinc-800">
            {cited.map((r) => {
              const t = byId.get(String(r.id));
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => t && onSelectTask(t)}
                    className="w-full flex items-center gap-2 py-1.5 text-left group"
                  >
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">{r.key || ''}</span>
                    <span className="flex-1 min-w-0 text-xs font-medium text-slate-700 dark:text-zinc-200 truncate group-hover:text-[#0C66E4] transition">
                      {r.title}
                    </span>
                    {r.snippet && (
                      <span className="hidden sm:block max-w-[40%] text-[11px] text-slate-400 truncate">{r.snippet}</span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div>
        <button
          type="button"
          onClick={onAskAnother}
          className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0C66E4] hover:underline"
        >
          <img src={MAKO_LOGO} alt="" className="w-3 h-3 object-contain shrink-0" /> Ask another
        </button>
      </div>
    </div>
  );
}
