'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Rocket,
  GitBranch,
  GitPullRequest,
  GitCommit,
  ExternalLink,
  Plus,
  Loader2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Globe,
  FolderGit2,
  RefreshCw,
  Search,
  Check,
  Code2,
  Layers,
  ArrowUpRight,
  Terminal,
} from 'lucide-react';
import type { Deployment, DeploymentEnvironment, DeploymentStatus } from '@klyro/types';

interface SpaceDevelopmentViewProps {
  spaceId: string;
  spaceName?: string;
}

export function SpaceDevelopmentView({ spaceId, spaceName }: SpaceDevelopmentViewProps) {
  const [deployments, setDeployments] = useState<Deployment[]>([]);
  const [repositories, setRepositories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterEnv, setFilterEnv] = useState<'all' | 'production' | 'preview'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSection, setActiveSection] = useState<'deployments' | 'repositories'>('deployments');

  // Trigger Deployment Modal
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [deployForm, setDeployForm] = useState({
    url: '',
    environment: 'preview' as DeploymentEnvironment,
    branch: 'main',
    commitSha: '',
    commitMessage: '',
    provider: 'vercel' as const,
  });

  // Link Repository Modal
  const [showRepoModal, setShowRepoModal] = useState(false);
  const [linkingRepo, setLinkingRepo] = useState(false);
  const [repoFullName, setRepoFullName] = useState('');

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [depRes, repoRes] = await Promise.all([
        fetch(`/api/v1/spaces/${spaceId}/deployments?limit=50`),
        fetch(`/api/v1/projects/${spaceId}/repositories`),
      ]);

      if (depRes.ok) {
        const j = await depRes.json();
        setDeployments(j.data?.deployments || []);
      }
      if (repoRes.ok) {
        const j = await repoRes.json();
        setRepositories(j.data || []);
      }
    } catch (err) {
      console.error('Failed to load space development data', err);
    } finally {
      setLoading(false);
    }
  }, [spaceId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateDeployment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deployForm.url.trim()) return;

    try {
      setDeploying(true);
      const res = await fetch(`/api/v1/spaces/${spaceId}/deployments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          externalId: `manual-dep-${Date.now()}`,
          provider: deployForm.provider,
          environment: deployForm.environment,
          status: 'ready',
          url: deployForm.url.trim(),
          branch: deployForm.branch.trim() || 'main',
          commitSha: deployForm.commitSha.trim() || undefined,
          commitMessage: deployForm.commitMessage.trim() || 'Manual preview deployment',
          creator: 'Developer',
        }),
      });

      if (res.ok) {
        setShowDeployModal(false);
        setDeployForm({
          url: '',
          environment: 'preview',
          branch: 'main',
          commitSha: '',
          commitMessage: '',
          provider: 'vercel',
        });
        await loadData();
      }
    } catch (err) {
      console.error('Failed to create deployment', err);
    } finally {
      setDeploying(false);
    }
  };

  const handleLinkRepository = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!repoFullName.trim()) return;

    try {
      setLinkingRepo(true);
      const res = await fetch(`/api/v1/projects/${spaceId}/repositories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: repoFullName.trim(),
        }),
      });

      if (res.ok) {
        setShowRepoModal(false);
        setRepoFullName('');
        await loadData();
      }
    } catch (err) {
      console.error('Failed to link repo', err);
    } finally {
      setLinkingRepo(false);
    }
  };

  const filteredDeployments = deployments.filter((d) => {
    if (filterEnv !== 'all' && d.environment !== filterEnv) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchUrl = d.url?.toLowerCase().includes(q);
      const matchBranch = d.branch?.toLowerCase().includes(q);
      const matchMsg = d.commitMessage?.toLowerCase().includes(q);
      const matchSha = d.commitSha?.toLowerCase().includes(q);
      return matchUrl || matchBranch || matchMsg || matchSha;
    }
    return true;
  });

  const prodDeployment = deployments.find((d) => d.environment === 'production' && d.status === 'ready');
  const previewCount = deployments.filter((d) => d.environment === 'preview').length;
  const buildingCount = deployments.filter((d) => d.status === 'building').length;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
      {/* Overview Stat Cards (§1.10, §8.1) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Production Live Card */}
        <div className="relative overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:shadow-md dark:border-line dark:bg-surface-raised">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted uppercase tracking-wider">
              Production URL
            </span>
            <span className="flex h-2.5 w-2.5 items-center justify-center">
              {prodDeployment ? (
                <>
                  <span className="absolute h-3 w-3 animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                </>
              ) : (
                <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-zinc-600" />
              )}
            </span>
          </div>
          <div className="mt-3">
            {prodDeployment ? (
              <a
                href={prodDeployment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-center gap-1.5 text-[15px] font-bold text-ink-primary hover:text-primary"
              >
                <span className="truncate max-w-[200px]">
                  {prodDeployment.url.replace(/^https?:\/\//, '')}
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </a>
            ) : (
              <span className="text-[14px] text-ink-muted italic">No production deploy yet</span>
            )}
            <p className="mt-1 text-[11px] text-ink-muted">
              {prodDeployment?.branch ? `Branch: ${prodDeployment.branch}` : 'Vercel / Production'}
            </p>
          </div>
        </div>

        {/* Total Previews */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:shadow-md dark:border-line dark:bg-surface-raised">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted uppercase tracking-wider">
              Active Previews
            </span>
            <Globe className="h-4 w-4 text-blue-500" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-ink-primary">{previewCount}</span>
            <p className="mt-1 text-[11px] text-ink-muted">Ephemeral branch environments</p>
          </div>
        </div>

        {/* Building Status */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:shadow-md dark:border-line dark:bg-surface-raised">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted uppercase tracking-wider">
              In Progress Builds
            </span>
            <Loader2
              className={`h-4 w-4 ${buildingCount > 0 ? 'animate-spin text-blue-600' : 'text-slate-400'}`}
            />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-ink-primary">{buildingCount}</span>
            <p className="mt-1 text-[11px] text-ink-muted">Active CI/CD pipelines</p>
          </div>
        </div>

        {/* Connected Repos */}
        <div className="rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:shadow-md dark:border-line dark:bg-surface-raised">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-ink-muted uppercase tracking-wider">
              Connected Repos
            </span>
            <FolderGit2 className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-ink-primary">{repositories.length}</span>
            <p className="mt-1 text-[11px] text-ink-muted">GitHub repositories attached</p>
          </div>
        </div>
      </div>

      {/* Main Action Bar & Navigation */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-4">
        <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-surface-sunken">
          <button
            type="button"
            onClick={() => setActiveSection('deployments')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition ${
              activeSection === 'deployments'
                ? 'bg-white text-ink-primary shadow-sm dark:bg-surface-raised dark:text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <Rocket className="h-4 w-4" />
            <span>Deployments</span>
            <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-700 dark:bg-zinc-700 dark:text-zinc-200">
              {deployments.length}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveSection('repositories')}
            className={`flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-[13px] font-semibold transition ${
              activeSection === 'repositories'
                ? 'bg-white text-ink-primary shadow-sm dark:bg-surface-raised dark:text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            <FolderGit2 className="h-4 w-4" />
            <span>Repositories</span>
            <span className="rounded-full bg-slate-200 px-1.5 py-0.2 text-[10px] font-bold text-slate-700 dark:bg-zinc-700 dark:text-zinc-200">
              {repositories.length}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeSection === 'deployments' ? (
            <button
              type="button"
              onClick={() => setShowDeployModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-primary-hover active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>Register Deployment</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setShowRepoModal(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-3.5 py-2 text-[13px] font-semibold text-white shadow-sm transition hover:bg-primary-hover active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              <span>Link Repository</span>
            </button>
          )}

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            title="Refresh"
            className="rounded-xl border border-line bg-white p-2 text-ink-secondary transition hover:bg-slate-50 hover:text-ink-primary dark:border-line dark:bg-surface-raised dark:hover:bg-surface-hover"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Section 1: Deployments View */}
      {activeSection === 'deployments' && (
        <div className="space-y-4">
          {/* Subfilter & Search */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-1.5">
              {(['all', 'production', 'preview'] as const).map((env) => (
                <button
                  key={env}
                  type="button"
                  onClick={() => setFilterEnv(env)}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-semibold capitalize transition ${
                    filterEnv === env
                      ? 'bg-ink-primary text-white dark:bg-white dark:text-ink-primary'
                      : 'border border-line bg-white text-ink-secondary hover:bg-slate-50 dark:border-line dark:bg-surface-raised dark:hover:bg-surface-hover'
                  }`}
                >
                  {env}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="text"
                placeholder="Search branch, commit, URL…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-line bg-white py-1.5 pl-8 pr-3 text-[12px] text-ink-primary placeholder:text-ink-muted focus:border-primary focus:outline-none dark:border-line dark:bg-surface-raised"
              />
            </div>
          </div>

          {/* Deployments List */}
          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-100 dark:bg-zinc-800" />
              ))}
            </div>
          ) : filteredDeployments.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-background-soft py-12 text-center dark:border-line dark:bg-surface-raised/40">
              <Rocket className="mx-auto h-8 w-8 text-ink-muted" />
              <h3 className="mt-2 text-[14px] font-bold text-ink-primary">No deployments found</h3>
              <p className="mt-1 text-[12px] text-ink-secondary max-w-sm mx-auto">
                Connect your Vercel project or GitHub Actions to automatically record preview and production deployments.
              </p>
              <button
                type="button"
                onClick={() => setShowDeployModal(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink-primary shadow-sm hover:bg-slate-50 dark:border-line dark:bg-surface-raised"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Register First Deployment</span>
              </button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm dark:border-line dark:bg-surface-raised">
              <div className="divide-y divide-line dark:divide-line">
                {filteredDeployments.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:justify-between dark:hover:bg-surface-hover"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-slate-50 dark:border-line dark:bg-surface-sunken">
                        {d.status === 'ready' ? (
                          <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        ) : d.status === 'building' ? (
                          <Loader2 className="h-5 w-5 animate-spin text-blue-600 dark:text-blue-400" />
                        ) : d.status === 'error' ? (
                          <XCircle className="h-5 w-5 text-rose-500" />
                        ) : (
                          <Clock className="h-5 w-5 text-slate-400" />
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-[13px] font-bold text-ink-primary">
                            {d.name || 'Preview Deployment'}
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider border ${
                              d.environment === 'production'
                                ? 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800'
                                : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
                            }`}
                          >
                            {d.environment}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold border ${
                              d.status === 'ready'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                                : d.status === 'building'
                                ? 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800'
                                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
                            }`}
                          >
                            {d.status}
                          </span>
                        </div>

                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
                          {d.branch && (
                            <span className="flex items-center gap-1 font-mono">
                              <GitBranch className="h-3 w-3" />
                              <span>{d.branch}</span>
                            </span>
                          )}
                          {d.commitSha && (
                            <span className="flex items-center gap-1 font-mono">
                              <GitCommit className="h-3 w-3" />
                              <span>{d.commitSha.slice(0, 7)}</span>
                            </span>
                          )}
                          {d.commitMessage && (
                            <span className="truncate max-w-[260px] text-ink-secondary">
                              "{d.commitMessage}"
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
                      <div className="text-right text-[11px] text-ink-muted">
                        <span>{new Date(d.createdAt).toLocaleDateString()}</span>
                      </div>

                      {d.url && (
                        <a
                          href={d.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-[12px] font-semibold text-ink-primary shadow-sm transition hover:border-line-strong hover:bg-slate-50 dark:border-line dark:bg-surface-raised dark:hover:bg-surface-hover"
                        >
                          <Globe className="h-3.5 w-3.5 text-primary" />
                          <span>Visit</span>
                          <ExternalLink className="h-3 w-3 opacity-60" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section 2: Repositories View */}
      {activeSection === 'repositories' && (
        <div className="space-y-4">
          {repositories.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-background-soft py-12 text-center dark:border-line dark:bg-surface-raised/40">
              <FolderGit2 className="mx-auto h-8 w-8 text-ink-muted" />
              <h3 className="mt-2 text-[14px] font-bold text-ink-primary">No repositories connected</h3>
              <p className="mt-1 text-[12px] text-ink-secondary max-w-sm mx-auto">
                Connect a GitHub repository to automatically link commits, branches, and pull requests to work items.
              </p>
              <button
                type="button"
                onClick={() => setShowRepoModal(true)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-[12px] font-semibold text-white shadow-sm hover:bg-primary-hover"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Link GitHub Repository</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {repositories.map((repo) => (
                <div
                  key={repo.id || repo._id}
                  className="rounded-2xl border border-line bg-white p-5 shadow-sm transition hover:shadow-md dark:border-line dark:bg-surface-raised"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FolderGit2 className="h-4 w-4 text-primary" />
                      <span className="font-mono text-[14px] font-bold text-ink-primary">
                        {repo.fullName}
                      </span>
                    </div>
                    <a
                      href={repo.htmlUrl || `https://github.com/${repo.fullName}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1 text-ink-muted hover:text-ink-primary"
                    >
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  </div>
                  {repo.description && (
                    <p className="mt-2 text-[12px] text-ink-secondary line-clamp-2">
                      {repo.description}
                    </p>
                  )}
                  <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[11px] text-ink-muted">
                    <span className="flex items-center gap-1 font-mono">
                      <GitBranch className="h-3 w-3" />
                      <span>{repo.defaultBranch || 'main'}</span>
                    </span>
                    <span>Provider: GitHub</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Modal: Register Deployment */}
      {showDeployModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl dark:border-line dark:bg-surface-raised">
            <h3 className="text-[16px] font-bold text-ink-primary">Register Deployment</h3>
            <p className="mt-1 text-[12px] text-ink-secondary">
              Manually register a preview or production deployment URL to link with work items.
            </p>

            <form onSubmit={handleCreateDeployment} className="mt-4 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-ink-primary">
                  Deployment URL <span className="text-rose-500">*</span>
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://preview-deploy.vercel.app"
                  value={deployForm.url}
                  onChange={(e) => setDeployForm({ ...deployForm, url: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-ink-primary">
                    Environment
                  </label>
                  <select
                    value={deployForm.environment}
                    onChange={(e) =>
                      setDeployForm({
                        ...deployForm,
                        environment: e.target.value as DeploymentEnvironment,
                      })
                    }
                    className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
                  >
                    <option value="preview">Preview</option>
                    <option value="production">Production</option>
                    <option value="staging">Staging</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-ink-primary">
                    Git Branch
                  </label>
                  <input
                    type="text"
                    placeholder="main or feature/..."
                    value={deployForm.branch}
                    onChange={(e) => setDeployForm({ ...deployForm, branch: e.target.value })}
                    className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-ink-primary">
                  Commit SHA (optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. 7f9a2b1"
                  value={deployForm.commitSha}
                  onChange={(e) => setDeployForm({ ...deployForm, commitSha: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] text-ink-primary font-mono focus:border-primary focus:outline-none dark:bg-surface-sunken"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-ink-primary">
                  Commit / Release Notes
                </label>
                <input
                  type="text"
                  placeholder="e.g. Fix authentication flow"
                  value={deployForm.commitMessage}
                  onChange={(e) => setDeployForm({ ...deployForm, commitMessage: e.target.value })}
                  className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowDeployModal(false)}
                  className="rounded-xl px-4 py-2 text-[12px] font-semibold text-ink-secondary hover:text-ink-primary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deploying}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[12px] font-semibold text-white shadow-sm hover:bg-primary-hover disabled:opacity-50"
                >
                  {deploying && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Register</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Link GitHub Repository */}
      {showRepoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-6 shadow-2xl dark:border-line dark:bg-surface-raised">
            <h3 className="text-[16px] font-bold text-ink-primary">Link GitHub Repository</h3>
            <p className="mt-1 text-[12px] text-ink-secondary">
              Enter the repository full name (e.g. <span className="font-mono">owner/repo</span>).
            </p>

            <form onSubmit={handleLinkRepository} className="mt-4 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-ink-primary">
                  Repository Full Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="acme/web-app"
                  value={repoFullName}
                  onChange={(e) => setRepoFullName(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-line bg-background-soft px-3 py-2 text-[13px] font-mono text-ink-primary focus:border-primary focus:outline-none dark:bg-surface-sunken"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
                <button
                  type="button"
                  onClick={() => setShowRepoModal(false)}
                  className="rounded-xl px-4 py-2 text-[12px] font-semibold text-ink-secondary hover:text-ink-primary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={linkingRepo}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-[12px] font-semibold text-white shadow-sm hover:bg-primary-hover disabled:opacity-50"
                >
                  {linkingRepo && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Link Repository</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
