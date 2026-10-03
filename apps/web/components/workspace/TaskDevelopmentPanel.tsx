'use client';

import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  GitPullRequest,
  GitCommit,
  Copy,
  Check,
  ExternalLink,
  Plus,
  Loader2,
  Terminal,
  Code2,
  CheckCircle2,
  Clock,
  XCircle,
} from 'lucide-react';
import type { TaskVcsResponse } from '@klyro/types';

interface TaskDevelopmentPanelProps {
  taskId: string;
  taskKey?: string;
  taskTitle?: string;
}

export function TaskDevelopmentPanel({
  taskId,
  taskKey,
  taskTitle,
}: TaskDevelopmentPanelProps) {
  const [vcsData, setVcsData] = useState<TaskVcsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [addType, setAddType] = useState<'branch' | 'pr'>('branch');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    name: '',
    url: '',
    number: '',
    title: '',
    branch: '',
  });

  useEffect(() => {
    fetchVcsInfo();
  }, [taskId]);

  const fetchVcsInfo = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/v1/tasks/${taskId}/vcs`);
      if (res.ok) {
        const json = await res.json();
        setVcsData(json.data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const copyBranchCommand = () => {
    if (!vcsData?.gitCommand) return;
    navigator.clipboard.writeText(vcsData.gitCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      if (addType === 'branch') {
        const res = await fetch(`/api/v1/tasks/${taskId}/vcs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'branch',
            name: form.name.trim(),
            url: form.url.trim() || undefined,
          }),
        });
        if (res.ok) {
          setShowAddModal(false);
          fetchVcsInfo();
        }
      } else {
        const res = await fetch(`/api/v1/tasks/${taskId}/vcs`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'pr',
            number: Number(form.number),
            title: form.title.trim(),
            url: form.url.trim(),
            branch: form.branch.trim() || 'main',
            state: 'open',
          }),
        });
        if (res.ok) {
          setShowAddModal(false);
          fetchVcsInfo();
        }
      }
    } catch {
      // ignore
    } finally {
      setSubmitting(false);
    }
  };

  const branches = vcsData?.branches || [];
  const pullRequests = vcsData?.pullRequests || [];
  const commits = vcsData?.commits || [];
  const hasActivity = branches.length > 0 || pullRequests.length > 0 || commits.length > 0;

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h4 className="text-[12px] font-bold text-slate-800 flex items-center gap-1.5">
          <Code2 className="w-3.5 h-3.5 text-primary" />
          <span>Development &amp; Git</span>
          {hasActivity && (
            <span className="text-slate-400 font-normal">
              ({branches.length + pullRequests.length + commits.length})
            </span>
          )}
        </h4>

        <button
          type="button"
          onClick={() => {
            setForm({
              name: vcsData?.suggestedBranch || '',
              url: '',
              number: '',
              title: '',
              branch: vcsData?.suggestedBranch || 'main',
            });
            setShowAddModal(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-semibold text-primary hover:bg-blue-50 border border-blue-200/60 rounded-lg transition"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Link branch / PR</span>
        </button>
      </div>

      {/* Suggested Branch with Copy Command */}
      {vcsData?.suggestedBranch && (
        <div className="bg-[#0F172A] text-[#E2E8F0] rounded-xl p-3 space-y-2">
          <div className="flex items-center justify-between text-[12px] text-[#94A3B8]">
            <span className="flex items-center gap-1.5 font-medium">
              <Terminal className="w-3.5 h-3.5 text-emerald-400" />
              <span>Checkout branch</span>
            </span>
            <button
              type="button"
              onClick={copyBranchCommand}
              className="flex items-center gap-1 text-[10px] font-semibold text-[#CBD5E1] hover:text-white transition px-2 py-0.5 rounded bg-[#1E293B] hover:bg-[#334155]"
            >
              {copied ? (
                <>
                  <Check className="w-3 h-3 text-emerald-400" />
                  <span className="text-emerald-400">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
          <code className="text-[12px] font-mono text-emerald-300 break-all block">
            {vcsData.gitCommand}
          </code>
        </div>
      )}

      {/* Development Items List */}
      {loading ? (
        <div className="h-10 bg-slate-100 animate-pulse rounded-xl" />
      ) : !hasActivity ? (
        <p className="text-[12px] text-slate-400 italic py-1">
          No branches, pull requests, or commits linked yet. Include{' '}
          <span className="font-mono font-semibold text-slate-600 bg-slate-100 px-1 py-0.5 rounded">
            {taskKey || vcsData?.taskKey || 'KLY-0'}
          </span>{' '}
          in your branch name or commit message to auto-link.
        </p>
      ) : (
        <div className="space-y-2">
          {/* Pull Requests */}
          {pullRequests.map((pr) => (
            <div
              key={pr.id || pr.number}
              className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-[12px]"
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <GitPullRequest
                  className={`w-4 h-4 flex-shrink-0 ${
                    pr.state === 'merged'
                      ? 'text-purple-600'
                      : pr.state === 'closed'
                      ? 'text-rose-500'
                      : 'text-emerald-600'
                  }`}
                />
                <span className="font-bold text-slate-700">#{pr.number}</span>
                <span className="font-medium text-slate-800 truncate">{pr.title}</span>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0">
                <span
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider border ${
                    pr.state === 'merged'
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : pr.state === 'closed'
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  }`}
                >
                  {pr.state}
                </span>

                {pr.url && (
                  <a
                    href={pr.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1 text-slate-400 hover:text-primary rounded transition"
                    title="Open on GitHub"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          ))}

          {/* Branches */}
          {branches.map((b, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-[12px]"
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <GitBranch className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="font-mono text-slate-800 font-semibold truncate">{b.name}</span>
              </div>
              {b.url && (
                <a
                  href={b.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 text-slate-400 hover:text-primary rounded transition"
                  title="Open on GitHub"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}

          {/* Commits */}
          {commits.slice(0, 5).map((c, i) => (
            <div
              key={i}
              className="flex items-center justify-between p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-[12px]"
            >
              <div className="flex items-center gap-2 min-w-0 pr-2">
                <GitCommit className="w-4 h-4 text-slate-400 flex-shrink-0" />
                <span className="font-mono font-bold text-slate-600 bg-white border border-slate-200 px-1.5 py-0.5 rounded text-[10px]">
                  {c.sha.slice(0, 7)}
                </span>
                <span className="font-medium text-slate-700 truncate">{c.message}</span>
              </div>
              <span className="text-[10px] text-slate-400 flex-shrink-0">{c.author}</span>
            </div>
          ))}
        </div>
      )}

      {/* Manual Link Modal */}
      {showAddModal && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <span className="text-[12px] font-bold text-slate-800">Manually Link Git Resource</span>
            <button
              type="button"
              onClick={() => setShowAddModal(false)}
              className="text-slate-400 hover:text-slate-600 text-[12px] font-bold"
            >
              Cancel
            </button>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setAddType('branch')}
              className={`flex-1 py-1.5 rounded-lg text-[12px] font-semibold border transition ${
                addType === 'branch'
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Link Branch
            </button>
            <button
              type="button"
              onClick={() => setAddType('pr')}
              className={`flex-1 py-1.5 rounded-lg text-[12px] font-semibold border transition ${
                addType === 'pr'
                  ? 'bg-primary text-white border-primary shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              Link Pull Request
            </button>
          </div>

          <form onSubmit={handleManualLink} className="space-y-2">
            {addType === 'branch' ? (
              <>
                <input
                  type="text"
                  placeholder="Branch name (e.g. feature/KLY-12-auth)"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
                  required
                />
                <input
                  type="url"
                  placeholder="Branch GitHub URL (optional)"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
                />
              </>
            ) : (
              <>
                <div className="flex gap-2">
                  <input
                    type="number"
                    placeholder="PR # (e.g. 42)"
                    value={form.number}
                    onChange={(e) => setForm({ ...form, number: e.target.value })}
                    className="w-24 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
                    required
                  />
                  <input
                    type="text"
                    placeholder="PR Title"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    className="flex-1 bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
                    required
                  />
                </div>
                <input
                  type="url"
                  placeholder="GitHub PR URL (e.g. https://github.com/org/repo/pull/42)"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="w-full bg-white border border-slate-200 rounded-lg px-3 py-1.5 text-[12px] text-slate-800 focus:outline-none focus:border-primary"
                  required
                />
              </>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2 bg-primary hover:bg-primary-hover text-white rounded-lg text-[12px] font-semibold flex items-center justify-center gap-1.5 transition"
            >
              {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Link to Task</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
