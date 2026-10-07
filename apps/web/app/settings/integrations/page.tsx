'use client';

import React, { useState, useEffect } from 'react';
import { SlackIntegrationCard } from '@/components/integrations/SlackIntegrationCard';
import {
  Webhook,
  Layers,
  ChevronDown,
  Github,
  Figma,
  ExternalLink,
  Triangle,
  Info,
} from 'lucide-react';

interface WorkspaceItem {
  id: string;
  name: string;
  slug?: string;
  role?: string;
}

export default function IntegrationsSettingsPage() {
  const [workspaces, setWorkspaces] = useState<WorkspaceItem[]>([]);
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const fetchWorkspaces = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/v1/workspaces');
      if (res.ok) {
        const j = await res.json();
        const list = Array.isArray(j.data) ? j.data : Array.isArray(j) ? j : [];
        setWorkspaces(list);
        if (list.length > 0) {
          setSelectedWorkspaceId(list[0].id || list[0]._id);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const selectedWorkspace = workspaces.find(
    (w) => (w.id || (w as any)._id) === selectedWorkspaceId
  );

  return (
    <div className="space-y-6">
      {/* Page Title & Workspace Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 flex items-center gap-2">
            <Webhook className="w-5 h-5 text-primary" />
            <span>Workspace Integrations</span>
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            Connect optional external communication, version control, and design platforms to your workspace.
          </p>
        </div>

        {workspaces.length > 1 && (
          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-slate-500 dark:text-zinc-400">Workspace:</label>
            <div className="relative min-w-[180px]">
              <select
                value={selectedWorkspaceId}
                onChange={(e) => setSelectedWorkspaceId(e.target.value)}
                className="w-full appearance-none bg-white dark:bg-zinc-800 border border-slate-200 dark:border-zinc-700 rounded-xl px-3 py-1.5 pr-8 text-xs font-semibold text-slate-800 dark:text-zinc-200 shadow-xs focus:outline-none focus:border-primary cursor-pointer"
              >
                {workspaces.map((ws) => {
                  const id = ws.id || (ws as any)._id;
                  return (
                    <option key={id} value={id}>
                      {ws.name}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        )}
      </div>

      {/* Architecture Notice Banner (§10) */}
      <div className="p-4 bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 rounded-2xl flex items-start gap-3">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 mt-0.5 flex-shrink-0" />
        <div className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
          <span className="font-bold">Enterprise Architecture Note:</span> Klyro Chat and Klyro Meet remain completely native to ensure real-time security, governance, and unified context. Slack is treated as an optional external notification and slash-command bridge.
        </div>
      </div>

      {/* Main Slack Card */}
      {selectedWorkspaceId ? (
        <SlackIntegrationCard
          key={selectedWorkspaceId}
          workspaceId={selectedWorkspaceId}
        />
      ) : loading ? (
        <div className="h-48 bg-slate-100 dark:bg-zinc-800 animate-pulse rounded-2xl" />
      ) : (
        <div className="p-8 text-center bg-white dark:bg-zinc-900 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">
          <p className="text-xs font-bold text-slate-700 dark:text-zinc-300">No workspace found</p>
          <p className="text-xs text-slate-400 mt-1">Join or create a workspace to configure Slack and integrations.</p>
        </div>
      )}

      {/* Other Connected Services Summary */}
      <div className="space-y-3 pt-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
          Other Connected Enterprise Ecosystems
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {/* GitHub VCS */}
          <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center flex-shrink-0">
                <Github className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100">GitHub VCS</h4>
                <p className="text-[11px] text-slate-400">Branches, PRs, Webhooks</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              Active
            </span>
          </div>

          {/* Figma Design System */}
          <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 flex items-center justify-center flex-shrink-0 border border-purple-200 dark:border-purple-800">
                <Figma className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100">Figma Live</h4>
                <p className="text-[11px] text-slate-400">Canvas embeds &amp; frames</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              Active
            </span>
          </div>

          {/* Vercel CI/CD */}
          <div className="p-4 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-black text-white flex items-center justify-center flex-shrink-0">
                <Triangle className="w-3.5 h-3.5 fill-white rotate-0" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-slate-900 dark:text-zinc-100">Vercel &amp; CI/CD</h4>
                <p className="text-[11px] text-slate-400">Deployments &amp; builds</p>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              Active
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
