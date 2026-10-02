'use client';

import React, { useState } from 'react';
import {
  Search,
  Sparkles,
  Loader2,
  CheckCircle2,
  Calendar,
  FolderGit2,
  Hash,
  ArrowUpRight,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import type { AiSearchResponse, AiSearchResultItem } from '@klyro/types';

interface AiSearchPanelProps {
  workspaceId: string;
  projectId?: string;
  onSelectItem?: (item: AiSearchResultItem) => void;
}

export function AiSearchPanel({ workspaceId, projectId, onSelectItem }: AiSearchPanelProps) {
  const [query, setQuery] = useState('');
  const [data, setData] = useState<AiSearchResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = query.trim();
    if (!q || isLoading) return;

    setIsLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/v1/ai/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: q, workspaceId, projectId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Search failed');
      setData(json.data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const tasks = data?.results.filter((r) => r.kind === 'task') || [];
  const meetings = data?.results.filter((r) => r.kind === 'meeting') || [];
  const projects = data?.results.filter((r) => r.kind === 'project') || [];
  const channels = data?.results.filter((r) => r.kind === 'channel') || [];

  return (
    <div className="flex flex-col h-full space-y-4">
      {/* Search Input */}
      <form onSubmit={handleSearch} className="relative">
        <div className="flex items-center gap-2 bg-slate-50 dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl px-3.5 py-2.5 focus-within:border-purple-500 focus-within:ring-2 focus-within:ring-purple-500/10 transition shadow-sm">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask anything... (e.g. 'What is blocking the auth feature?')"
            className="flex-1 text-xs bg-transparent text-slate-900 dark:text-ink-primary placeholder-slate-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!query.trim() || isLoading}
            className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-sm shrink-0"
          >
            {isLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>Search</span>
          </button>
        </div>
      </form>

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Results view */}
      <div className="flex-1 overflow-y-auto space-y-4">
        {data && (
          <div className="space-y-4">
            {/* AI Synthesized Answer */}
            <div className="p-4 bg-purple-50/60 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/50 rounded-2xl space-y-2.5">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span className="text-[11px] font-bold text-purple-900 dark:text-purple-300 uppercase tracking-wide">
                  AI Answer
                </span>
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed font-sans">
                {data.answer}
              </p>

              {data.citations && data.citations.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1 border-t border-purple-200/50 dark:border-purple-900/40">
                  {data.citations.map((c, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white dark:bg-surface border border-purple-200 dark:border-purple-800 text-[10px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      <ChevronRight className="w-2.5 h-2.5 text-purple-500" />
                      {c.key ? `${c.key}: ` : ''}{c.label.slice(0, 24)}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Matched Entities */}
            {data.results.length === 0 ? (
              <p className="text-center text-xs text-slate-400 py-6">No matching entities found.</p>
            ) : (
              <div className="space-y-4">
                {/* Tasks */}
                {tasks.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-purple-500" /> Tasks ({tasks.length})
                    </span>
                    <div className="space-y-1.5">
                      {tasks.map((t) => (
                        <div
                          key={t.id}
                          onClick={() => onSelectItem?.(t)}
                          className="group flex items-start justify-between p-2.5 rounded-xl border border-slate-200 dark:border-line-soft bg-white dark:bg-surface hover:border-purple-300 transition cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary group-hover:text-purple-600 transition">
                              {t.key ? `${t.key} · ` : ''}{t.title}
                            </span>
                            {t.snippet && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.snippet}</p>
                            )}
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-purple-600 shrink-0 ml-2" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Meetings */}
                {meetings.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-blue-500" /> Meetings ({meetings.length})
                    </span>
                    <div className="space-y-1.5">
                      {meetings.map((m) => (
                        <div
                          key={m.id}
                          onClick={() => onSelectItem?.(m)}
                          className="group flex items-start justify-between p-2.5 rounded-xl border border-slate-200 dark:border-line-soft bg-white dark:bg-surface hover:border-blue-300 transition cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary group-hover:text-blue-600 transition">
                              {m.title}
                            </span>
                            {m.snippet && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{m.snippet}</p>
                            )}
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 shrink-0 ml-2" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Projects */}
                {projects.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <FolderGit2 className="w-3.5 h-3.5 text-emerald-500" /> Projects ({projects.length})
                    </span>
                    <div className="space-y-1.5">
                      {projects.map((p) => (
                        <div
                          key={p.id}
                          onClick={() => onSelectItem?.(p)}
                          className="group flex items-start justify-between p-2.5 rounded-xl border border-slate-200 dark:border-line-soft bg-white dark:bg-surface hover:border-emerald-300 transition cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary group-hover:text-emerald-600 transition">
                              {p.title} {p.key ? `(${p.key})` : ''}
                            </span>
                            {p.snippet && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{p.snippet}</p>
                            )}
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-emerald-600 shrink-0 ml-2" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Channels */}
                {channels.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                      <Hash className="w-3.5 h-3.5 text-amber-500" /> Channels ({channels.length})
                    </span>
                    <div className="space-y-1.5">
                      {channels.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => onSelectItem?.(c)}
                          className="group flex items-start justify-between p-2.5 rounded-xl border border-slate-200 dark:border-line-soft bg-white dark:bg-surface hover:border-amber-300 transition cursor-pointer"
                        >
                          <div className="min-w-0 flex-1">
                            <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary group-hover:text-amber-600 transition">
                              {c.title}
                            </span>
                            {c.snippet && (
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{c.snippet}</p>
                            )}
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-amber-600 shrink-0 ml-2" />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
