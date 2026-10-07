'use client';

import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  GitPullRequest,
  GitCommit,
  FolderGit2,
  Plus,
  ExternalLink,
  Trash2,
  X,
  Webhook,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { FigmaEmbed } from '@/components/figma/FigmaEmbed';
import { AttachFigmaModal } from '@/components/figma/AttachFigmaModal';

interface RepositoryItem {
  id: string;
  name: string;
  fullName: string;
  description?: string;
  defaultBranch: string;
  htmlUrl: string;
  isPrivate: boolean;
  syncedAt: string;
}

interface ProjectDevelopmentTabProps {
  projectId: string;
  projectName: string;
}

export function ProjectDevelopmentTab({
  projectId,
  projectName,
}: ProjectDevelopmentTabProps) {
  const [repositories, setRepositories] = useState<RepositoryItem[]>([]);
  const [activity, setActivity] = useState<{
    pullRequests: any[];
    branches: any[];
    commits: any[];
  }>({
    pullRequests: [],
    branches: [],
    commits: [],
  });

  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'overview' | 'prs' | 'commits'>('overview');
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [figmaFiles, setFigmaFiles] = useState<any[]>([]);
  const [showFigmaModal, setShowFigmaModal] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    defaultBranch: 'main',
    description: '',
    isPrivate: false,
  });
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    fetchData();
  }, [projectId]);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [repoRes, actRes, figmaRes] = await Promise.all([
        fetch(`/api/v1/projects/${projectId}/repositories`),
        fetch(`/api/v1/projects/${projectId}/vcs-activity`),
        fetch(`/api/v1/projects/${projectId}/figma`),
      ]);

      if (repoRes.ok) {
        const j = await repoRes.json();
        setRepositories(j.data || []);
      }
      if (actRes.ok) {
        const j = await actRes.json();
        setActivity(j.data || { pullRequests: [], branches: [], commits: [] });
      }
      if (figmaRes.ok) {
        const fj = await figmaRes.json();
        setFigmaFiles(fj.data || []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const handleLinkFigma = async (url: string, name?: string) => {
    const res = await fetch(`/api/v1/projects/${projectId}/figma`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, name }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      throw new Error(j.error || 'Failed to link Figma file');
    }
    const fj = await res.json();
    setFigmaFiles((prev) => [fj.data, ...prev]);
  };

  const handleUnlinkFigma = async (fileId: string) => {
    setFigmaFiles((prev) => prev.filter((f) => f.id !== fileId));
    try {
      await fetch(`/api/v1/projects/${projectId}/figma/${fileId}`, { method: 'DELETE' });
    } catch {
      fetchData();
    }
  };

  const handleConnectRepo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return;

    setSubmitting(true);
    setErrorMsg(null);

    // Clean up input: extract owner/repo if user pasted full URL
    let cleanFullName = form.fullName.trim();
    if (cleanFullName.startsWith('http')) {
      const match = /github\.com\/([^/]+\/[^/]+)/.exec(cleanFullName);
      if (match) cleanFullName = match[1].replace(/\.git$/, '');
    }

    try {
      const res = await fetch(`/api/v1/projects/${projectId}/repositories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cleanFullName,
          defaultBranch: form.defaultBranch || 'main',
          description: form.description || undefined,
          isPrivate: form.isPrivate,
        }),
      });

      if (!res.ok) {
        const j = await res.json();
        throw new Error(j.error || 'Failed to connect repository');
      }

      setShowConnectModal(false);
      setForm({ fullName: '', defaultBranch: 'main', description: '', isPrivate: false });
      fetchData();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error connecting repository');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnlink = async (repoId: string) => {
    if (!confirm('Unlink this repository from this project?')) return;
    try {
      const res = await fetch(`/api/v1/projects/${projectId}/repositories/${repoId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setRepositories((prev) => prev.filter((r) => r.id !== repoId));
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FolderGit2 className="w-5 h-5 text-primary" />
            <span>GitHub &amp; Code Repositories</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Connect repositories to synchronize branches, pull requests, and commits with project tasks.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowConnectModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary hover:bg-primary-hover text-white rounded-xl text-xs font-semibold shadow-xs transition"
        >
          <Plus className="w-4 h-4" />
          <span>Connect Repository</span>
        </button>
      </div>

      {/* Connected Repositories Section */}
      <div className="space-y-3">
        <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
          Connected Repositories ({repositories.length})
        </h4>

        {loading ? (
          <div className="h-16 bg-slate-100 animate-pulse rounded-2xl" />
        ) : repositories.length === 0 ? (
          <div className="p-6 bg-white border border-dashed border-slate-200 rounded-2xl text-center">
            <FolderGit2 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-700">No repositories linked yet</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Connect a GitHub repository to automatically link code branches and PRs to your tasks.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {repositories.map((repo) => (
              <div
                key={repo.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between gap-3 shadow-xs hover:border-slate-300 transition"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-900 truncate">
                      {repo.fullName}
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                      {repo.defaultBranch}
                    </span>
                    {repo.isPrivate && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                        Private
                      </span>
                    )}
                  </div>
                  {repo.description && (
                    <p className="text-xs text-slate-500 truncate">{repo.description}</p>
                  )}
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <a
                    href={repo.htmlUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-slate-400 hover:text-primary rounded-lg hover:bg-slate-50 transition"
                    title="Open on GitHub"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleUnlink(repo.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                    title="Unlink repository"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* GitHub Webhook Info Banner */}
      <div className="bg-slate-900 text-slate-200 rounded-2xl p-4 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Webhook className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-white">GitHub Webhook Integration</span>
          </div>
          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
            Active
          </span>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">
          To enable automatic PR status updates and task transitions, add this Payload URL to your GitHub repository settings:
        </p>
        <code className="block bg-slate-800 border border-slate-700 text-emerald-300 text-xs font-mono p-2.5 rounded-xl break-all">
          {typeof window !== 'undefined' ? window.location.origin : ''}/api/v1/integrations/github/webhook
        </code>
        <div className="text-[11px] text-slate-400">
          Events: <span className="text-slate-200 font-semibold">Pushes, Pull requests</span> • Content type: <span className="text-slate-200 font-semibold">application/json</span>
        </div>
      </div>

      {/* Activity Feeds Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
          <div className="flex items-center gap-2">
            {[
              { id: 'overview', label: `Pull Requests (${activity.pullRequests.length})` },
              { id: 'commits', label: `Recent Commits (${activity.commits.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`text-xs font-bold pb-2 -mb-2 border-b-2 transition ${
                  activeTab === tab.id
                    ? 'border-primary text-primary'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content: Pull Requests */}
        {activeTab === 'overview' && (
          <div className="space-y-2">
            {activity.pullRequests.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                No pull requests linked across project tasks yet.
              </p>
            ) : (
              activity.pullRequests.map((pr, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl text-xs hover:border-slate-300 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-3">
                    <GitPullRequest
                      className={`w-4 h-4 flex-shrink-0 ${
                        pr.state === 'merged'
                          ? 'text-purple-600'
                          : pr.state === 'closed'
                          ? 'text-rose-500'
                          : 'text-emerald-600'
                      }`}
                    />
                    <span className="font-bold text-slate-700 flex-shrink-0">#{pr.number}</span>
                    <span className="font-semibold text-slate-900 truncate">{pr.title}</span>
                    {pr.task && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-primary border border-blue-200/60 flex-shrink-0">
                        {pr.task.key}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 flex-shrink-0">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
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
                        className="p-1 text-slate-400 hover:text-primary transition"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab Content: Commits */}
        {activeTab === 'commits' && (
          <div className="space-y-2">
            {activity.commits.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                No commits linked across project tasks yet.
              </p>
            ) : (
              activity.commits.map((c, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl text-xs hover:border-slate-300 transition"
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-3">
                    <GitCommit className="w-4 h-4 text-slate-400 flex-shrink-0" />
                    <span className="font-mono font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded text-[10px]">
                      {c.sha.slice(0, 7)}
                    </span>
                    <span className="font-medium text-slate-800 truncate">{c.message}</span>
                    {c.task && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-primary border border-blue-200/60 flex-shrink-0">
                        {c.task.key}
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] text-slate-400 flex-shrink-0">{c.author}</span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Design System & Figma Resources (§9) */}
      <div className="space-y-4 pt-6 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <svg className="w-5 h-5" viewBox="0 0 38 57" fill="currentColor">
                <path fill="#F24E1E" d="M19 28.5a9.5 9.5 0 1 1 19 0 9.5 9.5 0 0 1-19 0z"/>
                <path fill="#A259FF" d="M0 47.5A9.5 9.5 0 0 1 9.5 38H19v9.5a9.5 9.5 0 1 1-19 0z"/>
                <path fill="#0ACF83" d="M19 0v19h9.5a9.5 9.5 0 1 0 0-19H19z"/>
                <path fill="#FF7262" d="M0 9.5A9.5 9.5 0 0 0 9.5 19H19V0H9.5A9.5 9.5 0 0 0 0 9.5z"/>
                <path fill="#1ABCFE" d="M0 28.5A9.5 9.5 0 0 0 9.5 38H19V19H9.5A9.5 9.5 0 0 0 0 28.5z"/>
              </svg>
              <span>Design System &amp; Figma Resources</span>
              <span className="text-xs font-medium text-slate-400">({figmaFiles.length})</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Link project Figma design files, UI components, and design system specs.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowFigmaModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Link Figma File</span>
          </button>
        </div>

        {figmaFiles.length === 0 ? (
          <div className="p-6 bg-white border border-dashed border-slate-200 rounded-2xl text-center">
            <p className="text-xs font-bold text-slate-700">No Figma files linked to this project</p>
            <p className="text-xs text-slate-400 mt-0.5">
              Paste a Figma file, design frame, or prototype URL to embed live canvas previews.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {figmaFiles.map((file) => (
              <FigmaEmbed
                key={file.id}
                file={file}
                onUnlink={() => handleUnlinkFigma(file.id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Attach Figma Modal */}
      <AttachFigmaModal
        isOpen={showFigmaModal}
        onClose={() => setShowFigmaModal(false)}
        onAttach={handleLinkFigma}
      />

      {/* Connect Repository Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                <FolderGit2 className="w-4 h-4 text-primary" />
                <span>Connect GitHub Repository</span>
              </h3>
              <button
                type="button"
                onClick={() => setShowConnectModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConnectRepo} className="p-6 space-y-4">
              {errorMsg && (
                <div className="p-2.5 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-xl">
                  {errorMsg}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Repository Name or URL
                </label>
                <input
                  type="text"
                  placeholder="e.g. hmfareed/klyro or https://github.com/org/repo"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-primary focus:bg-white"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Default Branch
                </label>
                <input
                  type="text"
                  placeholder="main"
                  value={form.defaultBranch}
                  onChange={(e) => setForm({ ...form, defaultBranch: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="Core web application repo"
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-800 focus:outline-none focus:border-primary focus:bg-white"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={form.isPrivate}
                  onChange={(e) => setForm({ ...form, isPrivate: e.target.checked })}
                  className="rounded border-slate-300 text-primary focus:ring-primary"
                />
                <span className="text-xs font-medium text-slate-700">Private repository</span>
              </label>

              <div className="pt-3 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowConnectModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || !form.fullName.trim()}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-primary hover:bg-primary-hover disabled:opacity-50 transition shadow-xs flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>Connect</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
