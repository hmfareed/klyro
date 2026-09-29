'use client';

import React, { useState, useEffect } from 'react';
import { TaskVcsResponse } from '@klyro/types';
import {
  GitBranch,
  GitPullRequest,
  GitCommit,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  Code2,
  Info,
} from 'lucide-react';

interface TaskVcsWidgetProps {
  taskId: string;
  taskKey?: string;
}

export function TaskVcsWidget({ taskId, taskKey }: TaskVcsWidgetProps) {
  const [vcs, setVcs] = useState<TaskVcsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'branch' | 'prs' | 'commits'>('branch');

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    fetch(`/api/v1/tasks/${taskId}/vcs`)
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load VCS info');
        return res.json();
      })
      .then((data) => {
        if (isMounted) setVcs(data.data);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [taskId]);

  const handleCopyCommand = () => {
    if (!vcs?.gitCommand) return;
    navigator.clipboard.writeText(vcs.gitCommand);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="p-4 bg-slate-950/40 border border-slate-800 rounded-xl text-xs text-slate-500 flex items-center justify-center">
        Loading git & VCS info...
      </div>
    );
  }

  if (!vcs) return null;

  const prCount = vcs.pullRequests.length;
  const commitCount = vcs.commits.length;

  return (
    <div className="bg-slate-950/60 border border-slate-800 rounded-xl overflow-hidden text-xs">
      {/* Widget Tabs */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-slate-900 border-b border-slate-800">
        <div className="flex items-center gap-1">
          <button
            onClick={() => setActiveTab('branch')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
              activeTab === 'branch'
                ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitBranch className="w-3.5 h-3.5" />
            Branch
          </button>
          <button
            onClick={() => setActiveTab('prs')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
              activeTab === 'prs'
                ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitPullRequest className="w-3.5 h-3.5" />
            Pull Requests ({prCount})
          </button>
          <button
            onClick={() => setActiveTab('commits')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition ${
              activeTab === 'commits'
                ? 'bg-indigo-600/20 text-indigo-400 border border-indigo-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitCommit className="w-3.5 h-3.5" />
            Commits ({commitCount})
          </button>
        </div>

        <span className="text-[10px] font-mono text-slate-500">{vcs.taskKey}</span>
      </div>

      {/* Tab Content */}
      <div className="p-4">
        {activeTab === 'branch' && (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-slate-400 mb-1">
                <span className="flex items-center gap-1">
                  <Terminal className="w-3 h-3 text-slate-500" />
                  Suggested Git Command
                </span>
                <span className="text-[10px] text-slate-500">Auto-slugified from title</span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-900 border border-slate-800 rounded-lg group">
                <code className="text-xs font-mono text-indigo-300 break-all select-all">
                  {vcs.gitCommand}
                </code>
                <button
                  onClick={handleCopyCommand}
                  className="p-1.5 text-slate-400 hover:text-white rounded bg-slate-800 hover:bg-slate-750 transition flex-shrink-0 ml-2"
                  title="Copy git command"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2 p-2.5 bg-slate-900/60 border border-slate-800/80 rounded-lg text-slate-400 text-[11px]">
              <Info className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0 mt-0.5" />
              <span>
                Prefix branches or commits with <strong className="text-slate-200">{vcs.taskKey}</strong> or write{' '}
                <strong className="text-slate-200">fixes {vcs.taskKey}</strong> to link commits and automatically close
                this task upon PR merge.
              </span>
            </div>
          </div>
        )}

        {activeTab === 'prs' && (
          <div className="space-y-2">
            {vcs.pullRequests.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs">
                No Pull Requests linked yet. Create a PR with <code className="text-indigo-400">{vcs.taskKey}</code> in
                the branch name or description.
              </div>
            ) : (
              vcs.pullRequests.map((pr) => (
                <div
                  key={pr.id}
                  className="flex items-center justify-between p-3 bg-slate-900 border border-slate-800 rounded-lg hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                        pr.state === 'merged'
                          ? 'bg-purple-950/60 text-purple-400 border border-purple-800/40'
                          : pr.state === 'open'
                          ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-800/40'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      {pr.state}
                    </span>

                    <div>
                      <a
                        href={pr.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-slate-200 hover:text-indigo-400 font-medium inline-flex items-center gap-1 transition"
                      >
                        #{pr.number} {pr.title}
                        <ExternalLink className="w-3 h-3 text-slate-500" />
                      </a>
                      <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                        branch: {pr.branch}
                      </div>
                    </div>
                  </div>

                  {/* Checks Status */}
                  <div className="flex items-center gap-1 text-[11px]">
                    {pr.checksStatus === 'success' ? (
                      <span className="flex items-center gap-1 text-emerald-400" title="CI Checks Passing">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Checks Pass
                      </span>
                    ) : pr.checksStatus === 'failure' ? (
                      <span className="flex items-center gap-1 text-rose-400" title="CI Checks Failing">
                        <XCircle className="w-3.5 h-3.5" />
                        Checks Fail
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-amber-400" title="CI Running">
                        <Clock className="w-3.5 h-3.5" />
                        Pending
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'commits' && (
          <div className="space-y-2">
            {vcs.commits.length === 0 ? (
              <div className="text-center py-6 text-slate-500 text-xs">
                No commits linked yet. Mention <code className="text-indigo-400">{vcs.taskKey}</code> in your git commit message.
              </div>
            ) : (
              vcs.commits.map((c) => (
                <div
                  key={c.sha}
                  className="flex items-center justify-between p-2.5 bg-slate-900 border border-slate-800 rounded-lg hover:border-slate-700 transition"
                >
                  <div className="flex items-center gap-2">
                    <a
                      href={c.url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-800 font-mono text-[10px] text-indigo-400 hover:text-indigo-300 transition"
                    >
                      {c.sha}
                    </a>
                    <span className="text-slate-300 truncate max-w-sm">{c.message}</span>
                  </div>

                  <div className="text-[10px] text-slate-500 whitespace-nowrap">
                    {c.author} • {new Date(c.timestamp).toLocaleDateString()}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
