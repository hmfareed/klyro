'use client';

import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Check,
  Copy,
  Loader2,
  RefreshCw,
  Plus,
  ListTodo,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowRight,
} from 'lucide-react';
import type { AiMeetingSummaryResponse, AiDraftTask } from '@klyro/types';

interface MeetingAiSummaryPanelProps {
  meetingId: string;
  projectId?: string;
  workspaceId: string;
  onTasksCreated?: (count: number) => void;
}

export function MeetingAiSummaryPanel({
  meetingId,
  projectId: defaultProjectId,
  workspaceId,
  onTasksCreated,
}: MeetingAiSummaryPanelProps) {
  const [data, setData] = useState<AiMeetingSummaryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Selected tasks for confirmation
  const [selectedTaskIndices, setSelectedTaskIndices] = useState<number[]>([]);
  const [targetProjectId, setTargetProjectId] = useState<string>(defaultProjectId || '');
  const [isCreatingTasks, setIsCreatingTasks] = useState(false);
  const [createdCount, setCreatedCount] = useState(0);

  useEffect(() => {
    if (meetingId) {
      loadSummary(false);
    }
  }, [meetingId]);

  const loadSummary = async (force: boolean) => {
    if (force) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const res = await fetch(`/api/v1/meetings/${meetingId}/ai/summary`, {
        method: force ? 'POST' : 'GET',
        headers: { 'Content-Type': 'application/json' },
        body: force ? JSON.stringify({ forceRefresh: true }) : undefined,
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load AI summary');

      setData(json.data);
      // Select all tasks by default
      if (json.data?.extractedTasks?.length) {
        setSelectedTaskIndices(json.data.extractedTasks.map((_: any, i: number) => i));
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const copySummary = async () => {
    if (!data) return;
    const text = [
      `# ${data.meetingTitle} — AI Summary`,
      `\n${data.summary}`,
      `\n### Key Decisions:`,
      ...data.keyDecisions.map((d) => `- ${d}`),
      `\n### Action Items:`,
      ...data.actionItems.map((a) => `- ${a.text}`),
    ].join('\n');

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleSelectTask = (index: number) => {
    setSelectedTaskIndices((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index]
    );
  };

  const handleConfirmTasks = async () => {
    if (!data || selectedTaskIndices.length === 0) return;
    const projId = targetProjectId || defaultProjectId;
    if (!projId) {
      setError('Please select a project to create tasks in.');
      return;
    }

    setIsCreatingTasks(true);
    setError(null);

    try {
      const selectedTasks = selectedTaskIndices.map((i) => data.extractedTasks[i]);
      const res = await fetch(`/api/v1/meetings/${meetingId}/ai/tasks`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: projId,
          tasks: selectedTasks,
        }),
      });

      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to create tasks');

      const count = json.data?.createdCount || selectedTasks.length;
      setCreatedCount(count);
      setSelectedTaskIndices([]);
      onTasksCreated?.(count);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsCreatingTasks(false);
    }
  };

  return (
    <div className="space-y-5 bg-white dark:bg-surface border border-slate-200 dark:border-line-soft rounded-2xl p-5 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-purple-500 to-indigo-600 flex items-center justify-center text-white shadow-sm">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900 dark:text-ink-primary flex items-center gap-2">
              Meeting Intelligence
              <span className="text-[10px] font-semibold text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50 px-2 py-0.5 rounded-full border border-purple-200 dark:border-purple-800">
                Post-Meeting AI
              </span>
            </h4>
            <p className="text-xs text-slate-500">Auto-extracted summary, decisions, and action items</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {data && (
            <button
              onClick={copySummary}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-line-soft rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
              title="Copy Summary"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          )}

          <button
            onClick={() => loadSummary(true)}
            disabled={isLoading || isRefreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white rounded-lg text-xs font-semibold shadow-sm transition"
          >
            {isRefreshing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5" />
            )}
            <span>{data ? 'Regenerate' : 'Generate AI'}</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-2 text-xs text-red-700 dark:text-red-300">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {isLoading && (
        <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
          <Loader2 className="w-6 h-6 animate-spin text-purple-600" />
          <span className="text-xs">Analyzing meeting notes and discussions...</span>
        </div>
      )}

      {!isLoading && !data && !error && (
        <div className="py-10 text-center space-y-3">
          <Sparkles className="w-8 h-8 text-purple-400 mx-auto" />
          <p className="text-xs text-slate-500">
            Click "Generate AI" to synthesize discussions, extract key decisions, and create follow-up tasks.
          </p>
        </div>
      )}

      {!isLoading && data && (
        <div className="space-y-5">
          {/* Executive Summary */}
          <div className="p-4 bg-purple-50/50 dark:bg-purple-950/20 border border-purple-100 dark:border-purple-900/40 rounded-xl space-y-2">
            <span className="text-[10px] font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wide">
              Executive Summary
            </span>
            <p className="text-xs text-slate-800 dark:text-zinc-300 leading-relaxed">
              {data.summary}
            </p>
          </div>

          {/* Key Decisions */}
          {data.keyDecisions && data.keyDecisions.length > 0 && (
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                Key Decisions Made ({data.keyDecisions.length})
              </span>
              <div className="space-y-1.5">
                {data.keyDecisions.map((decision, i) => (
                    <div key={i} className="flex items-start gap-2 text-xs text-slate-700 dark:text-zinc-300 p-2 rounded-lg bg-slate-50 dark:bg-slate-900/40 border border-slate-100 dark:border-slate-800">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                    <span>{decision}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Candidate Tasks with Propose-Then-Confirm Flow */}
          {data.extractedTasks && data.extractedTasks.length > 0 && (
            <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-line-soft">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">
                  Suggested Action Tasks ({data.extractedTasks.length})
                </span>
                <span className="text-[10px] text-slate-400">
                  Select tasks to create in project
                </span>
              </div>

              <div className="space-y-2">
                {data.extractedTasks.map((task, i) => {
                  const isSelected = selectedTaskIndices.includes(i);
                  return (
                    <label
                      key={i}
                      className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                        isSelected
                          ? 'bg-purple-50/40 dark:bg-purple-950/20 border-purple-200 dark:border-purple-800'
                          : 'bg-white dark:bg-surface border-slate-200 dark:border-line-soft opacity-60'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelectTask(i)}
                        className="mt-0.5 rounded accent-purple-600"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-900 dark:text-ink-primary">
                            {task.title}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${
                              task.priority === 'urgent'
                                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                : task.priority === 'high'
                                ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                            }`}
                          >
                            {task.priority}
                          </span>
                        </div>
                        {task.description && (
                          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </label>
                  );
                })}
              </div>

              {createdCount > 0 && (
                <div className="p-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Successfully created {createdCount} task(s) linked to this meeting!</span>
                </div>
              )}

              {/* Confirm button */}
              <button
                type="button"
                onClick={handleConfirmTasks}
                disabled={isCreatingTasks || selectedTaskIndices.length === 0}
                className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-40 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm"
              >
                {isCreatingTasks ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>
                  Confirm & Create {selectedTaskIndices.length} Task{selectedTaskIndices.length === 1 ? '' : 's'}
                </span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
