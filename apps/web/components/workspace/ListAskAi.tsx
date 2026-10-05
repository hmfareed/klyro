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
  onAnswer,
  onClose,
}: {
  projectId: string;
  workspaceId: string | null;
  onAnswer: (answer: AskAiAnswer) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const q = query.trim();
    if (!q || loading) return;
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
      <div className="rounded-xl bg-gradient-to-r from-violet-500 via-indigo-500 to-sky-500 p-[1.5px]">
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
